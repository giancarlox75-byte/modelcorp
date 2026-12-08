-- ════════════════════════════════════════════════════════════════════════
-- modelcorp — jobsite operations
--
--   • notifications           in-app alerts for staff, contractors, customers
--   • project_tasks           staff assign, contractors update, staff approve
--   • daily_reports           contractor jobsite reports (draft → submitted)
--   • change_orders           contractor requests → staff review → finance
--                             approval → customer approval → books financials
--   • contractor_invoices     contractor submits → finance approves → paid
--
-- Rules enforced here, not only in the UI:
--   • A contractor sees only projects it is assigned to (accepted/active/done).
--   • A task a contractor marks complete is not approved until staff approve.
--   • Contractors never change a price: only owner/admin approve a change
--     order, and it books money only after the customer approves (when
--     customer approval is required).
--   • Invoices are recorded as approved for payment only by owner/admin.
-- ════════════════════════════════════════════════════════════════════════

-- ─── Helpers ────────────────────────────────────────────────────────────
create or replace function public.works_on_project(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from project_assignments a
    where a.project_id = pid and a.contractor_id = public.my_contractor_id()
      and a.status in ('accepted', 'active', 'completed')
  )
$$;

/** Storage paths for jobsite uploads: "<project_id>/site/<user_id>/<file>". */
create or replace function public.valid_site_paths(pid uuid, paths text[])
returns boolean language sql immutable as $$
  select coalesce(array_length(paths, 1), 0) <= 20
     and coalesce(bool_and(p like pid::text || '/site/%' and p not like '%..%' and length(p) < 300), true)
  from unnest(coalesce(paths, '{}')) p
$$;

-- ─── Notifications ──────────────────────────────────────────────────────
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  project_id uuid references projects(id) on delete cascade,
  kind text not null check (length(kind) between 1 and 40),
  title text not null check (length(title) between 1 and 200),
  body text check (body is null or length(body) <= 1000),
  href text check (href is null or (href like '/%' and length(href) <= 300)),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx on notifications (user_id) where read_at is null;
alter table notifications enable row level security;
drop policy if exists "notifications own" on notifications;
create policy "notifications own" on notifications for select using (user_id = auth.uid());
drop policy if exists "notifications mark read" on notifications;
create policy "notifications mark read" on notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "notifications delete own" on notifications;
create policy "notifications delete own" on notifications for delete using (user_id = auth.uid());
grant select, update, delete on notifications to authenticated;

