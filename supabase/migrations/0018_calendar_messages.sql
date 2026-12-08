-- ═══════════════════════════════════════════════════════════════════════
-- 0018 · Calendar, internal messages, proposal tax and change requests
--
--   • appointments become calendar events: a title, any staff member,
--     a contractor, kinds for every scheduled thing, customer visibility.
--     Contractors see their own events. A changed time notifies the
--     contractor and (if visible) the homeowner.
--   • contractor_unavailability: days a contractor can't work.
--   • calendar_conflicts(): overlapping events for the same staff member or
--     contractor, and contractor days off.
--   • messages: an "internal" thread per project that only staff can see,
--     and attachments (photos and files under <project>/msg/<user>/).
--   • proposals: the homeowner can ask for changes (recorded, staff notified).
--   • project_signoffs: an optional rating and comment from the homeowner.
-- ═══════════════════════════════════════════════════════════════════════

-- ─── Calendar events ────────────────────────────────────────────────────
alter table appointments
  add column if not exists title text check (title is null or length(title) <= 200),
  add column if not exists assigned_to uuid references profiles(id) on delete set null,
  add column if not exists visible_to_customer boolean not null default true,
  add column if not exists all_day boolean not null default false;
update appointments set assigned_to = consultant_id where assigned_to is null and consultant_id is not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'appointments'::regclass and conname = 'appointments_kind_check') then
    alter table appointments add constraint appointments_kind_check check (kind in (
      'consultation', 'site_verify', 'property_inspection', 'contractor_visit', 'construction_start', 'install',
      'delivery', 'milestone', 'inspection', 'final_walkthrough', 'meeting', 'other'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'appointments'::regclass and conname = 'appointments_time_order') then
    alter table appointments add constraint appointments_time_order check (ends_at is null or ends_at >= starts_at);
  end if;
end $$;
create index if not exists appointments_assigned_idx on appointments(assigned_to, starts_at);
create index if not exists appointments_contractor_idx on appointments(contractor_id, starts_at);

drop policy if exists "appointments own" on appointments;
create policy "appointments own" on appointments for select
  using (project_id is not null and visible_to_customer and public.is_project_customer(project_id));
drop policy if exists "appointments contractor" on appointments;
create policy "appointments contractor" on appointments for select
  using (contractor_id is not null and contractor_id = public.my_contractor_id());

create or replace function public.appointment_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_what text; v_when text;
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    v_what := 'Cancelled';
  elsif new.starts_at is distinct from old.starts_at then
    v_what := 'Rescheduled';
  else
    return new;
  end if;
  v_when := to_char(new.starts_at, 'Mon DD, HH12:MI AM') || ' UTC';
  if new.contractor_id is not null then
    perform public.notify_contractor(new.contractor_id, new.project_id, 'schedule',
      v_what || ': ' || coalesce(new.title, replace(new.kind, '_', ' ')), case when v_what = 'Rescheduled' then 'Now ' || v_when end, '/app/jobs');
  end if;
  if new.project_id is not null and new.visible_to_customer then
    perform public.notify_customer(new.project_id, 'schedule',
      v_what || ': ' || coalesce(new.title, replace(new.kind, '_', ' ')), case when v_what = 'Rescheduled' then 'Now ' || v_when end, '/app/projects/' || new.project_id || '/progress');
  end if;
  return new;
end $$;
drop trigger if exists appointment_notify on appointments;
create trigger appointment_notify after update on appointments for each row execute function public.appointment_notify();

create or replace function public.appointment_assign_notify()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.contractor_id is not null and (tg_op = 'INSERT' or old.contractor_id is distinct from new.contractor_id) then
    perform public.notify_contractor(new.contractor_id, new.project_id, 'schedule',
      'Scheduled: ' || coalesce(new.title, replace(new.kind, '_', ' ')), to_char(new.starts_at, 'Mon DD, HH12:MI AM') || ' UTC', '/app/jobs');
  end if;
  return new;
end $$;
drop trigger if exists appointment_assign_notify on appointments;
create trigger appointment_assign_notify after insert or update of contractor_id on appointments for each row execute function public.appointment_assign_notify();

-- ─── Contractor availability ────────────────────────────────────────────
create table if not exists contractor_unavailability (
  id uuid primary key default gen_random_uuid(),
  contractor_id uuid not null references contractors(id) on delete cascade,
  starts_on date not null,
  ends_on date not null,
  note text check (note is null or length(note) <= 300),
  created_by uuid references profiles(id) default auth.uid(),
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);
create index if not exists contractor_unavailability_idx on contractor_unavailability(contractor_id, starts_on);
alter table contractor_unavailability enable row level security;
drop policy if exists "unavailability staff" on contractor_unavailability;
create policy "unavailability staff" on contractor_unavailability for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "unavailability own" on contractor_unavailability;
create policy "unavailability own" on contractor_unavailability for all
  using (contractor_id = public.my_contractor_id()) with check (contractor_id = public.my_contractor_id());
grant select, insert, update, delete on contractor_unavailability to authenticated;

/** Events that overlap the given window for the same staff member or contractor, plus contractor days off. */
create or replace function public.calendar_conflicts(p_start timestamptz, p_end timestamptz, p_staff uuid, p_contractor uuid, p_exclude uuid)
returns table (kind text, id uuid, title text, starts_at timestamptz, ends_at timestamptz, who text)
language sql stable security definer set search_path = public as $$
  select 'event', a.id, coalesce(a.title, replace(a.kind, '_', ' ')), a.starts_at, coalesce(a.ends_at, a.starts_at + interval '1 hour'),
         case when p_staff is not null and a.assigned_to = p_staff then coalesce((select full_name from profiles where id = p_staff), 'Staff')
              else coalesce((select business_name from contractors where id = p_contractor), 'Contractor') end
  from appointments a
  where public.is_staff()
    and a.status not in ('cancelled', 'no_show')
    and (p_exclude is null or a.id <> p_exclude)
    and a.starts_at < p_end and coalesce(a.ends_at, a.starts_at + interval '1 hour') > p_start
    and ((p_staff is not null and a.assigned_to = p_staff) or (p_contractor is not null and a.contractor_id = p_contractor))
  union all
  select 'unavailable', u.id, coalesce(u.note, 'Unavailable'), u.starts_on::timestamptz, (u.ends_on + 1)::timestamptz,
         coalesce((select business_name from contractors where id = u.contractor_id), 'Contractor')
  from contractor_unavailability u
  where public.is_staff() and p_contractor is not null and u.contractor_id = p_contractor
    and u.starts_on <= (p_end at time zone 'UTC')::date and u.ends_on >= (p_start at time zone 'UTC')::date
$$;

-- ─── Internal messages and attachments ──────────────────────────────────
do $$
declare c record;
begin
  for c in select conname from pg_constraint where conrelid = 'messages'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%channel%' loop
    execute format('alter table messages drop constraint %I', c.conname);
  end loop;
  for c in select conname from pg_constraint where conrelid = 'message_reads'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%channel%' loop
    execute format('alter table message_reads drop constraint %I', c.conname);
  end loop;
end $$;
alter table messages add constraint messages_channel_check check (channel in ('customer', 'contractor', 'internal'));
alter table messages add constraint messages_channel_contractor check ((channel = 'contractor') = (contractor_id is not null));
alter table message_reads add constraint message_reads_channel_check check (channel in ('customer', 'contractor', 'internal'));

/** Attachments live under "<project>/msg/<sender>/" (internal threads: "<project>/docs/internal-msg/"). */
create or replace function public.valid_message_paths(pid uuid, uid uuid, paths text[])
returns boolean language sql immutable as $fn$
  select coalesce(bool_and((p like pid::text || '/msg/' || uid::text || '/%' or p like pid::text || '/docs/internal-msg/%')
                           and p not like '%..%' and length(p) < 300), true)
  from unnest(coalesce(paths, '{}')) p
$fn$;
revoke all on function public.valid_message_paths(uuid, uuid, text[]) from public, anon;
grant execute on function public.valid_message_paths(uuid, uuid, text[]) to authenticated, service_role;

drop policy if exists "project media contractor msg write" on storage.objects;
create policy "project media contractor msg write" on storage.objects for insert
  with check (bucket_id = 'project-media' and (storage.foldername(name))[2] = 'msg'
              and (storage.foldername(name))[3] = auth.uid()::text
              and public.works_on_project(((storage.foldername(name))[1])::uuid));

alter table messages add column if not exists attachment_paths text[] not null default '{}';
do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'messages'::regclass and conname = 'messages_attachments_check') then
    alter table messages add constraint messages_attachments_check check (
      coalesce(array_length(attachment_paths, 1), 0) <= 10
      and public.valid_message_paths(project_id, sender_id, attachment_paths));
  end if;
