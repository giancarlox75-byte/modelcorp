-- Find, fix and measure: where findings came from, the regular report, results, saved competitors, and warnings.
-- Run after 0009_assistant.sql. Same security model: customers can only read their own rows, and the server writes.

alter table public.findings
  add column source text not null default '',    -- which app or record it came from
  add column period text not null default '',    -- the days it covers
  add column impact_cents bigint check (impact_cents >= 0),
  add column impact_how text not null default '', -- how that amount was worked out
  add column result text not null default '',    -- what the same source showed afterwards
  add column result_on date;

alter table public.accounts
  add column report_every text not null default 'off' check (report_every in ('off', 'day', 'week', 'month')),
  add column report_hour int not null default 7 check (report_hour between 5 and 20),
  add column reported_on date,
  add column credits_warned text not null default ''; -- the last warning about credits, so each is sent once

-- ── The regular report ────────────────────────────────────────────────
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  day date not null,
  content jsonb not null,
  created_at timestamptz not null default now(),
  unique (account_id, day)
);

-- Hands out accounts whose report is due where they are. Claimed here, so none is sent twice.
create function public.claim_reports(max_rows int) returns setof uuid
language sql set search_path = '' as $$
  update public.accounts a set reported_on = public.wall(a.timezone)::date
  where a.id in (
    select x.id from public.accounts x, lateral (select public.wall(x.timezone) as t) w
    where x.report_every <> 'off' and not x.paused and (x.reported_on is null or x.reported_on < w.t::date)
      and extract(hour from w.t) between x.report_hour and 21
      and (x.report_every = 'day' or (x.report_every = 'week' and extract(isodow from w.t) = 1) or (x.report_every = 'month' and extract(day from w.t) = 1))
    order by x.reported_on nulls first limit max_rows for update of x skip locked
  ) returning a.id
$$;

-- What happened since a moment. Only the customer's own records, so it costs no credits.
create function public.report_facts(account uuid, since timestamptz) returns json
language sql stable set search_path = '' as $$
  with paid as (select i.total_cents, i.currency = a.currency as ours from public.invoices i join public.accounts a on a.id = i.account_id
    where i.account_id = account and i.kind = 'invoice' and i.status = 'paid' and i.paid_at >= since)
  select json_build_object(
    'leads', (select count(*) from public.contacts where account_id = account and stage = 'lead' and created_at >= since),
    'bookings', (select count(*) from public.bookings where account_id = account and status = 'booked' and email <> '' and created_at >= since),
    'paid', (select count(*) from paid),
    'paid_cents', (select coalesce(sum(total_cents), 0) from paid where ours),
    'accepted', (select count(*) from public.invoices where account_id = account and kind = 'quote' and status = 'accepted' and updated_at >= since),
    'talks', (select count(*) from public.assist_chats where account_id = account and not test and not removed and used > 0 and last_at >= since),
    'needs_person', (select count(*) from public.assist_chats c where c.account_id = account and not c.test and not c.removed and c.needs_person and c.last_at >= since),
    'failed', (select count(*) from public.activity where account_id = account and outcome in ('failed', 'blocked') and created_at >= since)
  )
$$;

-- ── Results: what came of it, from records alone ──────────────────────
create function public.results(account uuid, since timestamptz) returns json
language sql stable set search_path = '' as $$
  with paid as (
    select i.*, c.source from public.invoices i join public.accounts a on a.id = i.account_id left join public.contacts c on c.id = i.contact_id
    where i.account_id = account and i.kind = 'invoice' and i.status = 'paid' and i.paid_at >= since and i.currency = a.currency),
  chased as (select * from paid where reminders > 0 and paid_at between reminded_at and reminded_at + interval '30 days'),
  found as (select * from paid where source in ('website', 'booking', 'assistant')),
  waiting as (select i.kind, i.total_cents, i.due_on < public.wall(a.timezone)::date as late from public.invoices i join public.accounts a on a.id = i.account_id
    where i.account_id = account and i.status = 'sent' and i.currency = a.currency)
  select json_build_object(
    'chased', (select count(*) from chased), 'chased_cents', (select coalesce(sum(total_cents), 0) from chased),
    'found', (select count(*) from found), 'found_cents', (select coalesce(sum(total_cents), 0) from found),
    'leads', (select coalesce(json_object_agg(source, n), '{}') from (select source, count(*) as n from public.contacts where account_id = account and source in ('website', 'booking', 'assistant') and created_at >= since group by 1) s),
    'bookings', (select count(*) from public.bookings where account_id = account and status = 'booked' and email <> '' and created_at >= since),
    'sent', (select coalesce(json_object_agg(kind, n), '{}') from (select kind, count(*) as n from public.outbox where account_id = account and created_at >= since group by 1) o),
    'fixed', (select count(*) from public.findings where account_id = account and status = 'done' and updated_at >= since),
    'late_cents', (select coalesce(sum(total_cents), 0) from waiting where kind = 'invoice' and late),
    'quoted_cents', (select coalesce(sum(total_cents), 0) from waiting where kind = 'quote')
  )
$$;