create or replace function public.notify(p_user uuid, p_project uuid, p_kind text, p_title text, p_body text, p_href text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or p_user = auth.uid() then return; end if;
  insert into notifications (user_id, project_id, kind, title, body, href)
  values (p_user, p_project, p_kind, left(p_title, 200), left(p_body, 1000), p_href);
end $$;

/** Owners, admins and the project's consultant. */
create or replace function public.notify_staff(p_project uuid, p_kind text, p_title text, p_body text, p_href text)
returns void language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  for u in
    select id from profiles where role in ('owner', 'admin')
    union
    select p.created_by from projects p join profiles pr on pr.id = p.created_by
    where p.id = p_project and pr.role in ('owner', 'admin', 'consultant')
  loop
    perform public.notify(u, p_project, p_kind, p_title, p_body, p_href);
  end loop;
end $$;

create or replace function public.notify_contractor(p_contractor uuid, p_project uuid, p_kind text, p_title text, p_body text, p_href text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.notify((select profile_id from contractors where id = p_contractor), p_project, p_kind, p_title, p_body, p_href);
end $$;

/** The project's customer (account owner). */
create or replace function public.notify_customer(p_project uuid, p_kind text, p_title text, p_body text, p_href text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.notify((select owner_id from projects where id = p_project), p_project, p_kind, p_title, p_body, p_href);
end $$;

create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns void language sql security definer set search_path = public as $$
  update notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and (p_ids is null or id = any(p_ids))
$$;

-- ─── Jobsite photos and files ───────────────────────────────────────────
-- Assigned contractors can read the project's media (room photos, plans)
-- and upload under "<project_id>/site/<their user id>/".
drop policy if exists "project media contractor read" on storage.objects;
create policy "project media contractor read" on storage.objects for select
  using (bucket_id = 'project-media' and public.works_on_project(((storage.foldername(name))[1])::uuid));
drop policy if exists "project media contractor write" on storage.objects;
create policy "project media contractor write" on storage.objects for insert
  with check (bucket_id = 'project-media' and (storage.foldername(name))[2] = 'site'
              and (storage.foldername(name))[3] = auth.uid()::text
              and public.works_on_project(((storage.foldername(name))[1])::uuid));

drop policy if exists "photos contractor read" on photos;
create policy "photos contractor read" on photos for select using (public.works_on_project(project_id));
drop policy if exists "photos contractor add" on photos;
create policy "photos contractor add" on photos for insert
  with check (public.works_on_project(project_id) and uploaded_by = auth.uid() and kind = 'progress'
              and storage_path like project_id::text || '/site/' || auth.uid()::text || '/%');

-- ─── Tasks ──────────────────────────────────────────────────────────────
create table if not exists project_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  title text not null check (length(title) between 1 and 200),
  description text check (description is null or length(description) <= 4000),
  contractor_id uuid references contractors(id) on delete set null,
  status text not null default 'not_started'
    check (status in ('not_started', 'assigned', 'in_progress', 'blocked', 'awaiting_inspection', 'completed', 'approved')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  start_on date,
  due_on date,
  acknowledged_at timestamptz,
  blocked_reason text check (blocked_reason is null or length(blocked_reason) <= 2000),
  completion_notes text check (completion_notes is null or length(completion_notes) <= 4000),
  completed_at timestamptz,
  photo_paths text[] not null default '{}',
  approved_at timestamptz,
  approved_by uuid references profiles(id),
  review_note text check (review_note is null or length(review_note) <= 2000),
  sort integer not null default 0,
  created_by uuid references profiles(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (public.valid_site_paths(project_id, photo_paths)),
  check (due_on is null or start_on is null or due_on >= start_on)
);
create index if not exists project_tasks_project_idx on project_tasks (project_id, sort);
create index if not exists project_tasks_contractor_idx on project_tasks (contractor_id, status);
drop trigger if exists project_tasks_touch on project_tasks;
create trigger project_tasks_touch before update on project_tasks for each row execute function public.touch_updated_at();
alter table project_tasks enable row level security;
drop policy if exists "tasks staff" on project_tasks;
create policy "tasks staff" on project_tasks for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "tasks contractor read" on project_tasks;
create policy "tasks contractor read" on project_tasks for select
  using (contractor_id is not null and contractor_id = public.my_contractor_id() and public.works_on_project(project_id));
grant select, insert, update, delete on project_tasks to authenticated;

-- Staff edits: approval stamps who and when; assigning moves a new task to "assigned" and tells the contractor.
create or replace function public.project_tasks_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status <> 'approved') then
    if not public.is_staff() then raise exception 'Only Model Corp. can approve a task.' using errcode = '42501'; end if;
    new.approved_at := now();
    new.approved_by := auth.uid();
  elsif new.status <> 'approved' then
    new.approved_at := null;
    new.approved_by := null;
  end if;
  if new.contractor_id is not null and new.status = 'not_started' then new.status := 'assigned'; end if;
  if new.contractor_id is not null and (tg_op = 'INSERT' or old.contractor_id is distinct from new.contractor_id) then
    new.acknowledged_at := null;
    perform public.notify_contractor(new.contractor_id, new.project_id, 'task_assigned', 'New task: ' || new.title,
      case when new.due_on is not null then 'Due ' || to_char(new.due_on, 'Mon DD') end, '/app/jobs/' || new.project_id || '?tab=tasks');
  end if;
  return new;
end $$;
drop trigger if exists project_tasks_guard on project_tasks;
create trigger project_tasks_guard before insert or update on project_tasks for each row execute function public.project_tasks_guard();

/**
 * A contractor updates its own task. p_status: acknowledge, in_progress,
 * blocked (needs a reason), awaiting_inspection or completed. Never approved.
 */
create or replace function public.contractor_update_task(p_task uuid, p_status text, p_note text default null, p_photos text[] default null)
returns project_tasks language plpgsql security definer set search_path = public as $$
declare t project_tasks; v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into t from project_tasks where id = p_task for update;
  if not found or t.contractor_id is distinct from public.my_contractor_id() or not public.works_on_project(t.project_id) then
    raise exception 'Task not found.' using errcode = 'P0002';
  end if;
  if t.status = 'approved' then raise exception 'This task has been approved and is closed.' using errcode = '22023'; end if;
  if p_photos is not null and not public.valid_site_paths(t.project_id, t.photo_paths || p_photos) then
    raise exception 'Invalid photo.' using errcode = '22023';
  end if;

  if p_status = 'acknowledge' then
    t.acknowledged_at := coalesce(t.acknowledged_at, now());
  elsif p_status in ('in_progress', 'awaiting_inspection') then
    t.status := p_status;
    t.acknowledged_at := coalesce(t.acknowledged_at, now());
  elsif p_status = 'blocked' then
    if v_note is null then raise exception 'Say what is blocking the work.' using errcode = '22023'; end if;
    t.status := 'blocked';
    t.blocked_reason := left(v_note, 2000);
  elsif p_status = 'completed' then
    t.status := 'completed';
    t.completed_at := now();
    t.completion_notes := coalesce(left(v_note, 4000), t.completion_notes);
  else
    raise exception 'Unknown status.' using errcode = '22023';
  end if;
  if p_photos is not null then t.photo_paths := t.photo_paths || p_photos; end if;

  update project_tasks set status = t.status, acknowledged_at = t.acknowledged_at, blocked_reason = t.blocked_reason,
    completed_at = t.completed_at, completion_notes = t.completion_notes, photo_paths = t.photo_paths
  where id = t.id returning * into t;

  if p_status in ('blocked', 'completed', 'awaiting_inspection') then
    perform public.notify_staff(t.project_id, 'task_' || p_status,
      case p_status when 'blocked' then 'Task blocked: ' when 'completed' then 'Ready for review: ' else 'Inspection requested: ' end || t.title,
      coalesce(v_note, ''), '/app/projects/' || t.project_id || '/jobsite?tab=tasks');
  end if;
  return t;
end $$;

/** Staff approve a completed task, or send it back with a note. */
create or replace function public.review_task(p_task uuid, p_approve boolean, p_note text default null)
returns project_tasks language plpgsql security definer set search_path = public as $$
declare t project_tasks;
begin
  if not public.is_staff() then raise exception 'Not allowed.' using errcode = '42501'; end if;
  select * into t from project_tasks where id = p_task for update;
  if not found then raise exception 'Task not found.' using errcode = 'P0002'; end if;
  if t.status not in ('completed', 'awaiting_inspection') then raise exception 'Only completed or inspection-ready tasks can be reviewed.' using errcode = '22023'; end if;
  if not p_approve and nullif(btrim(coalesce(p_note, '')), '') is null then raise exception 'Say what still needs doing.' using errcode = '22023'; end if;
  update project_tasks set status = case when p_approve then 'approved' else 'in_progress' end, review_note = nullif(left(btrim(coalesce(p_note, '')), 2000), '')
  where id = p_task returning * into t;
  if t.contractor_id is not null then
    perform public.notify_contractor(t.contractor_id, t.project_id, case when p_approve then 'task_approved' else 'task_returned' end,
      case when p_approve then 'Approved: ' else 'Needs more work: ' end || t.title, p_note, '/app/jobs/' || t.project_id || '?tab=tasks');
  end if;
  return t;
end $$;

-- ─── Daily jobsite reports ──────────────────────────────────────────────
create table if not exists daily_reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  contractor_id uuid references contractors(id) on delete set null,
  author_id uuid not null references profiles(id) default auth.uid(),
  report_date date not null default current_date,
  workers_count integer check (workers_count is null or workers_count between 0 and 500),
  workers text check (workers is null or length(workers) <= 1000),
  work_completed text check (work_completed is null or length(work_completed) <= 6000),
  materials_used text check (materials_used is null or length(materials_used) <= 3000),
  materials_delivered text check (materials_delivered is null or length(materials_delivered) <= 3000),
  problems text check (problems is null or length(problems) <= 3000),
  delays text check (delays is null or length(delays) <= 3000),
  safety text check (safety is null or length(safety) <= 3000),
  notes text check (notes is null or length(notes) <= 3000),
  weather text check (weather is null or length(weather) <= 200),
  photo_paths text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'submitted')),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (public.valid_site_paths(project_id, photo_paths)),
  unique (project_id, author_id, report_date)
);
create index if not exists daily_reports_project_idx on daily_reports (project_id, report_date desc);
drop trigger if exists daily_reports_touch on daily_reports;
create trigger daily_reports_touch before update on daily_reports for each row execute function public.touch_updated_at();
alter table daily_reports enable row level security;
drop policy if exists "reports staff read" on daily_reports;
create policy "reports staff read" on daily_reports for select using (public.is_staff());
drop policy if exists "reports staff write" on daily_reports;
create policy "reports staff write" on daily_reports for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "reports author read" on daily_reports;
create policy "reports author read" on daily_reports for select using (author_id = auth.uid());
drop policy if exists "reports author insert" on daily_reports;
create policy "reports author insert" on daily_reports for insert
  with check (author_id = auth.uid() and status = 'draft' and contractor_id = public.my_contractor_id() and public.works_on_project(project_id));
