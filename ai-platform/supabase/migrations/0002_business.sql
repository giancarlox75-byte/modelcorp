-- Running a business in ModelCorp: customers, tasks, quotes and invoices, money, files and live websites.
-- Run after 0001_platform.sql. Same security model: customers can only read their own rows, and the server writes.

alter table public.accounts
  add column currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  add column business_details text not null default '', -- printed on quotes and invoices
  add column pay_details text not null default '',      -- how the account's customers pay it
  add column timezone text not null default 'UTC',
  add column email_updates boolean not null default true;

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  name text not null,
  email text not null default '',
  phone text not null default '',
  company text not null default '',
  address text not null default '',
  stage text not null default 'lead' check (stage in ('lead', 'customer', 'past', 'other')),
  notes text not null default '',
  next_contact_on date,
  source text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.contacts (account_id, updated_at desc);
create index on public.contacts (account_id, lower(email));

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  contact_id uuid references public.contacts on delete set null,
  title text not null,
  notes text not null default '',
  due_on date,
  done boolean not null default false,
  source text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.tasks (account_id, done, due_on);

-- The customer's name and address are copied in, so an old invoice never changes.
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  contact_id uuid references public.contacts on delete set null,
  kind text not null check (kind in ('quote', 'invoice')),
  number int not null,
  status text not null default 'draft' check (status in ('draft', 'sent', 'accepted', 'paid', 'void')),
  customer_name text not null,
  customer_email text not null default '',
  customer_address text not null default '',
  currency text not null,
  items jsonb not null, -- [{description, quantity, unit_cents}]
  tax_percent numeric(6, 3) not null default 0,
  total_cents bigint not null check (total_cents >= 0),
  note text not null default '',
  issued_on date,
  due_on date,
  token uuid not null unique default gen_random_uuid(), -- the private link the customer opens
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, kind, number)
);
create index on public.invoices (account_id, created_at desc);

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  invoice_id uuid unique references public.invoices on delete cascade,
  kind text not null check (kind in ('in', 'out')),
  day date not null,
  amount_cents bigint not null check (amount_cents > 0),
  category text not null default 'Other',
  note text not null default '',
  created_at timestamptz not null default now()
);
create index on public.entries (account_id, day desc);

-- The bytes live in the private storage bucket "files", at account_id/id.
create table public.files (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  name text not null,
  type text not null,
  size int not null,
  text text, -- words taken out of spreadsheets, Word files and plain text
  made boolean not null default false, -- drawn by the AI
  created_at timestamptz not null default now()
);
create index on public.files (account_id, created_at desc);
insert into storage.buckets (id, name, public) values ('files', 'files', false) on conflict (id) do nothing;

