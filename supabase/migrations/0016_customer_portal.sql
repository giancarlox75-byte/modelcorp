-- ═══════════════════════════════════════════════════════════════════════
-- 0016 · Customer portal
--
--   • project_milestones   timeline; staff decide which milestones the
--                          homeowner sees
--   • project_updates      progress posts with photo galleries
--   • design_approvals     who approved a design (or asked for changes) and when
--   • customer_payments()  the homeowner's payment schedule without costs
--   • walkthrough_items    final walkthrough punch list, homeowner sign-off
--   • warranty_requests    after completion
--   • documents            visibility: internal / customer / contractors
--
-- Card data is never stored: payments are recorded by staff (or later by
-- Stripe webhooks, which keep only Stripe ids).
-- ═══════════════════════════════════════════════════════════════════════

/** The homeowner side of a project: the owner or an invited member, not staff. */
create or replace function public.is_project_customer(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from projects p where p.id = pid and p.owner_id = auth.uid())
      or exists (select 1 from project_members m where m.project_id = pid and m.user_id = auth.uid())
$$;

-- ─── Milestones ─────────────────────────────────────────────────────────
create table if not exists project_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  title text not null check (length(title) between 1 and 160),
  description text check (description is null or length(description) <= 2000),
  status text not null default 'upcoming' check (status in ('upcoming', 'in_progress', 'done', 'delayed')),
  planned_on date,
  done_on date,
  visible_to_customer boolean not null default true,
  sort integer not null default 0,
  created_by uuid references profiles(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists project_milestones_project on project_milestones(project_id, sort);
alter table project_milestones enable row level security;
drop policy if exists "milestones staff" on project_milestones;
create policy "milestones staff" on project_milestones for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "milestones customer read" on project_milestones;
create policy "milestones customer read" on project_milestones for select
  using (visible_to_customer and (public.is_project_customer(project_id) or public.works_on_project(project_id)));

create or replace function public.milestone_touch()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if new.status = 'done' and new.done_on is null then new.done_on := current_date; end if;
  if new.status <> 'done' then new.done_on := null; end if;
  if tg_op = 'UPDATE' and new.status = 'done' and old.status <> 'done' and new.visible_to_customer then
    perform public.notify_customer(new.project_id, 'milestone', 'Milestone reached: ' || new.title, null, '/app/projects/' || new.project_id || '/progress');
  end if;
  return new;
end $$;
drop trigger if exists milestone_touch on project_milestones;
create trigger milestone_touch before insert or update on project_milestones for each row execute function public.milestone_touch();

-- ─── Progress updates ───────────────────────────────────────────────────
create table if not exists project_updates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  author_id uuid references profiles(id) default auth.uid(),
  title text not null check (length(title) between 1 and 160),
  body text check (body is null or length(body) <= 5000),
  photo_paths text[] not null default '{}',
  visible_to_customer boolean not null default true,
  created_at timestamptz not null default now(),
  check (public.valid_site_paths(project_id, photo_paths))
);
create index if not exists project_updates_project on project_updates(project_id, created_at desc);
alter table project_updates enable row level security;
drop policy if exists "updates staff" on project_updates;
create policy "updates staff" on project_updates for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "updates customer read" on project_updates;
create policy "updates customer read" on project_updates for select
  using (visible_to_customer and public.is_project_customer(project_id));

create or replace function public.project_update_notify()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.visible_to_customer and (tg_op = 'INSERT' or not old.visible_to_customer) then
    perform public.notify_customer(new.project_id, 'update', 'Project update: ' || new.title, left(new.body, 300), '/app/projects/' || new.project_id || '/progress?tab=updates');
  end if;
  return new;
end $$;
drop trigger if exists project_update_notify on project_updates;
create trigger project_update_notify after insert or update on project_updates for each row execute function public.project_update_notify();

-- ─── Design approvals ───────────────────────────────────────────────────
alter table design_versions add column if not exists approval_requested_at timestamptz;

create table if not exists design_approvals (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  version_id uuid not null references design_versions(id) on delete cascade,
  decision text not null check (decision in ('approved', 'changes_requested')),
  signer_name text not null check (length(signer_name) between 2 and 120),
  note text check (note is null or length(note) <= 3000),
  decided_by uuid references profiles(id),
  decided_at timestamptz not null default now()
);
create index if not exists design_approvals_project on design_approvals(project_id, decided_at desc);
alter table design_approvals enable row level security;
drop policy if exists "design approvals read" on design_approvals;
create policy "design approvals read" on design_approvals for select using (public.can_access_project(project_id));
-- Written only through the RPCs below.

