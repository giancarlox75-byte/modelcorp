-- Card payments on invoices, customers' own web domains, and online booking.
-- Run after 0002_business.sql. Same security model: customers can only read their own rows, and the server writes.

alter table public.accounts
  add column pay_account_id text unique,              -- their own Stripe account
  add column pay_ready boolean not null default false, -- Stripe says it can take cards
  add column pay_on boolean not null default true,     -- they want the button shown
  add column booking_slug text unique check (booking_slug ~ '^[a-z0-9]([a-z0-9-]{1,46})[a-z0-9]$'),
  add column booking_on boolean not null default false,
  add column booking_blocked boolean not null default false,
  add column booking_timezone text not null default 'UTC',
  add column booking_hours jsonb not null default '{"1":[["09:00","17:00"]],"2":[["09:00","17:00"]],"3":[["09:00","17:00"]],"4":[["09:00","17:00"]],"5":[["09:00","17:00"]]}', -- 0 is Sunday
  add column booking_notice_hours int not null default 12 check (booking_notice_hours between 0 and 720),
  add column booking_days int not null default 30 check (booking_days between 1 and 90),
  add column booking_intro text not null default '';

-- ── Card payments ─────────────────────────────────────────────────────
alter table public.invoices add column checkout_id text; -- the latest Stripe checkout for it

create table public.payments (
  checkout_id text primary key,
  account_id uuid not null references public.accounts on delete cascade,
  invoice_id uuid not null references public.invoices on delete cascade,
  intent_id text not null unique,
  amount_cents bigint not null check (amount_cents > 0),
  refunded_cents bigint not null default 0,
  created_at timestamptz not null default now()
);
create index on public.payments (account_id, created_at desc);
create index on public.payments (invoice_id);

-- Records a card payment once, however often Stripe tells us. 'extra' means the invoice wasn't waiting for it.
create function public.record_payment(account uuid, invoice uuid, checkout text, intent text, amount bigint, on_day date) returns text
language plpgsql set search_path = '' as $$
declare i public.invoices;
begin
  select * into i from public.invoices where id = invoice and account_id = account and kind = 'invoice' for update;
  if i.id is null then return 'unknown'; end if;
  insert into public.payments (checkout_id, account_id, invoice_id, intent_id, amount_cents) values (checkout, account, invoice, intent, amount) on conflict do nothing;
  if not found then return 'known'; end if;
  if i.status = 'sent' and i.total_cents = amount then
    update public.invoices set status = 'paid', updated_at = now() where id = i.id;
    insert into public.entries (account_id, invoice_id, kind, day, amount_cents, category, note)
      values (account, i.id, 'in', on_day, amount, 'Sales', 'Invoice ' || i.number || ', ' || i.customer_name || ', by card');
    return 'paid';
  end if;
  insert into public.entries (account_id, kind, day, amount_cents, category, note)
    values (account, 'in', on_day, amount, 'Sales', 'Extra card payment for invoice ' || i.number || ', ' || i.customer_name);
  return 'extra';
end $$;

-- Records what was refunded since last time. Returns that amount.
create function public.record_refund(account uuid, intent text, refunded bigint, on_day date) returns bigint
language plpgsql set search_path = '' as $$
declare p public.payments;
declare more bigint;
begin
  select * into p from public.payments where intent_id = intent and account_id = account for update;
  more := least(refunded, p.amount_cents) - p.refunded_cents;
  if p.checkout_id is null or more <= 0 then return 0; end if;
  update public.payments set refunded_cents = refunded_cents + more where checkout_id = p.checkout_id;
  insert into public.entries (account_id, kind, day, amount_cents, category, note)
    select account, 'out', on_day, more, 'Refunds', 'Card refund for invoice ' || i.number || ', ' || i.customer_name from public.invoices i where i.id = p.invoice_id;
  return more;
end $$;

