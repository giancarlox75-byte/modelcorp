-- The front desk: the assistant's hours, tone and hand-over rules, what became of its leads, and first steps.
-- Run after 0010_measure.sql. Same security model: customers can only read their own rows, and the server writes.

alter table public.assistants
  add column answers text not null default 'always' check (answers in ('always', 'closed')), -- closed: only outside the hours below
  add column hours jsonb not null default '{}', -- the same shape as accounts.booking_hours. Empty: not told
  add column tone text not null default 'warm' check (tone in ('warm', 'brief', 'formal')),
  add column reply_time text not null default '' check (length(reply_time) <= 120),   -- how soon they get back to people
  add column urgent_phone text not null default '' check (length(urgent_phone) <= 40), -- given out when it can't wait
  add column hand_over text not null default '' check (length(hand_over) <= 1000);    -- what always goes to a person

alter table public.assist_chats add column urgent boolean not null default false;
alter table public.accounts add column steps_hidden boolean not null default false;

-- What became of the people the assistant brought. Only those who weren't on the customer list before they wrote.
create function public.assist_funnel(account uuid, since timestamptz) returns json
language sql stable set search_path = '' as $$
  with people as (
    select k.id, min(c.created_at) as met, bool_or(c.outcome = 'booked') as booked
    from public.assist_chats c join public.contacts k on k.id = c.contact_id
    where c.account_id = account and not c.test and not c.removed and c.created_at >= since and k.created_at >= c.created_at group by 1),
  papers as (
    select p.id, i.kind, i.status, i.total_cents, i.currency = a.currency as ours from people p
    join public.invoices i on i.contact_id = p.id and i.account_id = account and i.created_at >= p.met and i.status in ('sent', 'accepted', 'paid')
    join public.accounts a on a.id = i.account_id)
  select json_build_object(
    'people', (select count(*) from people),
    'booked', (select count(*) from people where booked),
    'quoted', (select count(distinct id) from papers),
    'won', (select count(distinct id) from papers where status in ('accepted', 'paid')),
    'paid_cents', (select coalesce(sum(total_cents), 0) from papers where kind = 'invoice' and status = 'paid' and ours),
    'waiting', (select count(*) from public.tasks where account_id = account and source = 'assistant' and not done)
  )
$$;

-- How far a new account has got, from its records.
create function public.first_steps(account uuid) returns json
language sql stable set search_path = '' as $$
  select json_build_object(
    'details', a.business_details <> '',
    'customer', exists (select 1 from public.contacts where account_id = a.id),
    'quote', exists (select 1 from public.invoices where account_id = a.id and status <> 'draft'),
    'booking', a.booking_on,
    'assistant', exists (select 1 from public.assistants where account_id = a.id and (is_on or a.plan = 'starter')),
    'report', a.report_every <> 'off',
    'product', exists (select 1 from public.products where account_id = a.id),
    'connect', exists (select 1 from public.connections where account_id = a.id and status = 'connected')
  ) from public.accounts a where a.id = account
$$;

-- For the founder: do new accounts get something done, and do they come back? By trade, the last 90 days.
create function public.admin_start() returns json
language sql stable set search_path = '' as $$
  with fresh as (
    select a.id, coalesce(a.trade, '') as trade, a.plan, a.created_at < now() - interval '7 days' as old,
      exists (select 1 from public.invoices where account_id = a.id and status <> 'draft')
        or exists (select 1 from public.sites where account_id = a.id)
        or exists (select 1 from public.bookings where account_id = a.id and email <> '')
        or exists (select 1 from public.assist_chats where account_id = a.id and not test and outcome <> 'talk') as did,
      exists (select 1 from public.chats c join public.messages m on m.chat_id = c.id where c.account_id = a.id and m.role = 'user' and m.created_at > a.created_at + interval '7 days') as back
    from public.accounts a where a.created_at > now() - interval '90 days')
  select coalesce(json_agg(t order by t.accounts desc, t.trade), '[]') from (
    select trade, count(*) as accounts, count(*) filter (where did) as did, count(*) filter (where old) as old, count(*) filter (where old and back) as back, count(*) filter (where plan <> 'starter') as paying
    from fresh group by 1) t
$$;

do $$
declare f text;
begin
  foreach f in array array['assist_funnel(uuid, timestamptz)', 'first_steps(uuid)', 'admin_start()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
