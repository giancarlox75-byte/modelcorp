-- ════════════════════════════════════════════════════════════════════════
-- modelcorp — home modernization expansion
--
-- Extends the existing platform (no parallel systems):
--   • service_categories      configurable list (Remodeling, Smart Home, …)
--   • leads / projects        tagged with service categories; SmartLiving
--                             details live on the same lead row
--   • smartliving_packages    admin-editable package concepts shown publicly
--   • contractors.trades      new specialties (low-voltage, security, solar…)
--   • catalog_products        equipment fields (compatibility, warranty)
--   • project_equipment       equipment planned/installed on a project, with
--                             warranty, manual and maintenance; costs stay
--                             staff-only and post into project_costs
--   • home_assessments        Home Intelligence Assessment + recommendations,
--                             a tokenized customer report, customer responses
--   • customer_home_record()  the homeowner's record, built only from
--                             recorded project data
-- ════════════════════════════════════════════════════════════════════════

alter type room_type add value if not exists 'whole_home';
alter type cost_category add value if not exists 'equipment';

-- ─── Service categories ──────────────────────────────────────────────────
create table if not exists service_categories (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{1,39}$'),
  label text not null check (length(label) between 1 and 80),
  description text check (description is null or length(description) <= 600),
  sort integer not null default 100,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table service_categories enable row level security;
drop policy if exists "service categories read" on service_categories;
create policy "service categories read" on service_categories for select using (active or public.is_staff());
drop policy if exists "service categories admin" on service_categories;
create policy "service categories admin" on service_categories for all using (public.is_finance()) with check (public.is_finance());

insert into service_categories (key, label, description, sort) values
  ('remodeling', 'Remodeling', 'Kitchens, bathrooms, basements, flooring, cabinetry and interior renovations.', 10),
  ('smart_home', 'Smart Home Technology', 'SmartLiving control systems, lighting, automation and window treatments.', 20),
  ('security', 'Home Security', 'Smart locks, video doorbells, cameras, sensors and access.', 30),
  ('energy', 'Energy Management', 'Energy monitoring, smart panels, solar, battery and EV charging coordination.', 40),
  ('modernization', 'Home Modernization', 'Multi-area upgrades that bring an older home up to date.', 50),
  ('electrical', 'Electrical Upgrades', 'Panels, circuits, lighting and technology infrastructure by licensed electricians.', 60),
  ('hvac', 'HVAC & Climate', 'Thermostats, zoning, ventilation and comfort, with licensed HVAC professionals.', 70),
  ('other', 'Other Home Improvements', 'Windows, doors, painting and other residential improvements.', 80)
on conflict (key) do nothing;

create or replace function public.valid_service_categories(c text[])
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(array_length(c, 1), 0) <= 12 and not exists (
    select 1 from unnest(coalesce(c, '{}')) k where not exists (select 1 from service_categories s where s.key = k)
  )
$$;

alter table projects add column if not exists service_categories text[] not null default '{remodeling}';
alter table leads
  add column if not exists service_categories text[] not null default '{}',
  add column if not exists inquiry text,
  add column if not exists smart_home jsonb not null default '{}',
  add column if not exists photo_paths text[] not null default '{}';
alter table leads drop constraint if exists leads_inquiry_check;
alter table leads add constraint leads_inquiry_check check (inquiry is null or inquiry in ('remodel', 'smartliving', 'assessment', 'general'));
alter table leads drop constraint if exists leads_room_check;
alter table leads add constraint leads_room_check check (room_type is null or room_type in ('bathroom', 'kitchen', 'basement', 'living_room', 'bedroom', 'whole_home', 'multiple', 'other'));
create index if not exists leads_categories_idx on leads using gin (service_categories);
create index if not exists projects_categories_idx on projects using gin (service_categories);

create or replace function public.categories_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  new.service_categories := array(select distinct k from unnest(coalesce(new.service_categories, '{}')) k);
  if not public.valid_service_categories(new.service_categories) then
    raise exception 'Unknown service category.' using errcode = '22023';
  end if;
  return new;
end;
$$;
drop trigger if exists projects_categories_guard on projects;
create trigger projects_categories_guard before insert or update of service_categories on projects for each row execute function public.categories_guard();
drop trigger if exists leads_categories_guard on leads;
create trigger leads_categories_guard before insert or update of service_categories on leads for each row execute function public.categories_guard();

-- SmartLiving request details, whitelisted.
create or replace function public.clean_smart_home(p jsonb)
returns jsonb language sql immutable as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'features', (select coalesce(jsonb_agg(distinct f), '[]'::jsonb) from jsonb_array_elements_text(case when jsonb_typeof(p->'features') = 'array' then p->'features' else '[]'::jsonb end) f
                  where f in ('control_panel', 'lighting', 'security', 'climate', 'water', 'shades', 'energy', 'entertainment', 'networking')),
    'existing', nullif(left(btrim(coalesce(p->>'existing', '')), 1000), ''),
    'ecosystem', case when p->>'ecosystem' in ('apple_home', 'google_home', 'alexa', 'smartthings', 'home_assistant', 'none', 'unsure') then p->>'ecosystem' end,
    'package', case when p->>'package' ~ '^[a-z0-9-]{1,40}$' then p->>'package' end,
    'home_age', case when p->>'home_age' in ('under_10', '10_25', '25_50', 'over_50', 'unsure') then p->>'home_age' end
  ))
