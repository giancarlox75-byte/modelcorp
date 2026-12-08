-- ════════════════════════════════════════════════════════════════════════
-- modelcorp — project messages
--
-- Each project has a customer thread (homeowner ↔ Model Corp. team) and a
-- private thread per contractor (contractor ↔ Model Corp. team). Customers
-- never see contractor threads; a contractor sees only their own thread, on
-- projects they are assigned to. Each person's read position is kept per
-- thread for unread counts.
-- ════════════════════════════════════════════════════════════════════════

alter table messages
  add column channel text not null default 'customer' check (channel in ('customer', 'contractor')),
  add column contractor_id uuid references contractors(id) on delete cascade,
  add constraint messages_channel_contractor check ((channel = 'contractor') = (contractor_id is not null)),
  add constraint messages_body_len check (length(btrim(body)) between 1 and 8000);

create index if not exists messages_thread_idx on messages(project_id, channel, contractor_id, created_at desc);
alter table messages alter column sender_id set default auth.uid();

/** The contractor company the signed-in user belongs to, if any. */
create or replace function public.my_contractor_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from contractors where profile_id = auth.uid() limit 1
$$;

/** Can the signed-in user read and write this thread? */
create or replace function public.can_access_thread(pid uuid, ch text, cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.is_staff() then exists (select 1 from projects where id = pid)
    when ch = 'customer' then coalesce(public.current_role()::text, '') <> 'contractor' and public.can_access_project(pid)
    when ch = 'contractor' then cid is not null and cid = public.my_contractor_id()
      and exists (select 1 from project_assignments a where a.project_id = pid and a.contractor_id = cid and a.status <> 'declined')
    else false
  end
$$;

drop policy if exists "messages access" on messages;
create policy "messages read" on messages for select using (public.can_access_thread(project_id, channel, contractor_id));
create policy "messages send" on messages for insert with check (sender_id = auth.uid() and public.can_access_thread(project_id, channel, contractor_id));
-- Messages are a record: nobody edits them; only owners/admins can remove one.
create policy "messages admin delete" on messages for delete using (public.current_role() in ('owner', 'admin'));

create table message_reads (
  user_id uuid not null references profiles(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  channel text not null check (channel in ('customer', 'contractor')),
  contractor_id uuid references contractors(id) on delete cascade,
  last_read_at timestamptz not null default now()
);
create unique index message_reads_thread on message_reads(user_id, project_id, channel, coalesce(contractor_id, '00000000-0000-0000-0000-000000000000'::uuid));
alter table message_reads enable row level security;
create policy "message reads own" on message_reads for all using (user_id = auth.uid()) with check (user_id = auth.uid());

/** Mark a thread read up to now. */
create or replace function public.mark_thread_read(pid uuid, ch text, cid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.can_access_thread(pid, ch, cid) then return; end if;
  update message_reads set last_read_at = now()
   where user_id = auth.uid() and project_id = pid and channel = ch and contractor_id is not distinct from cid;
  if not found then
    insert into message_reads (user_id, project_id, channel, contractor_id) values (auth.uid(), pid, ch, cid);
  end if;
end $$;

/**
 * Inbox: one row per thread the user can see that has messages, with the last
 * message and the unread count. Senders' names come along, since customers
 * can't read staff profiles directly.
 */
create or replace function public.my_threads()
returns table (project_id uuid, project_name text, channel text, contractor_id uuid, contractor_name text,
               last_body text, last_at timestamptz, last_sender_name text, unread bigint)
language sql stable security definer set search_path = public as $$
  with visible as (
    select m.* from messages m where public.can_access_thread(m.project_id, m.channel, m.contractor_id)
  ), threads as (
    select distinct on (v.project_id, v.channel, v.contractor_id) v.project_id, v.channel, v.contractor_id, v.body, v.created_at, v.sender_id
    from visible v order by v.project_id, v.channel, v.contractor_id, v.created_at desc
  )
  select t.project_id, p.name, t.channel, t.contractor_id, c.business_name, left(t.body, 280), t.created_at, s.full_name,
    (select count(*) from visible v where v.project_id = t.project_id and v.channel = t.channel and v.contractor_id is not distinct from t.contractor_id
       and v.sender_id <> auth.uid()
       and v.created_at > coalesce((select r.last_read_at from message_reads r where r.user_id = auth.uid() and r.project_id = t.project_id and r.channel = t.channel and r.contractor_id is not distinct from t.contractor_id), '-infinity'))
  from threads t
  join projects p on p.id = t.project_id
  left join contractors c on c.id = t.contractor_id
  left join profiles s on s.id = t.sender_id
  order by t.created_at desc
$$;

/** A thread's messages with sender names and roles. */
create or replace function public.thread_messages(pid uuid, ch text, cid uuid)
returns table (id uuid, body text, created_at timestamptz, sender_id uuid, sender_name text, sender_role text)
language sql stable security definer set search_path = public as $$
  select m.id, m.body, m.created_at, m.sender_id, s.full_name, s.role::text
  from messages m left join profiles s on s.id = m.sender_id
  where public.can_access_thread(pid, ch, cid)
    and m.project_id = pid and m.channel = ch and m.contractor_id is not distinct from cid
  order by m.created_at
  limit 1000
$$;

revoke all on function public.my_contractor_id() from public;
revoke all on function public.can_access_thread(uuid, text, uuid) from public;
revoke all on function public.mark_thread_read(uuid, text, uuid) from public;
revoke all on function public.my_threads() from public;
revoke all on function public.thread_messages(uuid, text, uuid) from public;
grant execute on function public.my_contractor_id() to authenticated, service_role;
grant execute on function public.can_access_thread(uuid, text, uuid) to authenticated, service_role;
grant execute on function public.mark_thread_read(uuid, text, uuid) to authenticated, service_role;
grant execute on function public.my_threads() to authenticated, service_role;
grant execute on function public.thread_messages(uuid, text, uuid) to authenticated, service_role;
grant select, insert, delete on messages to authenticated;
grant select, insert, update, delete on message_reads to authenticated;

-- Live updates (Supabase Realtime respects the read policy above).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'messages') then
    alter publication supabase_realtime add table messages;
  end if;
end $$;
