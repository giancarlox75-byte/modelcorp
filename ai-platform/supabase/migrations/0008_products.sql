-- Products people sell, on Amazon (FBA) or anywhere else: what each one earns, and when to order more.
create table public.products (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  name text not null check (length(name) between 1 and 200),
  sku text not null default '' check (length(sku) <= 60),
  asin text not null default '' check (asin ~ '^([A-Z0-9]{10})?$'),
  channel text not null default 'fba' check (channel in ('fba', 'other')),
  stage text not null default 'idea' check (stage in ('idea', 'ordered', 'selling', 'stopped')),
  -- For one item. Empty means nobody has said yet, which is not the same as nothing.
  price_cents int check (price_cents between 0 and 1000000000),
  cost_cents int check (cost_cents between 0 and 1000000000),
  ship_cents int check (ship_cents between 0 and 1000000000),
  fees_cents int check (fees_cents between 0 and 1000000000),
  ads_cents int check (ads_cents between 0 and 1000000000),
  stock int check (stock between 0 and 100000000),
  inbound int check (inbound between 0 and 100000000),
  sold_30 int check (sold_30 between 0 and 100000000),
  lead_days int check (lead_days between 0 and 365),
  counted_on date, -- when stock and sales were last updated
  notes text not null default '' check (length(notes) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.products (account_id, created_at);
create unique index on public.products (account_id, lower(sku)) where sku <> '';

alter table public.products enable row level security;
revoke all on public.products from anon, authenticated;
grant all on public.products to service_role;
grant select on public.products to authenticated;
create policy "own account" on public.products for select to authenticated using (account_id in (select public.my_accounts()));
