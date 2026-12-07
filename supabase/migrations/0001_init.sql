-- ════════════════════════════════════════════════════════════════════════
-- modelcorp — initial schema
-- Covers Phase 1 (live) and reserves the tables later phases build on, so the
-- data model doesn't need to be restructured as features ship.
-- ════════════════════════════════════════════════════════════════════════

create extension if not exists "pgcrypto";

-- ─── Enums ───────────────────────────────────────────────────────────────
create type user_role as enum ('customer', 'consultant', 'contractor', 'admin', 'owner');
create type room_type as enum ('bathroom', 'kitchen', 'living_room', 'bedroom', 'basement');
create type project_channel as enum ('marketplace', 'company_managed');
create type project_status as enum (
  'draft', 'designing', 'design_approved', 'estimate_requested', 'quoted',
  'contracted', 'in_progress', 'completed', 'cancelled'
);
create type photo_kind as enum ('existing', 'inspiration', 'progress', 'completed');
create type measurement_source as enum ('verified', 'manual', 'ai_estimate');
create type job_status as enum ('queued', 'running', 'succeeded', 'failed');
create type contractor_status as enum ('pending', 'verified', 'rejected', 'suspended');
create type quote_status as enum ('draft', 'submitted', 'accepted', 'declined', 'withdrawn');
create type proposal_status as enum ('draft', 'sent', 'viewed', 'approved', 'declined', 'revised');
create type lead_status as enum ('new', 'contacted', 'consult_scheduled', 'consult_done', 'proposal_sent', 'won', 'lost');

-- ─── Service areas (markets) ─────────────────────────────────────────────
create table service_areas (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  region_code text,                -- e.g. state/province code
  postal_prefixes text[] default '{}',
  in_home_consultations boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ─── Profiles (1:1 with auth.users) ─────────────────────────────────────
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null default 'customer',
  full_name text,
  phone text,
  company_name text,
  service_area_id uuid references service_areas(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  requested text := coalesce(new.raw_user_meta_data->>'role', 'customer');
begin
  -- Self-signup may only create customer or contractor accounts.
  -- Consultant/admin/owner roles are granted by an admin.
  if requested not in ('customer', 'contractor') then
    requested := 'customer';
  end if;
  insert into profiles (id, role, full_name)
  values (new.id, requested::user_role, new.raw_user_meta_data->>'full_name');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.current_role()
returns user_role language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('admin', 'owner', 'consultant') from profiles where id = auth.uid()), false)
$$;

-- ─── Leads & customers (company-managed / field consultations) ──────────
create table leads (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references profiles(id),   -- set if the lead has an account
  full_name text not null,
  email text,
  phone text,
  address_line1 text,
  city text,
  region text,
  postal_code text,
  service_area_id uuid references service_areas(id),
  source text,                                -- website, referral, rep, etc.
  status lead_status not null default 'new',
  assigned_to uuid references profiles(id),
  notes text,
  created_at timestamptz not null default now()
);

create table appointments (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references leads(id) on delete cascade,
  project_id uuid,                            -- fk added below
  consultant_id uuid references profiles(id),
  contractor_id uuid,                         -- fk added below
  kind text not null default 'consultation',  -- consultation, site_verify, install
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text,
  notes text,
  created_at timestamptz not null default now()
);

-- ─── Projects ────────────────────────────────────────────────────────────
create table projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  created_by uuid references profiles(id),    -- consultant when created in-home
  lead_id uuid references leads(id),
  channel project_channel not null default 'marketplace',
  service_area_id uuid references service_areas(id),
  name text not null,
  room_type room_type not null default 'bathroom',
  status project_status not null default 'draft',
  budget_min integer,
  budget_max integer,
  description text,
  property_address text,
  approved_version_id uuid,                   -- fk added below
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on projects(owner_id);

alter table appointments add constraint appointments_project_fk foreign key (project_id) references projects(id) on delete set null;

