-- Repeat invoices, automatic follow-ups, trade setups, invitations, presentations and small apps.
-- Run after 0006_apps.sql. Same security model: customers can only read their own rows, and the server writes.

alter table public.accounts
  add column trade text,
  add column auto_remind boolean not null default false,  -- email reminders about late invoices
  add column review_link text not null default '',        -- where their customers can write a review
  add column review_since timestamptz,                    -- null: don't ask. Only invoices paid after this are asked about
  add column text_reminders boolean not null default false,
  add column invite_code text unique;

alter table public.documents drop constraint documents_kind_check;
alter table public.documents add constraint documents_kind_check check (kind in ('document', 'website', 'table', 'presentation', 'app'));

-- What an app keeps for its workspace. An app put online keeps things in each visitor's own browser instead.
create table public.app_data (
  document_id uuid primary key references public.documents on delete cascade,
  account_id uuid not null references public.accounts on delete cascade,
  data jsonb not null check (length(data::text) <= 300000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── Repeat invoices ───────────────────────────────────────────────────
create table public.repeats (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  contact_id uuid references public.contacts on delete set null,
  customer_name text not null,
  customer_email text not null default '',
  customer_address text not null default '',
  currency text not null,
  items jsonb not null,
  tax_percent numeric(6, 3) not null default 0,
  total_cents bigint not null check (total_cents >= 0),
  note text not null default '',
  every text not null check (every in ('week', 'two weeks', 'month', 'quarter', 'year')),
  first_on date not null,
  step int not null default 0,   -- counted from first_on, so the 31st stays the 31st
  next_on date not null,
  days_to_pay int not null default 14 check (days_to_pay between 0 and 120),
  send boolean not null default false, -- finish and email it by itself; otherwise it waits as a draft
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.repeats (account_id, created_at);
create index on public.repeats (next_on) where enabled;

alter table public.invoices
  add column repeat_id uuid references public.repeats on delete set null,
  add column remind boolean not null default true,
  add column reminders int not null default 0,
  add column reminded_at timestamptz,
  add column paid_at timestamptz,
  add column review_asked boolean not null default false;
create index on public.invoices (due_on) where kind = 'invoice' and status = 'sent';
create index on public.invoices (paid_at) where status = 'paid' and not review_asked;

create function public.stamp_paid() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'paid' and old.status <> 'paid' then new.paid_at := now();
  elsif new.status <> 'paid' then new.paid_at := null;
  end if;
  return new;
end $$;
create trigger stamp_paid before update of status on public.invoices for each row execute function public.stamp_paid();

-- ── What was sent to customers' customers, and who asked us to stop ───
create table public.outbox (
  id bigint generated always as identity primary key,
  account_id uuid not null references public.accounts on delete cascade,
  kind text not null check (kind in ('invoice', 'reminder', 'review', 'text')),
  recipient text not null,
  created_at timestamptz not null default now()
);
create index on public.outbox (account_id, created_at desc);

create table public.mail_stops (
  account_id uuid not null references public.accounts on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  primary key (account_id, email)
);

-- The clock on the wall in a time zone. One bad name must not stop everybody's mail.
create function public.wall(zone text) returns timestamp language plpgsql stable set search_path = '' as $$
begin
  return now() at time zone zone;
exception when others then
  return now() at time zone 'UTC';
end $$;

-- People get mail during the day, within a daily limit, from paid plans that aren't paused.
create function public.may_mail(a public.accounts) returns boolean language sql stable set search_path = '' as $$
  select a.plan <> 'starter' and not a.paused
    and extract(hour from public.wall(a.timezone)) between 8 and 18
    and (select count(*) from public.outbox o where o.account_id = a.id and o.created_at > now() - interval '1 day') < 200
$$;

create function public.due_repeats(max_rows int) returns table (id uuid, account_id uuid)
language sql stable set search_path = '' as $$
  select r.id, r.account_id from public.repeats r join public.accounts a on a.id = r.account_id
  where r.enabled and not a.paused and r.next_on <= public.wall(a.timezone)::date
    and extract(hour from public.wall(a.timezone)) between 8 and 18
  order by r.next_on limit max_rows
$$;

-- Makes the draft and moves to the next date as one change, so none is lost or made twice.
-- After a long pause it makes one invoice, not one for every date that went by.
create function public.run_repeat(repeat uuid, today date) returns uuid
language plpgsql set search_path = '' as $$
declare r public.repeats;
declare made uuid;
declare length interval;
begin
  select * into r from public.repeats where id = repeat and enabled and next_on <= today for update;
  if r.id is null then return null; end if;
  length := case r.every when 'week' then interval '7 days' when 'two weeks' then interval '14 days' when 'month' then interval '1 month' when 'quarter' then interval '3 months' else interval '1 year' end;
  insert into public.invoices (account_id, contact_id, kind, number, customer_name, customer_email, customer_address, currency, items, tax_percent, total_cents, note, due_on, repeat_id)
    values (r.account_id, r.contact_id, 'invoice', 0, r.customer_name, r.customer_email, r.customer_address, r.currency, r.items, r.tax_percent, r.total_cents, r.note, today + r.days_to_pay, r.id)
    returning id into made;
  loop
    r.step := r.step + 1;
    r.next_on := (r.first_on + r.step * length)::date;
    exit when r.next_on > today;
  end loop;
  update public.repeats set step = r.step, next_on = r.next_on where id = r.id;
  return made;
end $$;

-- Late invoices due a reminder: 1, 7 and 14 days after the due date. Claimed here, so none is sent twice.
create function public.claim_reminders(max_rows int) returns setof public.invoices
language sql set search_path = '' as $$
  update public.invoices i set reminders = i.reminders + 1, reminded_at = now()
  where i.id in (
    select x.id from public.invoices x join public.accounts a on a.id = x.account_id
    where x.kind = 'invoice' and x.status = 'sent' and x.remind and x.customer_email <> '' and x.total_cents > 0 and x.reminders < 3
      and x.due_on + (array[1, 7, 14])[x.reminders + 1] <= public.wall(a.timezone)::date
      and x.due_on > public.wall(a.timezone)::date - 60
      and (x.reminded_at is null or x.reminded_at < now() - interval '5 days')
      and a.auto_remind and public.may_mail(a)
      and not exists (select 1 from public.mail_stops m where m.account_id = a.id and m.email = lower(x.customer_email))
    order by x.due_on limit max_rows for update of x skip locked
  ) returning i.*
$$;

-- Everyone who paid is asked, happy or not, two days later and at most twice a year.
create function public.claim_reviews(max_rows int) returns setof public.invoices
language sql set search_path = '' as $$
  update public.invoices i set review_asked = true
  where i.status = 'paid' and not i.review_asked and i.id in (
    select distinct on (x.account_id, lower(x.customer_email)) x.id from public.invoices x join public.accounts a on a.id = x.account_id
    where x.kind = 'invoice' and x.status = 'paid' and not x.review_asked and x.customer_email <> ''
      and x.paid_at between now() - interval '21 days' and now() - interval '2 days' and x.paid_at > a.review_since
      and a.review_link <> '' and public.may_mail(a)
      and not exists (select 1 from public.mail_stops m where m.account_id = a.id and m.email = lower(x.customer_email))
      and not exists (select 1 from public.outbox o where o.account_id = a.id and o.kind = 'review' and o.recipient = lower(x.customer_email) and o.created_at > now() - interval '180 days')
    order by x.account_id, lower(x.customer_email), x.paid_at limit max_rows
  ) returning i.*
$$;

alter table public.bookings add column text_ok boolean not null default false;

-- ── Inviting friends ──────────────────────────────────────────────────
create table public.referrals (
  account_id uuid primary key references public.accounts on delete cascade, -- who joined
  invited_by uuid not null references public.accounts on delete cascade check (invited_by <> account_id),
  rewarded_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.referrals (invited_by);

create table public.credit_grants (
  id bigint generated always as identity primary key,
  account_id uuid not null references public.accounts on delete cascade,
  credits int not null check (credits > 0), -- on top of the plan, every month until then
  until timestamptz not null,
  reason text not null,
  created_at timestamptz not null default now()
);
create index on public.credit_grants (account_id, until);

-- Once, when the friend first pays: both get the extra credits.
create function public.reward_referral(account uuid, extra int, months int) returns uuid
language plpgsql set search_path = '' as $$
declare r public.referrals;
begin
  update public.referrals set rewarded_at = now() where account_id = account and rewarded_at is null returning * into r;
  if r.account_id is null then return null; end if;
  insert into public.credit_grants (account_id, credits, until, reason)
    select x, extra, now() + make_interval(months => months), 'invitation' from unnest(array[r.account_id, r.invited_by]) x;
  return r.invited_by;
end $$;

create function public.extra_credits(account uuid) returns int
language sql stable set search_path = '' as $$ select coalesce(sum(credits), 0)::int from public.credit_grants where account_id = account and until > now() $$;

do $$
declare t text;
declare f text;
begin
  foreach t in array array['app_data','repeats','outbox','mail_stops','referrals','credit_grants'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "own account" on public.%I for select to authenticated using (account_id in (select public.my_accounts()))', t);
  end loop;
  foreach f in array array['stamp_paid()','wall(text)','may_mail(public.accounts)','due_repeats(int)','run_repeat(uuid, date)','claim_reminders(int)','claim_reviews(int)','reward_referral(uuid, int, int)','extra_credits(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