end $$;

create or replace function public.can_access_thread(pid uuid, ch text, cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.is_staff() then exists (select 1 from projects where id = pid)
    when ch = 'customer' then coalesce(public.current_role()::text, '') <> 'contractor' and public.can_access_project(pid)
    when ch = 'contractor' then cid is not null and cid = public.my_contractor_id()
      and exists (select 1 from project_assignments a where a.project_id = pid and a.contractor_id = cid and a.status <> 'declined')
    else false  -- 'internal' is staff only
  end
$$;

drop function if exists public.thread_messages(uuid, text, uuid);
create function public.thread_messages(pid uuid, ch text, cid uuid)
returns table (id uuid, body text, created_at timestamptz, sender_id uuid, sender_name text, sender_role text, attachment_paths text[])
language sql stable security definer set search_path = public as $$
  select m.id, m.body, m.created_at, m.sender_id, s.full_name, s.role::text, m.attachment_paths
  from messages m left join profiles s on s.id = m.sender_id
  where public.can_access_thread(pid, ch, cid)
    and m.project_id = pid and m.channel = ch and m.contractor_id is not distinct from cid
  order by m.created_at
  limit 1000
$$;
revoke all on function public.thread_messages(uuid, text, uuid) from public, anon;
grant execute on function public.thread_messages(uuid, text, uuid) to authenticated, service_role;

/** When was each thread last read by people other than the sender (for "Read" receipts). */
create or replace function public.thread_read_by(pid uuid, ch text, cid uuid)
returns table (user_id uuid, name text, last_read_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.user_id, p.full_name, r.last_read_at
  from message_reads r join profiles p on p.id = r.user_id
  where public.can_access_thread(pid, ch, cid)
    and r.project_id = pid and r.channel = ch and r.contractor_id is not distinct from cid and r.user_id <> auth.uid()
$$;
revoke all on function public.thread_read_by(uuid, text, uuid) from public, anon;
grant execute on function public.thread_read_by(uuid, text, uuid) to authenticated, service_role;

-- Message attachments in storage: "<project>/msg/<sender>/…". Readers of the
-- thread need to open them: the 0016 read policy already covers project
-- members and staff, and contractors on the project. Internal-thread files
-- go under "<project>/docs/internal-msg/…" instead, which only staff can read.

-- ─── Proposal change requests ───────────────────────────────────────────
alter table proposals
  add column if not exists change_request text check (change_request is null or length(change_request) <= 4000),
  add column if not exists change_requested_at timestamptz;

create or replace function public.request_proposal_changes(p_token text, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r proposals%rowtype; p projects%rowtype;
begin
  select * into r from proposals where public_token = p_token for update;
  if not found or r.status = 'draft' then raise exception 'This proposal link isn''t valid.' using errcode = '22023'; end if;
  if r.status in ('approved', 'declined', 'revised') then raise exception 'This proposal is no longer open.' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_note, ''))) < 3 then raise exception 'Say what you would like changed.' using errcode = '22023'; end if;
  update proposals set change_request = left(btrim(p_note), 4000), change_requested_at = now() where id = r.id;
  select * into p from projects where id = r.project_id;
  perform public.notify_staff(r.project_id, 'proposal', 'Changes requested: ' || p.name, left(btrim(p_note), 300), '/app/projects/' || r.project_id || '/proposal');
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.request_proposal_changes(text, text) from public;
grant execute on function public.request_proposal_changes(text, text) to anon, authenticated, service_role;