-- ── Competitors ───────────────────────────────────────────────────────
create table public.competitors (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  name text not null,
  website text not null default '' check (website = '' or website ~ '^https?://'),
  notes text not null default '',
  checked_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index on public.competitors (account_id, lower(name));

create table public.competitor_changes (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  competitor_id uuid not null references public.competitors on delete cascade,
  kind text not null check (kind in ('price', 'service', 'offer', 'website', 'hiring', 'location', 'reviews', 'other')),
  what text not null,
  matters text not null default '',
  link text not null check (link ~ '^https?://'), -- where it was seen. Nothing is saved without one
  seen_on date not null,
  created_at timestamptz not null default now()
);
create index on public.competitor_changes (account_id, seen_on desc);
create index on public.competitor_changes (competitor_id);

-- ── For the founder ───────────────────────────────────────────────────
create table public.plan_changes (
  id bigint generated always as identity primary key,
  account_id uuid references public.accounts on delete set null,
  was text not null,
  became text not null,
  created_at timestamptz not null default now()
);
create function public.note_plan() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.plan is distinct from old.plan then insert into public.plan_changes (account_id, was, became) values (new.id, old.plan, new.plan); end if;
  return new;
end $$;
create trigger note_plan after update of plan on public.accounts for each row execute function public.note_plan();

create table public.alerts (
  kind text not null,
  day date not null default current_date,
  detail text not null,
  created_at timestamptz not null default now(),
  primary key (kind, day)
);

-- What free accounts cost today, all together.
create function public.free_spent_today() returns bigint
language sql stable set search_path = '' as $$
  select coalesce(sum(u.cost_micros), 0)::bigint from public.usage u join public.accounts a on a.id = u.account_id where a.plan = 'starter' and u.created_at >= current_date
$$;
create index on public.usage (created_at);

create function public.ops_numbers() returns json
language sql stable set search_path = '' as $$
  select json_build_object(
    'spent_today', (select coalesce(sum(cost_micros), 0) from public.usage where created_at >= current_date),
    'spent_usual', (select coalesce(sum(cost_micros), 0) / 7 from public.usage where created_at >= current_date - 7 and created_at < current_date),
    'free_today', public.free_spent_today(),
    'errors_hour', (select count(*) from public.errors where created_at > now() - interval '1 hour'),
    'past_due', (select count(*) from public.accounts where billing_status in ('past_due', 'unpaid')),
    'signups_today', (select count(*) from public.accounts where created_at >= current_date),
    'signups_usual', (select count(*) / 7.0 from public.accounts where created_at >= current_date - 7 and created_at < current_date),
    'broken_apps', (select coalesce(json_agg(b order by b.name), '[]') from (select name, count(*) as accounts from public.connections where status = 'error' group by 1 having count(*) >= 3) b)
  )
$$;

create function public.admin_growth() returns json
language sql stable set search_path = '' as $$
  with cost as (select account_id, sum(cost_micros) as c from public.usage where created_at > now() - interval '30 days' group by 1)
  select json_build_object(
    'started_30d', (select count(*) from public.plan_changes where was = 'starter' and became <> 'starter' and created_at > now() - interval '30 days'),
    'stopped_30d', (select count(*) from public.plan_changes where was <> 'starter' and became = 'starter' and created_at > now() - interval '30 days'),
    'active_30d', (select count(*) from cost),
    'highest_cost', (select coalesce(max(c), 0) from cost),
    'free_cost_30d', (select coalesce(sum(c), 0) from cost join public.accounts a on a.id = cost.account_id where a.plan = 'starter'),
    'uses', json_build_array(
      json_build_array('Customers', (select count(distinct account_id) from public.contacts)),
      json_build_array('Quotes and invoices', (select count(distinct account_id) from public.invoices)),
      json_build_array('Bookings', (select count(*) from public.accounts where booking_on)),
      json_build_array('Live websites', (select count(distinct account_id) from public.sites)),
      json_build_array('Website assistant', (select count(distinct account_id) from public.assist_chats where not test)),
      json_build_array('Connected apps', (select count(distinct account_id) from public.connections where status = 'connected')),
      json_build_array('Routines', (select count(distinct account_id) from public.routines where enabled)),
      json_build_array('Regular report', (select count(*) from public.accounts where report_every <> 'off')),
      json_build_array('Check-up', (select count(distinct account_id) from public.findings)),
      json_build_array('Saved competitors', (select count(distinct account_id) from public.competitors))),
    'alerts', (select coalesce(json_agg(a), '[]') from (select kind, day, detail from public.alerts order by created_at desc limit 20) a)
  )
$$;

do $$
declare t text;
declare f text;
begin
  foreach t in array array['reports', 'competitors', 'competitor_changes', 'plan_changes', 'alerts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  foreach t in array array['reports', 'competitors', 'competitor_changes'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "own account" on public.%I for select to authenticated using (account_id in (select public.my_accounts()))', t);
  end loop;
  foreach f in array array['claim_reports(int)', 'report_facts(uuid, timestamptz)', 'results(uuid, timestamptz)', 'note_plan()', 'free_spent_today()', 'ops_numbers()', 'admin_growth()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