/** Staff send a saved design to the homeowner for approval. */
create or replace function public.request_design_approval(p_version uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v design_versions%rowtype;
begin
  if not public.is_staff() then raise exception 'Only Model Corp. staff can send a design for approval' using errcode = '42501'; end if;
  select * into v from design_versions where id = p_version;
  if not found then raise exception 'Design not found' using errcode = 'P0002'; end if;
  update design_versions set approval_requested_at = now() where id = p_version;
  perform public.notify_customer(v.project_id, 'design', 'Design ready for your approval: ' || v.name, null, '/app/projects/' || v.project_id || '/progress?tab=design');
end $$;

/** The homeowner approves a design, or asks for changes. Records who and when. */
create or replace function public.decide_design(p_version uuid, p_approve boolean, p_signer_name text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare v design_versions%rowtype; p projects%rowtype;
begin
  select * into v from design_versions where id = p_version;
  if not found then raise exception 'Design not found' using errcode = 'P0002'; end if;
  if not public.is_project_customer(v.project_id) then raise exception 'Only the homeowner can approve the design' using errcode = '42501'; end if;
  if length(trim(coalesce(p_signer_name, ''))) < 2 then raise exception 'Type your full name' using errcode = '22023'; end if;
  if not p_approve and length(trim(coalesce(p_note, ''))) < 3 then raise exception 'Say what you would like changed' using errcode = '22023'; end if;
  select * into p from projects where id = v.project_id;

  insert into design_approvals (project_id, version_id, decision, signer_name, note, decided_by)
  values (v.project_id, v.id, case when p_approve then 'approved' else 'changes_requested' end, trim(p_signer_name), nullif(trim(coalesce(p_note, '')), ''), auth.uid());

  if p_approve then
    update projects set approved_version_id = v.id,
      status = case when status in ('draft', 'designing') then 'design_approved'::project_status else status end,
      updated_at = now()
    where id = v.project_id;
    update design_versions set approval_requested_at = null where id = v.id;
    perform public.notify_staff(v.project_id, 'design', 'Design approved: ' || p.name, trim(p_signer_name) || ' approved "' || v.name || '"', '/app/projects/' || v.project_id || '/progress?tab=design');
  else
    update design_versions set approval_requested_at = null where id = v.id;
    perform public.notify_staff(v.project_id, 'design', 'Design changes requested: ' || p.name, left(p_note, 300), '/app/projects/' || v.project_id || '/progress?tab=design');
  end if;
end $$;

-- ─── Payments the homeowner sees ────────────────────────────────────────
/**
 * The homeowner's money view. Model Corp. as prime: the scheduled and
 * received payments from the ledger. Partner contractor as prime: the
 * homeowner pays the contractor directly, so only the contract amounts are
 * shown (the fee and all costs stay internal).
 */
create or replace function public.customer_payments(p_project uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare f project_financials%rowtype; v_partner boolean; v_changes bigint; v_rows jsonb; v_contractor text;
begin
  if not (public.is_project_customer(p_project) or public.is_staff()) then raise exception 'Not allowed' using errcode = '42501'; end if;
  select * into f from project_financials where project_id = p_project;
  v_partner := coalesce(f.delivery_model::text, '') = 'partner_gc_prime';
  select coalesce(sum(customer_price_cents), 0) into v_changes from change_orders
   where project_id = p_project and status = 'approved' and customer_status in ('approved', 'not_required');
  if v_partner then
    v_rows := '[]'::jsonb;
    select c.business_name into v_contractor from contractors c where c.id = f.prime_contractor_id;
  else
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', l.id, 'kind', l.kind, 'amount_cents', l.amount_cents, 'status', l.status, 'due_on', l.due_on,
      'completed_on', l.completed_on, 'method', l.method, 'label', split_part(coalesce(l.notes, ''), ' · ', 1)
    ) order by coalesce(l.due_on, l.completed_on, l.created_at::date), l.created_at), '[]'::jsonb)
    into v_rows from project_ledger l
    where l.project_id = p_project and l.direction = 'in' and l.kind in ('deposit', 'progress', 'final', 'change_order') and l.status <> 'void';
  end if;
  return jsonb_build_object(
    'partner', v_partner,
    'contractor', v_contractor,
    'contract_cents', f.contract_price_cents,
    'changes_cents', v_changes,
    'payments', v_rows
  );