$$;

-- Website and portal lead intake (replaces 0006's version; same rules, more fields).
create or replace function public.submit_lead(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := left(btrim(coalesce(p->>'full_name', '')), 160);
  v_email text := nullif(lower(left(btrim(coalesce(p->>'email', '')), 200)), '');
  v_phone text := nullif(left(btrim(coalesce(p->>'phone', '')), 40), '');
  v_digits text := regexp_replace(coalesce(p->>'phone', ''), '\D', '', 'g');
  v_zip text := nullif(left(btrim(coalesce(p->>'postal_code', '')), 20), '');
  v_uid uuid := auth.uid();
  v_cats text[];
  v_inquiry text := case when p->>'inquiry' in ('remodel', 'smartliving', 'assessment', 'general') then p->>'inquiry' end;
  v_smart jsonb := public.clean_smart_home(coalesce(p->'smart_home', '{}'::jsonb));
  v_photos text[] := '{}';
  v_existing uuid;
  v_id uuid;
  v_area uuid;
begin
  if length(v_name) < 2 then raise exception 'Please enter your name.' using errcode = '22023'; end if;
  if v_phone is null and v_email is null then raise exception 'Please enter a phone number or email.' using errcode = '22023'; end if;
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Please check your email address.' using errcode = '22023'; end if;
  if v_phone is not null and length(v_digits) not between 7 and 15 then raise exception 'Please check your phone number.' using errcode = '22023'; end if;
  if coalesce((p->>'consent')::boolean, false) is not true then raise exception 'Please agree to be contacted about your project.' using errcode = '22023'; end if;

  select coalesce(array_agg(distinct k), '{}') into v_cats
    from jsonb_array_elements_text(case when jsonb_typeof(p->'service_categories') = 'array' then p->'service_categories' else '[]'::jsonb end) k
   where exists (select 1 from service_categories s where s.key = k and s.active);

  -- Photos only from signed-in customers, only from their own inquiry folder.
  if v_uid is not null and jsonb_typeof(p->'photo_paths') = 'array' then
    select coalesce(array_agg(x), '{}') into v_photos from (
      select x from jsonb_array_elements_text(p->'photo_paths') x
       where x ~ ('^inquiries/' || v_uid::text || '/[A-Za-z0-9._-]{1,120}$') limit 12
    ) t;
  end if;

  if (select count(*) from leads where source = 'website' and created_at > now() - interval '1 hour') >= 200 then
    raise exception 'We''re receiving a lot of requests right now. Please call or try again shortly.' using errcode = '22023';
  end if;

  select id into v_existing from leads
   where created_at > now() - interval '24 hours'
     and ((v_phone is not null and regexp_replace(coalesce(phone, ''), '\D', '', 'g') = v_digits) or (v_email is not null and lower(email) = v_email))
   order by created_at desc limit 1;
  if v_existing is not null then
    update leads set
      message = left(concat_ws(E'\n\n', message, nullif(btrim(coalesce(p->>'message', '')), '')), 4000),
      room_type = coalesce(room_type, case when p->>'room_type' in ('bathroom', 'kitchen', 'basement', 'living_room', 'bedroom', 'whole_home', 'multiple', 'other') then p->>'room_type' end),
      service_categories = array(select distinct unnest(service_categories || v_cats)),
      inquiry = coalesce(inquiry, v_inquiry),
      smart_home = case when v_smart = '{}'::jsonb then smart_home else smart_home || v_smart end,
      photo_paths = (photo_paths || v_photos)[1:24],
      customer_id = coalesce(customer_id, v_uid),
      notes = left(concat_ws(E'\n', notes, 'Submitted a request again ' || to_char(now(), 'YYYY-MM-DD HH24:MI')), 4000)
    where id = v_existing;
    return v_existing;
  end if;

  if v_zip is not null then
    select id into v_area from service_areas
     where active and exists (select 1 from unnest(postal_prefixes) pre where v_zip like pre || '%')
     limit 1;
  end if;

  insert into leads (
    full_name, email, phone, address_line1, city, postal_code, service_area_id, source, status, customer_id,
    room_type, timeline, budget_range, financing_interest, message, contact_consent_at,
    service_categories, inquiry, smart_home, photo_paths,
    utm_source, utm_medium, utm_campaign, utm_term, utm_content, gclid, fbclid, landing_path, referrer
  ) values (
    v_name, v_email, v_phone,
    nullif(left(btrim(coalesce(p->>'address_line1', '')), 200), ''),
    nullif(left(btrim(coalesce(p->>'city', '')), 120), ''),
    v_zip, v_area, case when v_uid is null then 'website' else 'portal' end, 'new', v_uid,
    case when p->>'room_type' in ('bathroom', 'kitchen', 'basement', 'living_room', 'bedroom', 'whole_home', 'multiple', 'other') then p->>'room_type' end,
    case when p->>'timeline' in ('asap', '1_3', '3_6', 'later', 'unsure') then p->>'timeline' end,
    case when p->>'budget_range' in ('under_15', '15_30', '30_50', '50_100', 'over_100', 'unsure') then p->>'budget_range' end,
    case when p->>'financing_interest' in ('yes', 'maybe', 'no') then p->>'financing_interest' end,
    nullif(left(btrim(coalesce(p->>'message', '')), 4000), ''),
    now(),
    v_cats, v_inquiry, v_smart, v_photos,
    nullif(left(p->>'utm_source', 120), ''), nullif(left(p->>'utm_medium', 120), ''), nullif(left(p->>'utm_campaign', 200), ''),
    nullif(left(p->>'utm_term', 200), ''), nullif(left(p->>'utm_content', 200), ''),
    nullif(left(p->>'gclid', 300), ''), nullif(left(p->>'fbclid', 300), ''),
    nullif(left(p->>'landing_path', 300), ''), nullif(left(p->>'referrer', 500), '')
  ) returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.submit_lead(jsonb) from public;
grant execute on function public.submit_lead(jsonb) to anon, authenticated, service_role;

-- Customers upload inquiry photos to project-media/inquiries/<their uid>/…
drop policy if exists "inquiry photos own write" on storage.objects;
create policy "inquiry photos own write" on storage.objects for insert
  with check (bucket_id = 'project-media' and (storage.foldername(name))[1] = 'inquiries' and (storage.foldername(name))[2] = auth.uid()::text);
drop policy if exists "inquiry photos read" on storage.objects;
create policy "inquiry photos read" on storage.objects for select
  using (bucket_id = 'project-media' and (storage.foldername(name))[1] = 'inquiries' and ((storage.foldername(name))[2] = auth.uid()::text or public.is_staff()));

-- ─── SmartLiving packages (concepts with illustrative ranges) ────────────
create table if not exists smartliving_packages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,40}$'),
  name text not null check (length(name) between 1 and 80),
  tagline text check (tagline is null or length(tagline) <= 160),
  description text check (description is null or length(description) <= 2000),
  price_min_cents bigint check (price_min_cents is null or price_min_cents >= 0),
  price_max_cents bigint check (price_max_cents is null or price_max_cents >= 0),
  price_open_ended boolean not null default false,
  price_note text check (price_note is null or length(price_note) <= 300),
  inclusions text[] not null default '{}',
  optional_upgrades text[] not null default '{}',
  image_url text check (image_url is null or image_url ~ '^(/|https://)'),
  available boolean not null default true,
  sort integer not null default 100,
  updated_at timestamptz not null default now(),
  constraint package_range check (price_min_cents is null or price_max_cents is null or price_max_cents >= price_min_cents),
  constraint package_lists check (coalesce(array_length(inclusions, 1), 0) <= 30 and coalesce(array_length(optional_upgrades, 1), 0) <= 30)
);
alter table smartliving_packages enable row level security;
drop policy if exists "packages read" on smartliving_packages;
create policy "packages read" on smartliving_packages for select using (available or public.is_staff());
drop policy if exists "packages admin" on smartliving_packages;
create policy "packages admin" on smartliving_packages for all using (public.is_finance()) with check (public.is_finance());

