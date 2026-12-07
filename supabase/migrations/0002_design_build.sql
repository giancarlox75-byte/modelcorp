-- ════════════════════════════════════════════════════════════════════════
-- modelcorp — design-build alignment
--
-- Model Corp. sells and coordinates the whole renovation. Contractors are
-- Model Corp.'s subcontractors (or, at launch, a partner general contractor
-- acts as prime). This migration:
--   1. makes company-managed the default delivery channel
--   2. records who is prime contractor on each project
--   3. adds a per-project financial record: contract price, cost lines and a
--      money-in / money-out ledger, with a profitability view
--   4. lets staff manage contractor companies that have no login yet
--   5. hides Model Corp.'s costs (contractor quotes) and draft proposals from
--      homeowners
-- Financial data is visible to owner and admin roles only.
-- ════════════════════════════════════════════════════════════════════════

-- ─── 1. Company-managed by default ──────────────────────────────────────
alter table projects alter column channel set default 'company_managed';

-- Fix: `insert … returning` on projects failed for homeowners because the
-- read policy looked the row up through can_access_project(), which cannot
-- see a row inserted by the same statement. Check the row's own columns first.
drop policy if exists "projects read" on projects;
create policy "projects read" on projects for select
  using (owner_id = auth.uid() or created_by = auth.uid() or public.can_access_project(id));

-- Homeowners can edit their own project, but not the fields staff control.
create or replace function public.guard_project_staff_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() is null for service-role/server maintenance; only guard end users.
  if auth.uid() is null or public.is_staff() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.channel := 'company_managed';
    new.lead_id := null;
    new.owner_id := auth.uid();
    new.created_by := auth.uid();
  else
    new.channel := old.channel;
    new.created_by := old.created_by;
    new.lead_id := old.lead_id;
    new.service_area_id := old.service_area_id;
    new.owner_id := old.owner_id;
  end if;
  return new;
end $$;

create trigger projects_guard_staff_fields
  before insert or update on projects
  for each row execute function public.guard_project_staff_fields();

create or replace function public.is_finance()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('admin', 'owner') from profiles where id = auth.uid()), false)
$$;

-- ─── 4. Contractor companies managed by staff ───────────────────────────
-- A contractor no longer needs a login: staff add the companies they work
-- with, and a portal login can be linked later.
alter table contractors alter column profile_id drop not null;
alter table contractors
  add column contact_name text,
  add column email text,
  add column phone text,
  add column trades text[] not null default '{}',     -- general, plumbing, electrical, tile, flooring, cabinetry, ...
  add column is_general_contractor boolean not null default false,
  add column notes text,
  add column created_by uuid references profiles(id),
  add column updated_at timestamptz not null default now();

alter table contractors add constraint contractors_trades_check check (
  trades <@ array['general', 'plumbing', 'electrical', 'tile', 'flooring', 'cabinetry', 'carpentry', 'drywall', 'painting', 'glass', 'hvac', 'demolition']::text[]
);

-- Homeowners don't browse contractors: drop the public listing.
drop policy if exists "contractors verified public" on contractors;
create policy "contractors staff read" on contractors for select using (public.is_staff());
-- security definer: avoids policy recursion with project_assignments.
create or replace function public.contractor_on_accessible_project(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from project_assignments a where a.contractor_id = cid and public.can_access_project(a.project_id))
$$;
create policy "contractors assigned read" on contractors for select using (public.contractor_on_accessible_project(id));

-- ─── 5. Costs and drafts stay internal ──────────────────────────────────
-- Contractor quotes are Model Corp.'s costs, not the customer's price.
drop policy if exists "quotes customer read" on quotes;
drop policy if exists "proposals customer read" on proposals;
create policy "proposals customer read" on proposals for select using (status <> 'draft' and public.can_access_project(project_id));

-- ─── 2 + 3. Delivery arrangement and project financials ─────────────────
create type delivery_model as enum ('partner_gc_prime', 'modelcorp_prime');
create type cost_category as enum (
  'general_contractor', 'subcontractor_labor', 'materials', 'fixtures', 'demolition',
  'disposal', 'transportation', 'permits', 'project_management', 'insurance', 'other'
);
create type cost_status as enum ('estimated', 'committed', 'invoiced', 'paid', 'void');
create type money_direction as enum ('in', 'out');
create type ledger_status as enum ('scheduled', 'completed', 'cancelled');

insert into platform_settings (key, value) values ('default_delivery_model', '"partner_gc_prime"')
  on conflict (key) do nothing;