-- Collaborators invited to review a design
create table project_members (
  project_id uuid references projects(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  role text not null default 'reviewer',      -- reviewer, editor
  primary key (project_id, user_id)
);

create or replace function public.can_access_project(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from projects p where p.id = pid and (p.owner_id = auth.uid() or p.created_by = auth.uid()))
      or exists (select 1 from project_members m where m.project_id = pid and m.user_id = auth.uid())
      or public.is_staff()
$$;

-- ─── Measurements (every dimension is traceable) ────────────────────────
create table measurements (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  label text not null,                        -- room_width, room_depth, ceiling_height, window_1_width…
  value_m numeric(8, 4) not null,
  source measurement_source not null,
  confidence numeric(3, 2),                   -- AI estimates only
  recorded_by uuid references profiles(id),
  note text,
  created_at timestamptz not null default now()
);
create index on measurements(project_id);

-- ─── Photos ──────────────────────────────────────────────────────────────
create table photos (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  uploaded_by uuid references profiles(id),
  kind photo_kind not null default 'existing',
  storage_path text not null,                 -- bucket: project-media
  width integer,
  height integer,
  caption text,
  created_at timestamptz not null default now()
);
create index on photos(project_id);

-- ─── AI room analysis ───────────────────────────────────────────────────
create table room_analyses (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  photo_id uuid not null references photos(id) on delete cascade,
  status job_status not null default 'queued',
  provider text not null,                     -- 'anthropic'
  model text not null,
  result jsonb,                               -- RoomAnalysis (see src/lib/ai/schemas.ts)
  error text,
  created_at timestamptz not null default now()
);
create index on room_analyses(project_id);

-- ─── AI photo redesigns (image edits) ───────────────────────────────────
create table redesigns (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  source_photo_id uuid not null references photos(id) on delete cascade,
  parent_redesign_id uuid references redesigns(id),  -- iterative edits
  prompt text not null,
  masked boolean not null default false,             -- localized edit
  status job_status not null default 'queued',
  provider text not null,
  model text not null,
  output_path text,
  error text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create index on redesigns(project_id);

-- ─── 3D design versions (Phase 2) ───────────────────────────────────────
create table design_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  name text not null,
  scene jsonb not null,                       -- DesignScene (src/lib/design/types.ts)
  thumbnail_path text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create index on design_versions(project_id);
alter table projects add constraint projects_approved_version_fk foreign key (approved_version_id) references design_versions(id) on delete set null;

create table design_comments (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references design_versions(id) on delete cascade,
  author_id uuid references profiles(id),
  body text not null,
  created_at timestamptz not null default now()
);

-- ─── AI assistant recommendations ───────────────────────────────────────
create table recommendations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  title text not null,
  detail jsonb not null,                      -- what/why/cost/labor/trades affected
  decision text check (decision in ('accepted', 'rejected')),
  created_at timestamptz not null default now()
);

-- ─── Product catalog (Phase 2) ──────────────────────────────────────────
create table suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  website text,
  integration text,                           -- manual, csv, api:<name>
  created_at timestamptz not null default now()
);

create table catalog_products (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid references suppliers(id),
  sku text,
  name text not null,
  category text not null,                     -- fixture, tile, flooring, cabinet, countertop, lighting, accessory
  subcategory text,
  manufacturer text,
  description text,
  price_cents integer,
  price_unit text,                            -- each, sqft, linear_ft
  price_checked_at timestamptz,               -- prices are only shown with a date
  width_m numeric(8, 4),
  height_m numeric(8, 4),
  depth_m numeric(8, 4),
  material text,
  finish text,
  image_url text,
  product_url text,
  model_url text,                             -- GLB asset
  variants jsonb default '[]',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on catalog_products(category);

-- ─── Pricing & estimates (Phase 3) ──────────────────────────────────────
create table regional_pricing (
  id uuid primary key default gen_random_uuid(),
  service_area_id uuid references service_areas(id),
  contractor_id uuid,                         -- contractor-specific overrides
  rates jsonb not null,                       -- RateTable (src/lib/estimate/model.ts)
  effective_from date not null default current_date,
  created_at timestamptz not null default now()
);

create table estimates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  version_id uuid references design_versions(id),
  tier text,
  line_items jsonb not null,
  subtotal_cents integer not null,
  total_cents integer not null,
  status text not null default 'preliminary', -- preliminary | contractor_verified
  verified_by uuid,
  created_at timestamptz not null default now()
);

create table documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  kind text not null,                         -- project_package, proposal, dxf, ifc
  storage_path text not null,
  verification text not null default 'preliminary',
  created_at timestamptz not null default now()
);