-- ─── Homeowner rating at sign-off ───────────────────────────────────────
alter table project_signoffs add column if not exists rating smallint check (rating is null or rating between 1 and 5);

create or replace function public.customer_signoff_walkthrough(p_project uuid, p_signer_name text, p_note text, p_rating smallint default null)
returns void language plpgsql security definer set search_path = public as $$
declare p projects%rowtype; v_open integer;
begin
  if not public.is_project_customer(p_project) then raise exception 'Only the homeowner can sign off' using errcode = '42501'; end if;
  if length(trim(coalesce(p_signer_name, ''))) < 2 then raise exception 'Type your full name' using errcode = '22023'; end if;
  if p_rating is not null and (p_rating < 1 or p_rating > 5) then raise exception 'Rating is 1 to 5' using errcode = '22023'; end if;
  select * into p from projects where id = p_project;
  if p.status::text not in ('in_progress', 'final_inspection', 'completed') then raise exception 'The walkthrough happens once work is underway' using errcode = '22023'; end if;
  select count(*) into v_open from walkthrough_items where project_id = p_project and status <> 'accepted';
  if v_open > 0 then raise exception '% item(s) still open. Accept each one first.', v_open using errcode = '22023'; end if;
  insert into project_signoffs (project_id, kind, signer_name, note, signed_by, rating)
  values (p_project, 'walkthrough', trim(p_signer_name), nullif(trim(coalesce(p_note, '')), ''), auth.uid(), p_rating)
  on conflict (project_id, kind) do nothing;
  perform public.notify_staff(p_project, 'walkthrough', 'Final walkthrough signed off: ' || p.name,
    trim(p_signer_name) || case when p_rating is not null then ' · rated ' || p_rating || '/5' else '' end, '/app/projects/' || p_project || '/progress?tab=closeout');
end $$;
drop function if exists public.customer_signoff_walkthrough(uuid, text, text);
revoke all on function public.customer_signoff_walkthrough(uuid, text, text, smallint) from public, anon;
grant execute on function public.customer_signoff_walkthrough(uuid, text, text, smallint) to authenticated, service_role;

-- Punch-list items may also be added during final inspection.
create or replace function public.customer_add_walkthrough_item(p_project uuid, p_title text, p_detail text, p_photos text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; p projects%rowtype;
begin
  if not public.is_project_customer(p_project) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if exists (select 1 from project_signoffs where project_id = p_project and kind = 'walkthrough') then
    raise exception 'The walkthrough is already signed off. Open a warranty request instead.' using errcode = '22023';
  end if;
  if not exists (select 1 from projects where id = p_project and status::text in ('in_progress', 'final_inspection', 'completed')) then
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

revoke all on function public.calendar_conflicts(timestamptz, timestamptz, uuid, uuid, uuid) from public, anon;
grant execute on function public.calendar_conflicts(timestamptz, timestamptz, uuid, uuid, uuid) to authenticated, service_role;
revoke all on function public.appointment_notify() from public, anon, authenticated;
revoke all on function public.appointment_assign_notify() from public, anon, authenticated;