-- One row per project. Separate from `projects` so homeowners (who can edit
-- their project row) can never read or change price, cost or margin.
create table project_financials (
  project_id uuid primary key references projects(id) on delete cascade,
  delivery_model delivery_model not null default 'partner_gc_prime',
  prime_contractor_id uuid references contractors(id) on delete set null,
  contract_price_cents bigint check (contract_price_cents is null or contract_price_cents >= 0),
  contract_signed_on date,
  proposal_id uuid references proposals(id) on delete set null,
  notes text,
  updated_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.create_project_financials()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  dm delivery_model;
begin
  select (value #>> '{}')::delivery_model into dm from platform_settings where key = 'default_delivery_model';
  insert into project_financials (project_id, delivery_model)
  values (new.id, coalesce(dm, 'partner_gc_prime'))
  on conflict (project_id) do nothing;
  return new;
end $$;

create trigger projects_create_financials
  after insert on projects
  for each row execute function public.create_project_financials();

-- Backfill projects created before this migration.
insert into project_financials (project_id)
select id from projects on conflict (project_id) do nothing;

-- Cost lines: what the project costs Model Corp.
create table project_costs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  category cost_category not null,
  description text not null check (length(description) between 1 and 300),
  contractor_id uuid references contractors(id) on delete set null,
  vendor_name text,                           -- supplier or vendor without a contractor record
  quote_id uuid references quotes(id) on delete set null,
  budget_cents bigint not null default 0 check (budget_cents >= 0),     -- planned
  committed_cents bigint check (committed_cents is null or committed_cents >= 0), -- agreed bid / PO
  status cost_status not null default 'estimated',
  invoice_number text,
  invoice_due_on date,
  notes text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on project_costs(project_id);

-- Ledger: money received from the customer and paid to contractors/vendors.
create table project_ledger (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  direction money_direction not null,
  kind text not null check (kind in ('deposit', 'progress', 'final', 'change_order', 'refund', 'payout', 'expense')),
  amount_cents bigint not null check (amount_cents > 0),
  status ledger_status not null default 'scheduled',
  due_on date,
  completed_on date,
  cost_id uuid references project_costs(id) on delete set null,  -- for payments out
  contractor_id uuid references contractors(id) on delete set null,
  method text check (method is null or method in ('check', 'ach', 'wire', 'card', 'cash', 'financing', 'other')),
  reference text,                             -- check number, transfer id
  notes text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'completed' or completed_on is not null),
  check ((direction = 'in' and kind in ('deposit', 'progress', 'final', 'change_order'))
      or (direction = 'out' and kind in ('payout', 'expense', 'refund')))
);
create index on project_ledger(project_id);

alter table project_financials enable row level security;
alter table project_costs enable row level security;
alter table project_ledger enable row level security;
create policy "financials finance" on project_financials for all using (public.is_finance()) with check (public.is_finance());
create policy "costs finance" on project_costs for all using (public.is_finance()) with check (public.is_finance());
create policy "ledger finance" on project_ledger for all using (public.is_finance()) with check (public.is_finance());

-- Profitability per project. security_invoker: callers see only rows their
-- RLS allows (finance roles).
--   projected cost = committed amount where agreed, otherwise budget; void excluded
--   gross profit   = contract price − projected cost
create view project_profitability with (security_invoker = true) as
select
  p.id as project_id,
  p.name,
  p.status,
  p.room_type,
  f.delivery_model,
  f.prime_contractor_id,
  f.contract_price_cents,
  f.contract_signed_on,
  coalesce(c.projected_cost_cents, 0) as projected_cost_cents,
  coalesce(c.committed_cost_cents, 0) as committed_cost_cents,
  coalesce(c.cost_lines, 0) as cost_lines,
  coalesce(l.received_cents, 0) as received_cents,
  coalesce(l.refunded_cents, 0) as refunded_cents,
  coalesce(l.paid_out_cents, 0) as paid_out_cents,
  coalesce(l.scheduled_in_cents, 0) as scheduled_in_cents,
  coalesce(l.scheduled_out_cents, 0) as scheduled_out_cents,
  case when f.contract_price_cents is null then null
       else f.contract_price_cents - coalesce(c.projected_cost_cents, 0) end as gross_profit_cents,
  case when f.contract_price_cents is null or f.contract_price_cents = 0 then null
       else round((f.contract_price_cents - coalesce(c.projected_cost_cents, 0))::numeric / f.contract_price_cents, 4) end as gross_margin,
  case when f.contract_price_cents is null then null
       else f.contract_price_cents - coalesce(l.received_cents, 0) + coalesce(l.refunded_cents, 0) end as customer_balance_cents,
  greatest(coalesce(c.committed_cost_cents, 0) - coalesce(l.paid_out_cents, 0), 0) as owed_to_vendors_cents
from projects p
join project_financials f on f.project_id = p.id
left join (
  select project_id,
         sum(coalesce(committed_cents, budget_cents)) filter (where status <> 'void') as projected_cost_cents,
         sum(committed_cents) filter (where status in ('committed', 'invoiced', 'paid')) as committed_cost_cents,
         count(*) filter (where status <> 'void') as cost_lines
  from project_costs group by project_id
) c on c.project_id = p.id
left join (
  select project_id,
         sum(amount_cents) filter (where direction = 'in' and status = 'completed') as received_cents,
         sum(amount_cents) filter (where direction = 'out' and kind = 'refund' and status = 'completed') as refunded_cents,
         sum(amount_cents) filter (where direction = 'out' and kind <> 'refund' and status = 'completed') as paid_out_cents,
         sum(amount_cents) filter (where direction = 'in' and status = 'scheduled') as scheduled_in_cents,
         sum(amount_cents) filter (where direction = 'out' and status = 'scheduled') as scheduled_out_cents
  from project_ledger group by project_id
) l on l.project_id = p.id;

-- Keep updated_at current.
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
create trigger project_financials_touch before update on project_financials for each row execute function public.touch_updated_at();
create trigger project_costs_touch before update on project_costs for each row execute function public.touch_updated_at();
create trigger project_ledger_touch before update on project_ledger for each row execute function public.touch_updated_at();
create trigger contractors_touch before update on contractors for each row execute function public.touch_updated_at();