-- ─── Proposals (company-managed) ────────────────────────────────────────
create table proposals (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  revision integer not null default 1,
  status proposal_status not null default 'draft',
  estimate_id uuid references estimates(id),
  content jsonb not null,                     -- scope, assumptions, exclusions…
  sent_at timestamptz,
  signed_at timestamptz,
  signer_name text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

-- ─── Contractors (Phase 4) ──────────────────────────────────────────────
create table contractors (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references profiles(id) on delete cascade,
  business_name text not null,
  status contractor_status not null default 'pending',
  specialties room_type[] default '{}',
  service_area_ids uuid[] default '{}',
  stripe_account_id text,
  verified_at timestamptz,
  verified_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
alter table appointments add constraint appointments_contractor_fk foreign key (contractor_id) references contractors(id);
alter table regional_pricing add constraint regional_pricing_contractor_fk foreign key (contractor_id) references contractors(id) on delete cascade;

create table contractor_credentials (
  id uuid primary key default gen_random_uuid(),
  contractor_id uuid not null references contractors(id) on delete cascade,
  kind text not null,                         -- license, insurance, bond
  number text,
  issuer text,
  expires_on date,
  storage_path text,                          -- bucket: contractor-docs
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);

create table project_assignments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  contractor_id uuid not null references contractors(id),
  status text not null default 'invited',     -- invited, accepted, declined, active, completed
  created_at timestamptz not null default now(),
  unique (project_id, contractor_id)
);

create table quotes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  contractor_id uuid not null references contractors(id),
  status quote_status not null default 'draft',
  line_items jsonb not null default '[]',
  total_cents integer,
  measurements_verified boolean not null default false,
  notes text,
  created_at timestamptz not null default now()
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  sender_id uuid not null references profiles(id),
  body text not null,
  created_at timestamptz not null default now()
);

-- ─── Payments & commissions ─────────────────────────────────────────────
create table payments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references projects(id),
  quote_id uuid references quotes(id),
  payer_id uuid references profiles(id),
  payee_contractor_id uuid references contractors(id),
  amount_cents integer not null,
  currency text not null default 'usd',
  stripe_payment_intent_id text,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table commissions (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid references payments(id),
  project_id uuid references projects(id),
  rate numeric(5, 4) not null,
  amount_cents integer not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table subscription_plans (
  id uuid primary key default gen_random_uuid(),
  audience text not null,                     -- contractor, customer
  name text not null,
  price_cents integer not null,
  interval text not null default 'month',
  features jsonb default '[]',
  stripe_price_id text,
  active boolean not null default true
);

create table disputes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references projects(id),
  opened_by uuid references profiles(id),
  status text not null default 'open',
  summary text not null,
  resolution text,
  created_at timestamptz not null default now()
);

-- ─── Platform settings & AI usage ───────────────────────────────────────
create table platform_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
insert into platform_settings (key, value) values ('commission_rate', '0.08');

create table ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  project_id uuid references projects(id) on delete set null,
  provider text not null,
  model text not null,
  operation text not null,                    -- room_analysis, redesign, assistant
  input_tokens integer,
  output_tokens integer,
  images integer,
  created_at timestamptz not null default now()
);

create table activity_log (
  id bigint generated always as identity primary key,
  actor_id uuid references profiles(id),
  project_id uuid references projects(id) on delete cascade,
  action text not null,
  meta jsonb,
  created_at timestamptz not null default now()
);

-- ════════════════════════════════════════════════════════════════════════
-- Row-level security
-- ════════════════════════════════════════════════════════════════════════
alter table profiles enable row level security;
alter table service_areas enable row level security;
alter table leads enable row level security;
alter table appointments enable row level security;
alter table projects enable row level security;
alter table project_members enable row level security;
alter table measurements enable row level security;
alter table photos enable row level security;
alter table room_analyses enable row level security;
alter table redesigns enable row level security;
alter table design_versions enable row level security;
alter table design_comments enable row level security;
alter table recommendations enable row level security;
alter table suppliers enable row level security;
alter table catalog_products enable row level security;
alter table regional_pricing enable row level security;
alter table estimates enable row level security;
alter table documents enable row level security;
alter table proposals enable row level security;
alter table contractors enable row level security;
alter table contractor_credentials enable row level security;
alter table project_assignments enable row level security;
alter table quotes enable row level security;
alter table messages enable row level security;
alter table payments enable row level security;
alter table commissions enable row level security;
alter table subscription_plans enable row level security;
alter table disputes enable row level security;
alter table platform_settings enable row level security;
alter table ai_usage enable row level security;
alter table activity_log enable row level security;

-- profiles: self read/update (role is not user-editable); staff read all
create policy "profiles self read" on profiles for select using (id = auth.uid() or public.is_staff());
create policy "profiles self update" on profiles for update using (id = auth.uid())
  with check (id = auth.uid() and role = public.current_role());
create policy "profiles admin all" on profiles for all using (public.current_role() in ('admin', 'owner'));

create policy "service areas read" on service_areas for select using (true);
create policy "service areas admin" on service_areas for all using (public.current_role() in ('admin', 'owner'));

create policy "leads staff" on leads for all using (public.is_staff());
create policy "appointments staff" on appointments for all using (public.is_staff());
create policy "appointments own" on appointments for select using (project_id is not null and public.can_access_project(project_id));