-- html is a copy, so editing the document never changes the live site by itself.
create table public.sites (
  slug text primary key check (slug ~ '^[a-z0-9]([a-z0-9-]{1,46})[a-z0-9]$'),
  account_id uuid not null references public.accounts on delete cascade,
  document_id uuid not null unique references public.documents on delete cascade,
  html text not null,
  views bigint not null default 0,
  blocked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.sites (account_id);

create table public.document_versions (
  document_id uuid not null references public.documents on delete cascade,
  account_id uuid not null references public.accounts on delete cascade,
  version int not null,
  content text not null,
  created_at timestamptz not null default now(),
  primary key (document_id, version)
);

create function public.keep_version() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.content is distinct from old.content then
    insert into public.document_versions (document_id, account_id, version, content, created_at)
      values (old.id, old.account_id, old.version, old.content, old.updated_at) on conflict do nothing;
    delete from public.document_versions where document_id = old.id and version <= old.version - 20;
    new.version := old.version + 1;
    new.updated_at := now();
  end if;
  return new;
end $$;
create trigger keep_version before update on public.documents for each row execute function public.keep_version();

-- Quotes and invoices are each numbered 1, 2, 3 within an account.
create function public.number_invoice() returns trigger language plpgsql set search_path = '' as $$
begin
  perform 1 from public.accounts where id = new.account_id for update;
  select coalesce(max(number), 0) + 1 into new.number from public.invoices where account_id = new.account_id and kind = new.kind;
  return new;
end $$;
create trigger number_invoice before insert on public.invoices for each row execute function public.number_invoice();

-- Marks an invoice paid (or takes that back) and keeps the money list in step, as one change.
create function public.pay_invoice(account uuid, invoice uuid, paid boolean, on_day date) returns boolean
language plpgsql set search_path = '' as $$
declare i public.invoices;
begin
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

create function public.find_contacts(account uuid, words text, only_stage text, max_rows int) returns setof public.contacts
language sql stable set search_path = '' as $$
  select * from public.contacts c
  where c.account_id = account and (only_stage is null or c.stage = only_stage)
    and (coalesce(words, '') = '' or strpos(lower(concat_ws(' ', c.name, c.email, c.phone, c.company, c.notes)), lower(words)) > 0)
  order by c.updated_at desc, c.id limit max_rows
$$;

create function public.money_report(account uuid, from_day date, to_day date) returns json
language sql stable set search_path = '' as $$
  with e as (select * from public.entries where account_id = account and day between from_day and to_day)
  select json_build_object(
    'in_cents', (select coalesce(sum(amount_cents), 0) from e where kind = 'in'),
    'out_cents', (select coalesce(sum(amount_cents), 0) from e where kind = 'out'),
    'months', (select coalesce(json_agg(m order by m.month), '[]') from (
      select to_char(d, 'YYYY-MM') as month,
        (select coalesce(sum(amount_cents), 0) from e where kind = 'in' and date_trunc('month', day) = d) as in_cents,
        (select coalesce(sum(amount_cents), 0) from e where kind = 'out' and date_trunc('month', day) = d) as out_cents
      from generate_series(date_trunc('month', from_day::timestamp), to_day::timestamp, interval '1 month') d) m),
    'categories', (select coalesce(json_agg(c), '[]') from (select kind, category, sum(amount_cents) as cents from e group by 1, 2 order by 3 desc limit 40) c)
  )
$$;

-- What needs attention, for the Today page and for the AI.
create function public.business_summary(account uuid, today date) returns json
language sql stable set search_path = '' as $$
  select json_build_object(
    'customers', (select coalesce(json_object_agg(stage, n), '{}') from (select stage, count(*) as n from public.contacts where account_id = account group by 1) s),
    'open_tasks', (select count(*) from public.tasks where account_id = account and not done),
    'tasks', (select coalesce(json_agg(t), '[]') from (
      select t.id, t.title, t.notes, t.due_on, t.source, t.contact_id, c.name as customer from public.tasks t left join public.contacts c on c.id = t.contact_id
      where t.account_id = account and not t.done order by t.due_on nulls last, t.created_at limit 60) t),
    'get_back_to', (select coalesce(json_agg(c), '[]') from (
      select id, name, company, stage, next_contact_on from public.contacts where account_id = account and next_contact_on <= today order by next_contact_on limit 30) c),
    'unpaid_invoices', (select coalesce(json_agg(i), '[]') from (
      select id, number, customer_name, total_cents, currency, due_on, coalesce(due_on < today, false) as overdue from public.invoices
      where account_id = account and kind = 'invoice' and status = 'sent' order by due_on nulls last limit 40) i),
    'open_quotes', (select coalesce(json_agg(q), '[]') from (
      select id, number, customer_name, total_cents, currency, issued_on, status from public.invoices
      where account_id = account and kind = 'quote' and status = 'sent' order by issued_on limit 40) q),
    'this_month', public.money_report(account, date_trunc('month', today)::date, today)
  )
$$;

create function public.count_view(site text) returns void
language sql set search_path = '' as $$ update public.sites set views = views + 1 where slug = site $$;

create function public.stored_bytes(account uuid) returns bigint
language sql stable set search_path = '' as $$ select coalesce(sum(size), 0)::bigint from public.files where account_id = account $$;

do $$
declare t text;
declare f text;
begin
  foreach t in array array['contacts','tasks','invoices','entries','files','sites','document_versions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "own account" on public.%I for select to authenticated using (account_id in (select public.my_accounts()))', t);
  end loop;
  foreach f in array array['keep_version()','number_invoice()','pay_invoice(uuid, uuid, boolean, date)','find_contacts(uuid, text, text, int)','money_report(uuid, date, date)','business_summary(uuid, date)','count_view(text)','stored_bytes(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