insert into smartliving_packages (slug, name, tagline, description, price_min_cents, price_max_cents, price_open_ended, inclusions, optional_upgrades, sort) values
  ('essentials', 'SmartLiving Essentials', 'The core of a connected home.',
   'A practical starting point: comfort, entry and leak alerts, configured and explained in a homeowner walkthrough.',
   79900, 149900, false,
   array['Smart thermostat', 'Smart door lock', 'Video doorbell', 'Water leak sensors', 'Basic smart-home configuration', 'Homeowner walkthrough'],
   array['Additional leak sensors', 'Second smart lock'], 10),
  ('plus', 'SmartLiving Plus', 'Whole-room control from one screen.',
   'Adds a wall-mounted control panel, more lighting and sensors, and automations set up around your routines.',
   180000, 350000, false,
   array['Essentials items where appropriate', 'Wall-mounted touchscreen control panel', 'Additional smart lighting', 'Additional sensors', 'Smart-home automations', 'Compatible security integrations', 'Professional configuration'],
   array['Automated shades for one room', 'Outdoor smart lighting'], 20),
  ('complete', 'SmartLiving Complete', 'A coordinated, whole-home system.',
   'Expanded automation across the home, with lighting, security, shades, water protection and energy monitoring planned together.',
   500000, 1200000, true,
   array['Expanded whole-home automation', 'Multiple control screens', 'Smart lighting throughout selected areas', 'Security integrations', 'Automated window treatments', 'Water protection', 'Energy monitoring'],
   array['Smart electrical panel (licensed electrician)', 'Solar and battery integration (qualified partner)', 'HVAC integration (licensed HVAC professional)'], 30)