end $$;

-- ─── Final walkthrough ──────────────────────────────────────────────────
create table if not exists walkthrough_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  title text not null check (length(title) between 1 and 200),
  detail text check (detail is null or length(detail) <= 2000),
  status text not null default 'open' check (status in ('open', 'fixed', 'accepted')),
  photo_paths text[] not null default '{}',
  added_by uuid references profiles(id) default auth.uid(),
  staff_note text check (staff_note is null or length(staff_note) <= 2000),
  fixed_at timestamptz,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  check (public.valid_site_paths(project_id, photo_paths))
);
create index if not exists walkthrough_items_project on walkthrough_items(project_id, created_at);
alter table walkthrough_items enable row level security;
drop policy if exists "walkthrough staff" on walkthrough_items;
create policy "walkthrough staff" on walkthrough_items for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "walkthrough read" on walkthrough_items;
create policy "walkthrough read" on walkthrough_items for select using (public.is_project_customer(project_id) or public.works_on_project(project_id));

create table if not exists project_signoffs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  kind text not null check (kind in ('walkthrough')),
  signer_name text not null check (length(signer_name) between 2 and 120),
  note text check (note is null or length(note) <= 2000),
  signed_by uuid references profiles(id),
  signed_at timestamptz not null default now(),
  unique (project_id, kind)
);
alter table project_signoffs enable row level security;
drop policy if exists "signoffs read" on project_signoffs;
create policy "signoffs read" on project_signoffs for select using (public.can_access_project(project_id));