-- projects
create policy "projects read" on projects for select using (public.can_access_project(id));
create policy "projects insert" on projects for insert with check (owner_id = auth.uid() or public.is_staff());
create policy "projects update" on projects for update using (owner_id = auth.uid() or public.is_staff());
create policy "projects delete" on projects for delete using (owner_id = auth.uid() or public.current_role() in ('admin', 'owner'));

create policy "members read" on project_members for select using (public.can_access_project(project_id));
create policy "members manage" on project_members for all using (
  exists (select 1 from projects p where p.id = project_id and p.owner_id = auth.uid()) or public.is_staff()
);

-- project children: anyone with project access
do $$
declare t text;
begin
  foreach t in array array['measurements', 'photos', 'room_analyses', 'redesigns', 'design_versions', 'recommendations', 'estimates', 'documents', 'messages']
  loop
    execute format('create policy "%1$s access" on %1$s for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id))', t);
  end loop;
end $$;

create policy "comments access" on design_comments for all using (
  exists (select 1 from design_versions v where v.id = version_id and public.can_access_project(v.project_id))
);

create policy "proposals customer read" on proposals for select using (public.can_access_project(project_id));
create policy "proposals staff" on proposals for all using (public.is_staff());

create policy "catalog read" on catalog_products for select using (active or public.is_staff());
create policy "catalog admin" on catalog_products for all using (public.current_role() in ('admin', 'owner'));
create policy "suppliers read" on suppliers for select using (true);
create policy "suppliers admin" on suppliers for all using (public.current_role() in ('admin', 'owner'));

create policy "pricing read" on regional_pricing for select using (auth.uid() is not null);
create policy "pricing admin" on regional_pricing for all using (public.current_role() in ('admin', 'owner'));

create policy "contractors self" on contractors for all using (profile_id = auth.uid()) with check (profile_id = auth.uid() and status = 'pending');
create policy "contractors verified public" on contractors for select using (status = 'verified');
create policy "contractors admin" on contractors for all using (public.current_role() in ('admin', 'owner'));
create policy "credentials self" on contractor_credentials for all using (
  exists (select 1 from contractors c where c.id = contractor_id and c.profile_id = auth.uid())
);
create policy "credentials admin" on contractor_credentials for all using (public.current_role() in ('admin', 'owner'));

create policy "assignments read" on project_assignments for select using (
  public.can_access_project(project_id) or exists (select 1 from contractors c where c.id = contractor_id and c.profile_id = auth.uid())
);
create policy "assignments staff" on project_assignments for all using (public.is_staff());
create policy "quotes contractor" on quotes for all using (
  exists (select 1 from contractors c where c.id = contractor_id and c.profile_id = auth.uid())
);
create policy "quotes customer read" on quotes for select using (public.can_access_project(project_id) and status <> 'draft');
create policy "quotes staff" on quotes for all using (public.is_staff());

create policy "payments read" on payments for select using (payer_id = auth.uid() or public.is_staff());
create policy "commissions admin" on commissions for all using (public.current_role() in ('admin', 'owner'));
create policy "plans read" on subscription_plans for select using (active);
create policy "plans admin" on subscription_plans for all using (public.current_role() in ('admin', 'owner'));
create policy "disputes own" on disputes for select using (opened_by = auth.uid() or public.is_staff());
create policy "disputes open" on disputes for insert with check (opened_by = auth.uid());
create policy "disputes staff" on disputes for all using (public.is_staff());
create policy "settings admin" on platform_settings for all using (public.current_role() in ('admin', 'owner'));
create policy "ai usage own" on ai_usage for select using (user_id = auth.uid() or public.current_role() in ('admin', 'owner'));
create policy "activity staff" on activity_log for select using (public.is_staff());

-- ════════════════════════════════════════════════════════════════════════
-- Storage
-- ════════════════════════════════════════════════════════════════════════
insert into storage.buckets (id, name, public) values ('project-media', 'project-media', false)
  on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('contractor-docs', 'contractor-docs', false)
  on conflict (id) do nothing;

-- Object paths are "<project_id>/<file>"; access follows project access.
create policy "project media read" on storage.objects for select
  using (bucket_id = 'project-media' and public.can_access_project(((storage.foldername(name))[1])::uuid));
create policy "project media write" on storage.objects for insert
  with check (bucket_id = 'project-media' and public.can_access_project(((storage.foldername(name))[1])::uuid));
create policy "project media delete" on storage.objects for delete
  using (bucket_id = 'project-media' and public.can_access_project(((storage.foldername(name))[1])::uuid));

-- Contractor docs: "<auth uid>/<file>"
create policy "contractor docs own" on storage.objects for all
  using (bucket_id = 'contractor-docs' and ((storage.foldername(name))[1] = auth.uid()::text or public.current_role() in ('admin', 'owner')));