on conflict (slug) do nothing;

-- ─── Contractor specialties ──────────────────────────────────────────────
alter table contractors drop constraint if exists contractors_trades_check;
alter table contractors add constraint contractors_trades_check check (
  trades <@ array['general', 'plumbing', 'electrical', 'tile', 'flooring', 'cabinetry', 'carpentry', 'drywall', 'painting', 'glass', 'hvac', 'demolition', 'roofing',
                  'smart_home', 'low_voltage', 'security', 'solar_battery', 'lighting', 'networking', 'other']::text[]
);

-- ─── Equipment in the catalog ────────────────────────────────────────────
alter table catalog_products
  add column if not exists service_category text references service_categories(key),
  add column if not exists protocols text[] not null default '{}',
  add column if not exists ecosystems text[] not null default '{}',
  add column if not exists install_cost_cents integer check (install_cost_cents is null or install_cost_cents >= 0),
  add column if not exists warranty_months integer check (warranty_months is null or warranty_months between 0 and 600),
  add column if not exists licensed_trade text,
  add column if not exists manual_url text check (manual_url is null or manual_url ~ '^https://'),
  add column if not exists compatibility_notes text check (compatibility_notes is null or length(compatibility_notes) <= 1000);
alter table catalog_products drop constraint if exists catalog_category_check;
alter table catalog_products add constraint catalog_category_check check (category in (
  'fixture', 'tile', 'flooring', 'cabinet', 'countertop', 'plumbing', 'lighting', 'glass', 'accessory',
  'smart_control', 'smart_lighting', 'smart_security', 'smart_climate', 'smart_water', 'window_treatment', 'energy', 'networking', 'other'));
alter table catalog_products drop constraint if exists catalog_protocols_check;
alter table catalog_products add constraint catalog_protocols_check check (protocols <@ array['matter', 'thread', 'zigbee', 'z_wave', 'wifi', 'bluetooth', 'wired', 'proprietary']::text[]);
alter table catalog_products drop constraint if exists catalog_ecosystems_check;
alter table catalog_products add constraint catalog_ecosystems_check check (ecosystems <@ array['apple_home', 'google_home', 'alexa', 'smartthings', 'home_assistant']::text[]);