/** The homeowner adds an item to the punch list. */
create or replace function public.customer_add_walkthrough_item(p_project uuid, p_title text, p_detail text, p_photos text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; p projects%rowtype;
begin
  if not public.is_project_customer(p_project) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if exists (select 1 from project_signoffs where project_id = p_project and kind = 'walkthrough') then
    raise exception 'The walkthrough is already signed off. Open a warranty request instead.' using errcode = '22023';
  end if;
  if not exists (select 1 from projects where id = p_project and status in ('in_progress', 'completed')) then
    raise exception 'The walkthrough list opens once work is underway' using errcode = '22023';
  end if;
  if length(trim(coalesce(p_title, ''))) < 2 then raise exception 'Describe the item' using errcode = '22023'; end if;
  if not public.valid_site_paths(p_project, p_photos) then raise exception 'Invalid photo' using errcode = '22023'; end if;
  insert into walkthrough_items (project_id, title, detail, photo_paths)
  values (p_project, trim(p_title), nullif(trim(coalesce(p_detail, '')), ''), coalesce(p_photos, '{}')) returning id into v_id;
  select * into p from projects where id = p_project;
  perform public.notify_staff(p_project, 'walkthrough', 'Walkthrough item added: ' || p.name, trim(p_title), '/app/projects/' || p_project || '/progress?tab=closeout');
  return v_id;
end $$;

/** The homeowner accepts a fixed item, or reopens it. */
create or replace function public.customer_review_walkthrough_item(p_item uuid, p_accept boolean, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare w walkthrough_items%rowtype;
begin
  select * into w from walkthrough_items where id = p_item;
  if not found then raise exception 'Item not found' using errcode = 'P0002'; end if;
  if not public.is_project_customer(w.project_id) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_accept then
    update walkthrough_items set status = 'accepted', accepted_at = now() where id = p_item;
  else
    update walkthrough_items set status = 'open', fixed_at = null,
      detail = left(coalesce(detail || E'\n\n', '') || 'Reopened: ' || coalesce(nullif(trim(p_note), ''), 'not fixed yet'), 2000)
    where id = p_item;
    perform public.notify_staff(w.project_id, 'walkthrough', 'Walkthrough item reopened', w.title, '/app/projects/' || w.project_id || '/progress?tab=closeout');
  end if;
end $$;

create or replace function public.walkthrough_touch()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'fixed' and old.status <> 'fixed' then
    new.fixed_at := now();
    perform public.notify_customer(new.project_id, 'walkthrough', 'Fixed: ' || new.title, 'Check it and accept it, or reopen it.', '/app/projects/' || new.project_id || '/progress?tab=closeout');
  end if;
  if new.status = 'accepted' and old.status <> 'accepted' and not public.is_project_customer(new.project_id) then
    raise exception 'Only the homeowner accepts walkthrough items' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists walkthrough_touch on walkthrough_items;
create trigger walkthrough_touch before update on walkthrough_items for each row execute function public.walkthrough_touch();

/** The homeowner signs off the final walkthrough: every item must be accepted. */
create or replace function public.customer_signoff_walkthrough(p_project uuid, p_signer_name text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare p projects%rowtype; v_open integer;
begin
  if not public.is_project_customer(p_project) then raise exception 'Only the homeowner can sign off' using errcode = '42501'; end if;
  if length(trim(coalesce(p_signer_name, ''))) < 2 then raise exception 'Type your full name' using errcode = '22023'; end if;
  select * into p from projects where id = p_project;
  if p.status not in ('in_progress', 'completed') then raise exception 'The walkthrough happens once work is underway' using errcode = '22023'; end if;
  select count(*) into v_open from walkthrough_items where project_id = p_project and status <> 'accepted';
  if v_open > 0 then raise exception '% item(s) still open. Accept each one first.', v_open using errcode = '22023'; end if;
  insert into project_signoffs (project_id, kind, signer_name, note, signed_by)
  values (p_project, 'walkthrough', trim(p_signer_name), nullif(trim(coalesce(p_note, '')), ''), auth.uid())
  on conflict (project_id, kind) do nothing;
  perform public.notify_staff(p_project, 'walkthrough', 'Final walkthrough signed off: ' || p.name, trim(p_signer_name), '/app/projects/' || p_project || '/progress?tab=closeout');
end $$;

-- ─── Warranty requests ──────────────────────────────────────────────────
create table if not exists warranty_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  opened_by uuid references profiles(id) default auth.uid(),
  title text not null check (length(title) between 2 and 200),
  description text not null check (length(description) between 2 and 4000),
  photo_paths text[] not null default '{}',
  status text not null default 'submitted' check (status in ('submitted', 'reviewing', 'scheduled', 'resolved', 'declined')),
  scheduled_on date,
  staff_note text check (staff_note is null or length(staff_note) <= 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (public.valid_site_paths(project_id, photo_paths))
);
create index if not exists warranty_requests_project on warranty_requests(project_id, created_at desc);
alter table warranty_requests enable row level security;
drop policy if exists "warranty staff" on warranty_requests;
create policy "warranty staff" on warranty_requests for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "warranty customer read" on warranty_requests;
create policy "warranty customer read" on warranty_requests for select using (public.is_project_customer(project_id));

create or replace function public.customer_open_warranty(p_project uuid, p_title text, p_description text, p_photos text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; p projects%rowtype;
begin
  if not public.is_project_customer(p_project) then raise exception 'Not allowed' using errcode = '42501'; end if;
  select * into p from projects where id = p_project;
  if p.status <> 'completed' then raise exception 'Warranty requests open once the project is complete. Use messages or the walkthrough list until then.' using errcode = '22023'; end if;
  if length(trim(coalesce(p_title, ''))) < 2 or length(trim(coalesce(p_description, ''))) < 2 then raise exception 'Describe the problem' using errcode = '22023'; end if;
  if not public.valid_site_paths(p_project, p_photos) then raise exception 'Invalid photo' using errcode = '22023'; end if;
  insert into warranty_requests (project_id, title, description, photo_paths)
  values (p_project, trim(p_title), trim(p_description), coalesce(p_photos, '{}')) returning id into v_id;
  perform public.notify_staff(p_project, 'warranty', 'Warranty request: ' || p.name, trim(p_title), '/app/projects/' || p_project || '/progress?tab=closeout');
  return v_id;
end $$;

create or replace function public.warranty_touch()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if new.status <> old.status then
    perform public.notify_customer(new.project_id, 'warranty', 'Warranty request ' || replace(new.status, '_', ' ') || ': ' || new.title,
      coalesce(new.staff_note, case when new.scheduled_on is not null then 'Scheduled for ' || to_char(new.scheduled_on, 'Mon DD') end),
      '/app/projects/' || new.project_id || '/progress?tab=closeout');
  end if;
  return new;
end $$;
drop trigger if exists warranty_touch on warranty_requests;
create trigger warranty_touch before update on warranty_requests for each row execute function public.warranty_touch();

-- ─── Documents: who can see each one ────────────────────────────────────
alter table documents
  add column if not exists title text,
  add column if not exists visibility text not null default 'internal',
  add column if not exists uploaded_by uuid references profiles(id) default auth.uid(),
  add column if not exists size_bytes bigint;
do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'documents'::regclass and conname = 'documents_visibility_check') then
    alter table documents add constraint documents_visibility_check check (visibility in ('internal', 'customer', 'contractors', 'everyone'));
  end if;
end $$;
drop policy if exists "documents access" on documents;
drop policy if exists "documents staff" on documents;
create policy "documents staff" on documents for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "documents customer read" on documents;
create policy "documents customer read" on documents for select
  using (visibility in ('customer', 'everyone') and public.is_project_customer(project_id));
drop policy if exists "documents contractor read" on documents;
create policy "documents contractor read" on documents for select
  using (visibility in ('contractors', 'everyone') and public.works_on_project(project_id));

-- Internal documents live under "<project>/docs/internal/"; the customer
-- media policies (0001) would otherwise let a homeowner read them.
drop policy if exists "project media read" on storage.objects;
create policy "project media read" on storage.objects for select
  using (bucket_id = 'project-media' and public.can_access_project(((storage.foldername(name))[1])::uuid)
         and (coalesce((storage.foldername(name))[2], '') <> 'docs' or public.is_staff()
              or exists (select 1 from documents d where d.storage_path = name and d.visibility in ('customer', 'everyone'))));
drop policy if exists "project media contractor read" on storage.objects;
create policy "project media contractor read" on storage.objects for select
  using (bucket_id = 'project-media' and public.works_on_project(((storage.foldername(name))[1])::uuid)
         and (coalesce((storage.foldername(name))[2], '') <> 'docs'
              or exists (select 1 from documents d where d.storage_path = name and d.visibility in ('contractors', 'everyone'))));
drop policy if exists "project media write" on storage.objects;
create policy "project media write" on storage.objects for insert
  with check (bucket_id = 'project-media' and public.can_access_project(((storage.foldername(name))[1])::uuid)
              and (coalesce((storage.foldername(name))[2], '') <> 'docs' or public.is_staff()));
drop policy if exists "project media delete" on storage.objects;
create policy "project media delete" on storage.objects for delete
  using (bucket_id = 'project-media' and public.can_access_project(((storage.foldername(name))[1])::uuid)
         and (coalesce((storage.foldername(name))[2], '') <> 'docs' or public.is_staff()));

-- ─── Grants ─────────────────────────────────────────────────────────────
revoke all on function public.request_design_approval(uuid) from public, anon;
revoke all on function public.decide_design(uuid, boolean, text, text) from public, anon;
revoke all on function public.customer_payments(uuid) from public, anon;
revoke all on function public.customer_add_walkthrough_item(uuid, text, text, text[]) from public, anon;
revoke all on function public.customer_review_walkthrough_item(uuid, boolean, text) from public, anon;
revoke all on function public.customer_signoff_walkthrough(uuid, text, text) from public, anon;
revoke all on function public.customer_open_warranty(uuid, text, text, text[]) from public, anon;
revoke all on function public.is_project_customer(uuid) from public, anon;
grant execute on function public.request_design_approval(uuid) to authenticated, service_role;
grant execute on function public.decide_design(uuid, boolean, text, text) to authenticated, service_role;
grant execute on function public.customer_payments(uuid) to authenticated, service_role;
grant execute on function public.customer_add_walkthrough_item(uuid, text, text, text[]) to authenticated, service_role;
grant execute on function public.customer_review_walkthrough_item(uuid, boolean, text) to authenticated, service_role;
grant execute on function public.customer_signoff_walkthrough(uuid, text, text) to authenticated, service_role;
grant execute on function public.customer_open_warranty(uuid, text, text, text[]) to authenticated, service_role;
grant execute on function public.is_project_customer(uuid) to authenticated, service_role;
revoke all on function public.milestone_touch() from public, anon, authenticated;
revoke all on function public.project_update_notify() from public, anon, authenticated;
revoke all on function public.walkthrough_touch() from public, anon, authenticated;
revoke all on function public.warranty_touch() from public, anon, authenticated;

grant select, insert, update, delete on project_milestones, project_updates, walkthrough_items, warranty_requests to authenticated;
grant select on design_approvals, project_signoffs to authenticated;