drop policy if exists "reports author edit draft" on daily_reports;
create policy "reports author edit draft" on daily_reports for update
  using (author_id = auth.uid() and status = 'draft' and public.works_on_project(project_id))
  with check (author_id = auth.uid() and status = 'draft' and contractor_id = public.my_contractor_id());
drop policy if exists "reports author delete draft" on daily_reports;
create policy "reports author delete draft" on daily_reports for delete using (author_id = auth.uid() and status = 'draft');
grant select, insert, update, delete on daily_reports to authenticated;

create or replace function public.submit_daily_report(p_report uuid)
returns daily_reports language plpgsql security definer set search_path = public as $$
declare r daily_reports;
begin
  select * into r from daily_reports where id = p_report for update;
  if not found or r.author_id <> auth.uid() then raise exception 'Report not found.' using errcode = 'P0002'; end if;
  if r.status = 'submitted' then return r; end if;
  if coalesce(btrim(r.work_completed), '') = '' then raise exception 'Describe the work completed before submitting.' using errcode = '22023'; end if;
  update daily_reports set status = 'submitted', submitted_at = now() where id = p_report returning * into r;
  perform public.notify_staff(r.project_id,
    case when coalesce(btrim(r.problems), '') <> '' or coalesce(btrim(r.delays), '') <> '' or coalesce(btrim(r.safety), '') <> '' then 'report_flagged' else 'report_submitted' end,
    'Daily report · ' || to_char(r.report_date, 'Mon DD') ||
      case when coalesce(btrim(r.safety), '') <> '' then ' · safety concern' when coalesce(btrim(r.delays), '') <> '' then ' · delay reported' when coalesce(btrim(r.problems), '') <> '' then ' · problem reported' else '' end,
    left(r.work_completed, 300), '/app/projects/' || r.project_id || '/jobsite?tab=reports');
  return r;