-- As before, except that an invoice paid by card can't be unmarked: that is a refund.
create or replace function public.pay_invoice(account uuid, invoice uuid, paid boolean, on_day date) returns boolean
language plpgsql set search_path = '' as $$
declare i public.invoices;
begin
  perform 1 from public.invoices where id = invoice and account_id = account for update;
  if not paid and exists (select 1 from public.payments where invoice_id = invoice) then return false; end if;
  update public.invoices set status = case when paid then 'paid' else 'sent' end, updated_at = now()
    where id = invoice and account_id = account and kind = 'invoice' and status = case when paid then 'sent' else 'paid' end
    returning * into i;
  if i.id is null then return false; end if;
  if not paid then
    delete from public.entries where invoice_id = i.id;
  elsif i.total_cents > 0 then
    insert into public.entries (account_id, invoice_id, kind, day, amount_cents, category, note)
      values (account, i.id, 'in', on_day, i.total_cents, 'Sales', 'Invoice ' || i.number || ', ' || i.customer_name);
  end if;
  return true;
end $$;

-- ── Own domains ───────────────────────────────────────────────────────
-- Anyone may ask for a domain, but only one site can have it once its owner has proved it's theirs.
alter table public.sites
  add column domain text check (domain ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$'),
  add column domain_ref text,                             -- its id at Cloudflare
  add column domain_owned boolean not null default false, -- the DNS record that proves it was found
  add column domain_ready boolean not null default false;
create unique index on public.sites (domain) where domain_owned;

-- ── Booking ───────────────────────────────────────────────────────────
create table public.services (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  name text not null,
  about text not null default '',
  minutes int not null check (minutes between 5 and 720),
  price_cents bigint check (price_cents >= 0),
  created_at timestamptz not null default now()
);
create index on public.services (account_id, created_at);

-- 'busy' is time the owner kept for something else.
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  service_id uuid references public.services on delete set null,
  contact_id uuid references public.contacts on delete set null,
  status text not null check (status in ('booked', 'busy', 'cancelled')),
  title text not null,
  name text not null default '',
  email text not null default '',
  phone text not null default '',
  note text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  reminded boolean not null default false,
  token uuid not null unique default gen_random_uuid(), -- the private link to see or cancel it
  created_at timestamptz not null default now()
);
create index on public.bookings (account_id, starts_at);
create index on public.bookings (starts_at) where status = 'booked' and not reminded;

-- Takes a time only if it is still free. The lock makes two people pressing at once take turns.
create function public.book(account uuid, b jsonb) returns setof public.bookings
language plpgsql set search_path = '' as $$
declare s timestamptz := (b->>'starts_at')::timestamptz;
declare e timestamptz := (b->>'ends_at')::timestamptz;
begin
  perform 1 from public.accounts where id = account for update;
  if exists (select 1 from public.bookings where account_id = account and status <> 'cancelled' and starts_at < e and ends_at > s) then return; end if;
  return query insert into public.bookings (account_id, service_id, contact_id, status, title, name, email, phone, note, starts_at, ends_at)
    values (account, (b->>'service_id')::uuid, (b->>'contact_id')::uuid, b->>'status', b->>'title', coalesce(b->>'name', ''), coalesce(b->>'email', ''), coalesce(b->>'phone', ''), coalesce(b->>'note', ''), s, e)
    returning *;
end $$;

do $$
declare t text;
declare f text;
begin
  foreach t in array array['payments','services','bookings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "own account" on public.%I for select to authenticated using (account_id in (select public.my_accounts()))', t);
  end loop;
  foreach f in array array['record_payment(uuid, uuid, text, text, bigint, date)','record_refund(uuid, text, bigint, date)','pay_invoice(uuid, uuid, boolean, date)','book(uuid, jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- ── Sign-in ───────────────────────────────────────────────────────────
-- People sign in with an emailed link only. A session made with a password sees nothing (see getSession in db.ts).
create or replace function public.my_accounts() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select account_id from public.members where user_id = (select auth.uid())
    and not coalesce((select auth.jwt()) -> 'amr' @> '[{"method": "password"}]', false)
$$;