-- ─── Equipment on a project ──────────────────────────────────────────────
create table if not exists project_equipment (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  catalog_product_id uuid references catalog_products(id) on delete set null,
  service_category text references service_categories(key),
  name text not null check (length(name) between 1 and 200),
  brand text check (brand is null or length(brand) <= 120),
  model text check (model is null or length(model) <= 120),
  serial_number text check (serial_number is null or length(serial_number) <= 120),
  location text check (location is null or length(location) <= 120),
  quantity integer not null default 1 check (quantity between 1 and 999),
  unit_cost_cents bigint check (unit_cost_cents is null or unit_cost_cents >= 0),
  install_cost_cents bigint check (install_cost_cents is null or install_cost_cents >= 0),
  status text not null default 'planned' check (status in ('planned', 'ordered', 'delivered', 'installed', 'removed')),
  installed_on date,
  installed_by uuid references contractors(id) on delete set null,
  warranty_provider text check (warranty_provider is null or length(warranty_provider) <= 160),
  warranty_expires_on date,
  manual_url text check (manual_url is null or manual_url ~ '^https://'),
  document_id uuid references documents(id) on delete set null,
  install_instructions text check (install_instructions is null or length(install_instructions) <= 4000),
  maintenance text check (maintenance is null or length(maintenance) <= 2000),
  protocols text[] not null default '{}',
  notes text check (notes is null or length(notes) <= 2000),
  created_by uuid references profiles(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint equipment_installed_date check (status <> 'installed' or installed_on is not null)
);
create index if not exists project_equipment_project on project_equipment(project_id, created_at);
alter table project_equipment enable row level security;
drop policy if exists "equipment staff" on project_equipment;
create policy "equipment staff" on project_equipment for all using (public.is_staff()) with check (public.is_staff());
-- Customers and contractors read equipment through functions that leave out costs.

alter table project_costs add column if not exists equipment_id uuid references project_equipment(id) on delete set null;

-- Equipment without costs, for anyone who can see the project.
create or replace function public.project_equipment_list(p_project uuid)
returns table (id uuid, name text, brand text, model text, serial_number text, location text, quantity integer, status text,
               installed_on date, warranty_provider text, warranty_expires_on date, manual_url text, maintenance text,
               install_instructions text, service_category text, protocols text[])
language plpgsql stable security definer set search_path = public as $$
declare v_contractor boolean := public.works_on_project(p_project);
begin
  if not (public.is_staff() or public.is_project_customer(p_project) or v_contractor) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  return query
    select e.id, e.name, e.brand, e.model, e.serial_number, e.location, e.quantity, e.status, e.installed_on,
           e.warranty_provider, e.warranty_expires_on, e.manual_url, e.maintenance,
           case when public.is_staff() or v_contractor then e.install_instructions end,
           e.service_category, e.protocols
      from project_equipment e
     where e.project_id = p_project and e.status <> 'removed'
     order by e.created_at;
end;
$$;

-- A contractor on the job records an installation (never price or scope).
create or replace function public.contractor_record_install(p_id uuid, p_serial text, p_installed_on date, p_notes text)
returns void language plpgsql security definer set search_path = public as $$
declare e project_equipment;
begin
  select * into e from project_equipment where id = p_id;
  if e.id is null or not public.works_on_project(e.project_id) then raise exception 'Not allowed.' using errcode = '42501'; end if;
  if p_installed_on is null or p_installed_on > current_date + 1 then raise exception 'Enter the installation date.' using errcode = '22023'; end if;
  update project_equipment set
    status = 'installed', installed_on = p_installed_on, installed_by = public.my_contractor_id(),
    serial_number = coalesce(nullif(left(btrim(coalesce(p_serial, '')), 120), ''), serial_number),
    notes = left(concat_ws(E'\n', notes, nullif(btrim(coalesce(p_notes, '')), '')), 2000),
    updated_at = now()
  where id = p_id;
  perform public.notify_staff(e.project_id, 'equipment', 'Installed: ' || e.name, coalesce(nullif(btrim(p_notes), ''), 'Recorded by the contractor.'), '/app/projects/' || e.project_id || '/equipment');
end;
$$;

-- ─── Home Intelligence Assessment ────────────────────────────────────────
create table if not exists home_assessments (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references leads(id) on delete set null,
  project_id uuid references projects(id) on delete set null,
  title text not null default 'Home Intelligence Assessment' check (length(title) between 1 and 160),
  status text not null default 'draft' check (status in ('draft', 'sent', 'responded', 'converted', 'archived')),
  property_address text check (property_address is null or length(property_address) <= 300),
  home_age_years integer check (home_age_years is null or home_age_years between 0 and 400),
  square_feet integer check (square_feet is null or square_feet between 100 and 100000),
  stories integer check (stories is null or stories between 1 and 10),
  goals text check (goals is null or length(goals) <= 4000),
  priorities text check (priorities is null or length(priorities) <= 2000),
  budget_note text check (budget_note is null or length(budget_note) <= 300),
  findings jsonb not null default '{}',     -- { area: { rating: 1-5, notes } }
  summary text check (summary is null or length(summary) <= 4000),
  report_token text unique,
  sent_at timestamptz,
  responded_at timestamptz,
  customer_comment text check (customer_comment is null or length(customer_comment) <= 2000),
  proposal_id uuid references proposals(id) on delete set null,
  created_by uuid references profiles(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint assessment_has_subject check (lead_id is not null or project_id is not null)
);
create index if not exists home_assessments_lead on home_assessments(lead_id);
create index if not exists home_assessments_project on home_assessments(project_id);

create table if not exists assessment_recommendations (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references home_assessments(id) on delete cascade,
  area text not null check (area in ('condition', 'remodeling', 'smart_home', 'security', 'lighting', 'climate', 'water', 'energy', 'electrical', 'other')),
  service_category text references service_categories(key),
  title text not null check (length(title) between 1 and 200),
  detail text check (detail is null or length(detail) <= 2000),
  kind text not null default 'recommended' check (kind in ('recommended', 'optional')),
  priority smallint not null default 2 check (priority between 1 and 3),
  cost_low_cents bigint check (cost_low_cents is null or cost_low_cents >= 0),
  cost_high_cents bigint check (cost_high_cents is null or cost_high_cents >= 0),
  specialist text,
  rebate_note text check (rebate_note is null or length(rebate_note) <= 600),
  rebate_source_url text check (rebate_source_url is null or rebate_source_url ~ '^https://'),
  energy_note text check (energy_note is null or length(energy_note) <= 600),
  customer_choice text check (customer_choice is null or customer_choice in ('interested', 'not_now')),
  sort integer not null default 100,
  created_at timestamptz not null default now(),
  constraint rec_range check (cost_low_cents is null or cost_high_cents is null or cost_high_cents >= cost_low_cents),
  constraint rec_rebate_sourced check (rebate_note is null or rebate_source_url is not null)
);
create index if not exists assessment_recs on assessment_recommendations(assessment_id, sort);

alter table home_assessments enable row level security;
alter table assessment_recommendations enable row level security;
drop policy if exists "assessments staff" on home_assessments;
create policy "assessments staff" on home_assessments for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "assessment recs staff" on assessment_recommendations;
create policy "assessment recs staff" on assessment_recommendations for all using (public.is_staff()) with check (public.is_staff());

-- The customer's copy, by link (sent reports only). No internal notes.
create or replace function public.assessment_by_token(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a home_assessments; v_name text;
begin
  if p_token is null or length(p_token) < 24 then return null; end if;
  select * into a from home_assessments where report_token = p_token and status in ('sent', 'responded', 'converted');
  if a.id is null then return null; end if;
  select coalesce(l.full_name, pr.full_name) into v_name
    from home_assessments x left join leads l on l.id = x.lead_id left join projects p on p.id = x.project_id left join profiles pr on pr.id = p.owner_id
   where x.id = a.id;
  return jsonb_build_object(
    'id', a.id, 'title', a.title, 'status', a.status, 'customer_name', v_name, 'property_address', a.property_address,
    'home_age_years', a.home_age_years, 'square_feet', a.square_feet, 'stories', a.stories,
    'goals', a.goals, 'priorities', a.priorities, 'budget_note', a.budget_note, 'findings', a.findings, 'summary', a.summary,
    'sent_at', a.sent_at, 'responded_at', a.responded_at, 'customer_comment', a.customer_comment,
    'recommendations', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'area', r.area, 'title', r.title, 'detail', r.detail, 'kind', r.kind, 'priority', r.priority,
        'cost_low_cents', r.cost_low_cents, 'cost_high_cents', r.cost_high_cents, 'specialist', r.specialist,
        'rebate_note', r.rebate_note, 'rebate_source_url', r.rebate_source_url, 'energy_note', r.energy_note, 'customer_choice', r.customer_choice
      ) order by r.priority, r.sort, r.created_at) from assessment_recommendations r where r.assessment_id = a.id), '[]'::jsonb)
  );