end $$;

-- ─── Change orders ──────────────────────────────────────────────────────
create table if not exists change_orders (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  number integer not null,
  contractor_id uuid references contractors(id) on delete set null,
  title text not null check (length(title) between 1 and 200),
  description text not null check (length(description) between 1 and 6000),
  reason text check (reason is null or length(reason) <= 3000),
  labor_cents bigint not null default 0 check (labor_cents >= 0),
  material_cents bigint not null default 0 check (material_cents >= 0),
  schedule_days integer not null default 0 check (schedule_days between -365 and 365),
  photo_paths text[] not null default '{}',
  status text not null default 'submitted' check (status in ('submitted', 'under_review', 'approved', 'rejected', 'withdrawn')),
  customer_price_cents bigint check (customer_price_cents is null or customer_price_cents >= 0),
  customer_status text not null default 'not_required' check (customer_status in ('not_required', 'pending', 'approved', 'declined')),
  customer_signer_name text check (customer_signer_name is null or length(customer_signer_name) <= 200),
  customer_decided_at timestamptz,
  customer_note text check (customer_note is null or length(customer_note) <= 2000),
  booked_at timestamptz,
  review_note text check (review_note is null or length(review_note) <= 2000),
  reviewed_by uuid references profiles(id),
  reviewed_at timestamptz,
  submitted_by uuid references profiles(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, number),
  check (public.valid_site_paths(project_id, photo_paths))
);
create index if not exists change_orders_project_idx on change_orders (project_id, number);
drop trigger if exists change_orders_touch on change_orders;
create trigger change_orders_touch before update on change_orders for each row execute function public.touch_updated_at();
alter table change_orders enable row level security;
-- All writes go through the functions below.
drop policy if exists "change orders staff read" on change_orders;
create policy "change orders staff read" on change_orders for select using (public.is_staff());
drop policy if exists "change orders contractor read" on change_orders;
create policy "change orders contractor read" on change_orders for select
  using (contractor_id is not null and contractor_id = public.my_contractor_id() and public.works_on_project(project_id));
grant select on change_orders to authenticated;

create or replace function public.submit_change_order(p_project uuid, p_title text, p_description text, p_reason text,
  p_labor_cents bigint, p_material_cents bigint, p_schedule_days integer, p_photos text[] default '{}')
returns change_orders language plpgsql security definer set search_path = public as $$
declare v_cid uuid := public.my_contractor_id(); v_staff boolean := public.is_staff(); r change_orders; v_no integer;
begin
  if not (v_staff or (v_cid is not null and public.works_on_project(p_project))) then raise exception 'Not allowed.' using errcode = '42501'; end if;
  if coalesce(btrim(p_title), '') = '' or coalesce(btrim(p_description), '') = '' then raise exception 'Add a title and a description.' using errcode = '22023'; end if;
  if coalesce(p_labor_cents, 0) < 0 or coalesce(p_material_cents, 0) < 0 then raise exception 'Costs cannot be negative.' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('co:' || p_project));
  select coalesce(max(number), 0) + 1 into v_no from change_orders where project_id = p_project;
  insert into change_orders (project_id, number, contractor_id, title, description, reason, labor_cents, material_cents, schedule_days, photo_paths)
  values (p_project, v_no, case when v_staff then null else v_cid end, left(btrim(p_title), 200), left(btrim(p_description), 6000),
          nullif(left(btrim(coalesce(p_reason, '')), 3000), ''), coalesce(p_labor_cents, 0), coalesce(p_material_cents, 0),
          coalesce(p_schedule_days, 0), coalesce(p_photos, '{}'))
  returning * into r;
  if not v_staff then
    perform public.notify_staff(p_project, 'change_order', 'Change order #' || v_no || ' submitted: ' || r.title,
      'Requested $' || to_char((r.labor_cents + r.material_cents) / 100.0, 'FM999,999,990.00'), '/app/projects/' || p_project || '/jobsite?tab=changes');
  end if;
  return r;
end $$;

create or replace function public.withdraw_change_order(p_id uuid)
returns change_orders language plpgsql security definer set search_path = public as $$
declare r change_orders;
begin
  select * into r from change_orders where id = p_id for update;
  if not found or not (public.is_staff() or (r.contractor_id is not null and r.contractor_id = public.my_contractor_id())) then
    raise exception 'Change order not found.' using errcode = 'P0002';
  end if;
  if r.status not in ('submitted', 'under_review') then raise exception 'Only open change orders can be withdrawn.' using errcode = '22023'; end if;
  update change_orders set status = 'withdrawn' where id = p_id returning * into r;
  return r;
end $$;