end;
$$;

-- The customer marks what they're interested in; staff are notified.
create or replace function public.respond_assessment(p_token text, p_interested uuid[], p_comment text)
returns void language plpgsql security definer set search_path = public as $$
declare a home_assessments;
begin
  select * into a from home_assessments where report_token = p_token and length(p_token) >= 24 and status in ('sent', 'responded');
  if a.id is null then raise exception 'This report is no longer open for responses.' using errcode = '22023'; end if;
  update assessment_recommendations set customer_choice = case when id = any(coalesce(p_interested, '{}')) then 'interested' else 'not_now' end
   where assessment_id = a.id;
  update home_assessments set status = 'responded', responded_at = now(),
    customer_comment = nullif(left(btrim(coalesce(p_comment, '')), 2000), ''), updated_at = now()
   where id = a.id;
  if a.project_id is not null then
    perform public.notify_staff(a.project_id, 'assessment', 'Assessment response received', coalesce(array_length(p_interested, 1), 0) || ' recommendation(s) marked interested.', '/app/assessments/' || a.id);
  else
    insert into notifications (user_id, kind, title, body, href)
      select pr.id, 'assessment', 'Assessment response received', coalesce(array_length(p_interested, 1), 0) || ' recommendation(s) marked interested.', '/app/assessments/' || a.id
        from profiles pr where pr.role in ('owner', 'admin', 'consultant');
  end if;