/** Books an approved change order into the project's money. Runs once. */
create or replace function public.book_change_order(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r change_orders; f project_financials; v_cost bigint; v_margin bigint; v_partner boolean;
begin
  select * into r from change_orders where id = p_id for update;
  if r.booked_at is not null or r.status <> 'approved' or r.customer_status not in ('approved', 'not_required') then return; end if;
  v_cost := r.labor_cents + r.material_cents;
  select * into f from project_financials where project_id = r.project_id for update;
  if not found then
    insert into project_financials (project_id) values (r.project_id) returning * into f;
  end if;
  v_partner := f.delivery_model = 'partner_gc_prime' and f.prime_contractor_id is not null;
  v_margin := coalesce(r.customer_price_cents, 0) - v_cost;

  update project_financials set
    contract_price_cents = case when f.contract_price_cents is null then null else f.contract_price_cents + coalesce(r.customer_price_cents, 0) end,
    contractor_price_cents = case when v_partner then coalesce(f.contractor_price_cents, 0) + v_cost else f.contractor_price_cents end,
    fee_cents = case when v_partner then coalesce(f.fee_cents, 0) + v_margin else f.fee_cents end
  where project_id = r.project_id;

  if v_partner then
    -- The homeowner pays the contractor; Model Corp.'s share is the difference, owed by the contractor.
    if v_margin > 0 then
      insert into project_ledger (project_id, direction, kind, amount_cents, status, contractor_id, notes)
      values (r.project_id, 'in', 'fee', v_margin, 'scheduled', f.prime_contractor_id, left('Fee on change order #' || r.number || ': ' || r.title, 300));
    end if;
  else
    if coalesce(r.customer_price_cents, 0) > 0 then
      insert into project_ledger (project_id, direction, kind, amount_cents, status, notes)
      values (r.project_id, 'in', 'change_order', r.customer_price_cents, 'scheduled', left('Change order #' || r.number || ': ' || r.title, 300));
    end if;
    if v_cost > 0 then
      insert into project_costs (project_id, category, description, contractor_id, budget_cents, committed_cents, status, created_by)
      values (r.project_id, (case when r.contractor_id is not null then 'subcontractor_labor' else 'other' end)::cost_category,
              left('Change order #' || r.number || ': ' || r.title, 300), r.contractor_id, v_cost, v_cost, 'committed', auth.uid());
    end if;
  end if;
  update change_orders set booked_at = now() where id = p_id;
end $$;

/**
 * Staff decision. 'review' marks it under review (any staff). 'approve' and
 * 'reject' are owner/admin only. Approving sets the customer price and
 * whether the customer must approve before it changes the contract.
 */
create or replace function public.decide_change_order(p_id uuid, p_decision text, p_customer_price_cents bigint default null,
  p_needs_customer boolean default true, p_note text default null)
returns change_orders language plpgsql security definer set search_path = public as $$
declare r change_orders;
begin
  if not public.is_staff() then raise exception 'Not allowed.' using errcode = '42501'; end if;
  select * into r from change_orders where id = p_id for update;
  if not found then raise exception 'Change order not found.' using errcode = 'P0002'; end if;
  if r.status not in ('submitted', 'under_review') then raise exception 'This change order has already been decided.' using errcode = '22023'; end if;

  if p_decision = 'review' then
    update change_orders set status = 'under_review' where id = p_id returning * into r;
    return r;
  end if;
  if not public.is_finance() then raise exception 'Only the owner or an admin can approve or reject a change order.' using errcode = '42501'; end if;
  if p_decision = 'reject' then
    update change_orders set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(), review_note = nullif(left(btrim(coalesce(p_note, '')), 2000), '')
    where id = p_id returning * into r;
  elsif p_decision = 'approve' then
    if p_customer_price_cents is null or p_customer_price_cents < 0 then raise exception 'Set the price to the customer (0 if none).' using errcode = '22023'; end if;
    update change_orders set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(),
      review_note = nullif(left(btrim(coalesce(p_note, '')), 2000), ''), customer_price_cents = p_customer_price_cents,
      customer_status = case when p_needs_customer then 'pending' else 'not_required' end
    where id = p_id returning * into r;
    if p_needs_customer then
      perform public.notify_customer(r.project_id, 'change_order', 'Change order #' || r.number || ' needs your approval', r.title, '/app/projects/' || r.project_id || '/changes');
    else
      perform public.book_change_order(p_id);
    end if;
  else
    raise exception 'Unknown decision.' using errcode = '22023';
  end if;
  if r.contractor_id is not null then
    perform public.notify_contractor(r.contractor_id, r.project_id, 'change_order', 'Change order #' || r.number || ' ' || r.status, r.review_note, '/app/jobs/' || r.project_id || '?tab=changes');
  end if;
  select * into r from change_orders where id = p_id;
  return r;
end $$;

/** The homeowner approves or declines a change order Model Corp. approved. */
create or replace function public.customer_decide_change_order(p_id uuid, p_approve boolean, p_signer_name text, p_note text default null)
returns change_orders language plpgsql security definer set search_path = public as $$
declare r change_orders;
begin
  select * into r from change_orders where id = p_id for update;
  if not found or coalesce(public.current_role()::text, '') = 'contractor' or not public.can_access_project(r.project_id) then
    raise exception 'Change order not found.' using errcode = 'P0002';
  end if;
  if r.status <> 'approved' or r.customer_status <> 'pending' then raise exception 'This change order is not waiting for your decision.' using errcode = '22023'; end if;
  if p_approve and length(btrim(coalesce(p_signer_name, ''))) < 2 then raise exception 'Type your full name to approve.' using errcode = '22023'; end if;
  update change_orders set customer_status = case when p_approve then 'approved' else 'declined' end, customer_decided_at = now(),
    customer_signer_name = nullif(left(btrim(coalesce(p_signer_name, '')), 200), ''), customer_note = nullif(left(btrim(coalesce(p_note, '')), 2000), '')
  where id = p_id returning * into r;
  if p_approve then perform public.book_change_order(p_id); end if;
  perform public.notify_staff(r.project_id, 'change_order', 'Customer ' || case when p_approve then 'approved' else 'declined' end || ' change order #' || r.number, r.title,
    '/app/projects/' || r.project_id || '/jobsite?tab=changes');
  if r.contractor_id is not null then
    perform public.notify_contractor(r.contractor_id, r.project_id, 'change_order', 'Customer ' || case when p_approve then 'approved' else 'declined' end || ' change order #' || r.number, r.title, '/app/jobs/' || r.project_id || '?tab=changes');
  end if;
  return r;
end $$;

/** What the customer sees: price and schedule, never the contractor's costs. */
create or replace function public.customer_change_orders(p_project uuid)
returns table (id uuid, number integer, title text, description text, reason text, schedule_days integer, photo_paths text[],
  customer_price_cents bigint, customer_status text, customer_signer_name text, customer_decided_at timestamptz, reviewed_at timestamptz)
language sql stable security definer set search_path = public as $$
  select c.id, c.number, c.title, c.description, c.reason, c.schedule_days, c.photo_paths, c.customer_price_cents, c.customer_status,
         c.customer_signer_name, c.customer_decided_at, c.reviewed_at
  from change_orders c
  where c.project_id = p_project and c.status = 'approved' and c.customer_status <> 'not_required'
    and coalesce(public.current_role()::text, '') <> 'contractor' and public.can_access_project(p_project)
  order by c.number
$$;

-- ─── Contractor invoices ────────────────────────────────────────────────
create table if not exists contractor_invoices (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  contractor_id uuid not null references contractors(id) on delete cascade,
  invoice_number text check (invoice_number is null or length(invoice_number) <= 60),
  description text not null check (length(description) between 1 and 3000),
  amount_cents bigint not null check (amount_cents > 0),
  due_on date,
  file_paths text[] not null default '{}',
  status text not null default 'submitted' check (status in ('submitted', 'approved', 'rejected', 'paid', 'void')),
  review_note text check (review_note is null or length(review_note) <= 2000),
  reviewed_by uuid references profiles(id),
  reviewed_at timestamptz,
  paid_on date,
  ledger_id uuid references project_ledger(id) on delete set null,
  submitted_by uuid references profiles(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (public.valid_site_paths(project_id, file_paths)),
  check (status <> 'paid' or paid_on is not null)
);
create index if not exists contractor_invoices_project_idx on contractor_invoices (project_id, created_at desc);
create index if not exists contractor_invoices_contractor_idx on contractor_invoices (contractor_id, status);
drop trigger if exists contractor_invoices_touch on contractor_invoices;
create trigger contractor_invoices_touch before update on contractor_invoices for each row execute function public.touch_updated_at();
alter table contractor_invoices enable row level security;
drop policy if exists "invoices finance read" on contractor_invoices;
create policy "invoices finance read" on contractor_invoices for select using (public.is_staff());
drop policy if exists "invoices contractor read" on contractor_invoices;
create policy "invoices contractor read" on contractor_invoices for select using (contractor_id = public.my_contractor_id());
grant select on contractor_invoices to authenticated;

create or replace function public.submit_contractor_invoice(p_project uuid, p_number text, p_description text, p_amount_cents bigint, p_due_on date, p_files text[] default '{}')
returns contractor_invoices language plpgsql security definer set search_path = public as $$
declare v_cid uuid := public.my_contractor_id(); r contractor_invoices;
begin
  if v_cid is null or not public.works_on_project(p_project) then raise exception 'Not allowed.' using errcode = '42501'; end if;
  if coalesce(p_amount_cents, 0) <= 0 then raise exception 'Enter the invoice amount.' using errcode = '22023'; end if;
  if coalesce(btrim(p_description), '') = '' then raise exception 'Describe what the invoice covers.' using errcode = '22023'; end if;
  insert into contractor_invoices (project_id, contractor_id, invoice_number, description, amount_cents, due_on, file_paths)
  values (p_project, v_cid, nullif(left(btrim(coalesce(p_number, '')), 60), ''), left(btrim(p_description), 3000), p_amount_cents, p_due_on, coalesce(p_files, '{}'))
  returning * into r;
  perform public.notify_staff(p_project, 'invoice', 'Invoice submitted · $' || to_char(p_amount_cents / 100.0, 'FM999,999,990.00'),
    r.description, '/app/projects/' || p_project || '/jobsite?tab=invoices');
  return r;
end $$;

/**
 * Owner/admin decision on an invoice: approve (schedules the payout when
 * Model Corp. holds the contract), reject, mark paid, or void.
 */
create or replace function public.decide_contractor_invoice(p_id uuid, p_decision text, p_note text default null,
  p_paid_on date default null, p_method text default null, p_reference text default null)
returns contractor_invoices language plpgsql security definer set search_path = public as $$
declare r contractor_invoices; v_partner boolean; v_ledger uuid;
begin
  if not public.is_finance() then raise exception 'Only the owner or an admin can approve invoices.' using errcode = '42501'; end if;
  select * into r from contractor_invoices where id = p_id for update;
  if not found then raise exception 'Invoice not found.' using errcode = 'P0002'; end if;
  select coalesce(delivery_model = 'partner_gc_prime' and prime_contractor_id = r.contractor_id, false) into v_partner
  from project_financials where project_id = r.project_id;
  v_partner := coalesce(v_partner, false);

  if p_decision = 'approve' then
    if r.status <> 'submitted' then raise exception 'Only submitted invoices can be approved.' using errcode = '22023'; end if;
    if not v_partner then
      -- Model Corp. pays this contractor: schedule the payment out.
      insert into project_ledger (project_id, direction, kind, amount_cents, status, due_on, contractor_id, notes, created_by)
      values (r.project_id, 'out', 'payout', r.amount_cents, 'scheduled', r.due_on, r.contractor_id,
              left('Contractor invoice ' || coalesce(r.invoice_number, '') || ' · ' || r.description, 300), auth.uid())
      returning id into v_ledger;
    end if;
    update contractor_invoices set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(), ledger_id = v_ledger,
      review_note = nullif(left(btrim(coalesce(p_note, '')), 2000), '') where id = p_id returning * into r;
  elsif p_decision = 'reject' then
    if r.status <> 'submitted' then raise exception 'Only submitted invoices can be rejected.' using errcode = '22023'; end if;
    if nullif(btrim(coalesce(p_note, '')), '') is null then raise exception 'Say why the invoice is rejected.' using errcode = '22023'; end if;
    update contractor_invoices set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(), review_note = left(btrim(p_note), 2000)
    where id = p_id returning * into r;
  elsif p_decision = 'paid' then
    if r.status <> 'approved' then raise exception 'Approve the invoice before recording payment.' using errcode = '22023'; end if;
    if p_paid_on is null then raise exception 'Enter the payment date.' using errcode = '22023'; end if;
    if r.ledger_id is not null then
      update project_ledger set status = 'completed', completed_on = p_paid_on, method = coalesce(p_method, method), reference = coalesce(p_reference, reference)
      where id = r.ledger_id;
    end if;
    update contractor_invoices set status = 'paid', paid_on = p_paid_on where id = p_id returning * into r;
  elsif p_decision = 'void' then
    if r.status = 'paid' then raise exception 'A paid invoice cannot be voided.' using errcode = '22023'; end if;
    if r.ledger_id is not null then update project_ledger set status = 'cancelled' where id = r.ledger_id; end if;
    update contractor_invoices set status = 'void', review_note = coalesce(nullif(left(btrim(coalesce(p_note, '')), 2000), ''), review_note) where id = p_id returning * into r;
  else
    raise exception 'Unknown decision.' using errcode = '22023';
  end if;
  perform public.notify_contractor(r.contractor_id, r.project_id, 'invoice', 'Invoice ' || coalesce(r.invoice_number, '') || ' ' || r.status, r.review_note, '/app/jobs/' || r.project_id || '?tab=money');
  return r;
end $$;

/** A contractor's money on one project: agreed amount, approved changes, invoiced, paid, remaining. */
create or replace function public.contractor_money(p_project uuid, p_contractor uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_cid uuid; v_agreed bigint; v_fin bigint; v_changes bigint; v_invoiced bigint; v_approved bigint; v_paid bigint;
begin
  v_cid := case when public.is_staff() then coalesce(p_contractor, public.my_contractor_id()) else public.my_contractor_id() end;
  if v_cid is null or not (public.is_staff() or public.works_on_project(p_project)) then raise exception 'Not allowed.' using errcode = '42501'; end if;
  select coalesce(sum(labor_cents + material_cents), 0) into v_changes from change_orders
  where project_id = p_project and contractor_id = v_cid and booked_at is not null;
  -- The prime contractor's price in project_financials already includes booked change orders.
  select contractor_price_cents into v_fin from project_financials where project_id = p_project and prime_contractor_id = v_cid;
  if v_fin is not null then
    v_agreed := v_fin - v_changes;
  else
    select total_cents into v_agreed from quotes where project_id = p_project and contractor_id = v_cid and status = 'accepted';
  end if;
  select coalesce(sum(amount_cents) filter (where status in ('submitted', 'approved', 'paid')), 0),
         coalesce(sum(amount_cents) filter (where status in ('approved', 'paid')), 0),
         coalesce(sum(amount_cents) filter (where status = 'paid'), 0)
  into v_invoiced, v_approved, v_paid from contractor_invoices where project_id = p_project and contractor_id = v_cid;
  return jsonb_build_object('agreed_cents', v_agreed, 'changes_cents', v_changes, 'invoiced_cents', v_invoiced,
    'approved_cents', v_approved, 'paid_cents', v_paid,
    'remaining_cents', case when v_agreed is null then null else v_agreed + v_changes - v_paid end);
end $$;

/** Jobs a contractor works on (assignment accepted, active or completed), with counts for its dashboard. */
drop function if exists public.my_jobs();
create or replace function public.my_jobs()
returns table (assignment_id uuid, project_id uuid, name text, room_type room_type, property_address text, project_status project_status,
  assignment_status text, scope text, open_tasks bigint, overdue_tasks bigint, draft_reports bigint, today_report boolean)
language sql stable security definer set search_path = public as $$
  select a.id, p.id, p.name, p.room_type, p.property_address, p.status, a.status, a.scope,
    (select count(*) from project_tasks t where t.project_id = p.id and t.contractor_id = a.contractor_id and t.status not in ('completed', 'approved')),
    (select count(*) from project_tasks t where t.project_id = p.id and t.contractor_id = a.contractor_id and t.status not in ('completed', 'approved') and t.due_on < current_date),
    (select count(*) from daily_reports d where d.project_id = p.id and d.author_id = auth.uid() and d.status = 'draft'),
    exists (select 1 from daily_reports d where d.project_id = p.id and d.author_id = auth.uid() and d.report_date = current_date and d.status = 'submitted')
  from project_assignments a join projects p on p.id = a.project_id
  where a.contractor_id = public.my_contractor_id() and a.status in ('accepted', 'active', 'completed')
  order by (a.status = 'completed'), p.updated_at desc
$$;

-- ─── Grants ─────────────────────────────────────────────────────────────
revoke all on function public.works_on_project(uuid) from public, anon, authenticated;
revoke all on function public.notify(uuid, uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.notify_staff(uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.notify_contractor(uuid, uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.notify_customer(uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.mark_notifications_read(uuid[]) from public, anon, authenticated;
revoke all on function public.contractor_update_task(uuid, text, text, text[]) from public, anon, authenticated;
revoke all on function public.review_task(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.submit_daily_report(uuid) from public, anon, authenticated;
revoke all on function public.submit_change_order(uuid, text, text, text, bigint, bigint, integer, text[]) from public, anon, authenticated;
revoke all on function public.withdraw_change_order(uuid) from public, anon, authenticated;
revoke all on function public.book_change_order(uuid) from public, anon, authenticated;
revoke all on function public.decide_change_order(uuid, text, bigint, boolean, text) from public, anon, authenticated;
revoke all on function public.customer_decide_change_order(uuid, boolean, text, text) from public, anon, authenticated;
revoke all on function public.customer_change_orders(uuid) from public, anon, authenticated;
revoke all on function public.submit_contractor_invoice(uuid, text, text, bigint, date, text[]) from public, anon, authenticated;
revoke all on function public.decide_contractor_invoice(uuid, text, text, date, text, text) from public, anon, authenticated;
revoke all on function public.contractor_money(uuid, uuid) from public, anon, authenticated;
revoke all on function public.my_jobs() from public, anon, authenticated;

grant execute on function public.works_on_project(uuid) to authenticated, service_role;
revoke all on function public.valid_site_paths(uuid, text[]) from public, anon;
grant execute on function public.valid_site_paths(uuid, text[]) to authenticated, service_role;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated, service_role;
grant execute on function public.contractor_update_task(uuid, text, text, text[]) to authenticated, service_role;
grant execute on function public.review_task(uuid, boolean, text) to authenticated, service_role;
grant execute on function public.submit_daily_report(uuid) to authenticated, service_role;
grant execute on function public.submit_change_order(uuid, text, text, text, bigint, bigint, integer, text[]) to authenticated, service_role;
grant execute on function public.withdraw_change_order(uuid) to authenticated, service_role;
grant execute on function public.decide_change_order(uuid, text, bigint, boolean, text) to authenticated, service_role;
grant execute on function public.customer_decide_change_order(uuid, boolean, text, text) to authenticated, service_role;
grant execute on function public.customer_change_orders(uuid) to authenticated, service_role;
grant execute on function public.submit_contractor_invoice(uuid, text, text, bigint, date, text[]) to authenticated, service_role;
grant execute on function public.decide_contractor_invoice(uuid, text, text, date, text, text) to authenticated, service_role;
grant execute on function public.contractor_money(uuid, uuid) to authenticated, service_role;
grant execute on function public.my_jobs() to authenticated, service_role;
-- notify*, book_change_order: internal only (called from the functions above).
grant execute on function public.notify(uuid, uuid, text, text, text, text) to service_role;
grant execute on function public.notify_staff(uuid, text, text, text, text) to service_role;
grant execute on function public.notify_contractor(uuid, uuid, text, text, text, text) to service_role;
grant execute on function public.notify_customer(uuid, text, text, text, text) to service_role;
grant execute on function public.book_change_order(uuid) to service_role;

-- Live updates for the bell.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'notifications') then
    alter publication supabase_realtime add table notifications;
  end if;
end $$;