end;
$$;

-- ─── The homeowner's record (only recorded data) ─────────────────────────
create or replace function public.customer_home_record()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'projects', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'room_type', p.room_type, 'status', p.status, 'service_categories', p.service_categories,
        'property_address', p.property_address, 'contract_signed_on', f.contract_signed_on
      ) order by p.created_at desc) from projects p left join project_financials f on f.project_id = p.id
      where p.owner_id = auth.uid() and p.status <> 'draft'), '[]'::jsonb),
    'equipment', coalesce((select jsonb_agg(jsonb_build_object(
        'id', e.id, 'project_id', e.project_id, 'project_name', p.name, 'name', e.name, 'brand', e.brand, 'model', e.model,
        'serial_number', e.serial_number, 'location', e.location, 'quantity', e.quantity, 'installed_on', e.installed_on,
        'warranty_provider', e.warranty_provider, 'warranty_expires_on', e.warranty_expires_on, 'manual_url', e.manual_url,
        'maintenance', e.maintenance, 'installer', c.business_name
      ) order by e.installed_on desc nulls last) from project_equipment e join projects p on p.id = e.project_id
        left join contractors c on c.id = e.installed_by
      where p.owner_id = auth.uid() and e.status = 'installed'), '[]'::jsonb),
    'warranty_requests', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'project_id', w.project_id, 'title', w.title, 'status', w.status, 'created_at', w.created_at) order by w.created_at desc)
      from warranty_requests w join projects p on p.id = w.project_id where p.owner_id = auth.uid()), '[]'::jsonb)
  )
$$;

revoke all on function public.valid_service_categories(text[]) from public, anon;
revoke all on function public.project_equipment_list(uuid) from public, anon;
revoke all on function public.contractor_record_install(uuid, text, date, text) from public, anon;
revoke all on function public.assessment_by_token(text) from public;
revoke all on function public.respond_assessment(text, uuid[], text) from public;
revoke all on function public.customer_home_record() from public, anon;
grant execute on function public.project_equipment_list(uuid) to authenticated, service_role;
grant execute on function public.contractor_record_install(uuid, text, date, text) to authenticated, service_role;
grant execute on function public.assessment_by_token(text) to anon, authenticated, service_role;
grant execute on function public.respond_assessment(text, uuid[], text) to anon, authenticated, service_role;
grant execute on function public.customer_home_record() to authenticated, service_role;
grant execute on function public.valid_service_categories(text[]) to authenticated, service_role;

grant select on service_categories, smartliving_packages to anon;
grant select, insert, update, delete on service_categories, smartliving_packages, project_equipment, home_assessments, assessment_recommendations to authenticated;
grant all on service_categories, smartliving_packages, project_equipment, home_assessments, assessment_recommendations to service_role;
