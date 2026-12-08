-- ════════════════════════════════════════════════════════════════════════
-- modelcorp — paint color library
--
-- Real brand paint colors for the 3D studio. Each row is entered by the
-- owner or an admin from the manufacturer's own color page or fan deck
-- (brand, color code, name and the on-screen hex the manufacturer publishes),
-- with the URL it came from. On-screen color is an approximation: customers
-- confirm with a physical sample before painting.
-- ════════════════════════════════════════════════════════════════════════

create table if not exists paint_colors (
  id uuid primary key default gen_random_uuid(),
  brand text not null check (length(brand) between 1 and 60),
  code text check (code is null or length(code) <= 40),
  name text not null check (length(name) between 1 and 80),
  hex text not null check (hex ~ '^#[0-9a-fA-F]{6}$'),
  collection text check (collection is null or length(collection) <= 80),
  lrv numeric(5, 2) check (lrv is null or (lrv >= 0 and lrv <= 100)),
  source_url text check (source_url is null or source_url ~ '^https://'),
  active boolean not null default true,
  sort integer not null default 0,
  created_by uuid references profiles(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists paint_colors_brand_code on paint_colors (lower(brand), lower(code)) where code is not null;
create index if not exists paint_colors_active on paint_colors (active, sort, brand, name);

alter table paint_colors enable row level security;
drop policy if exists "paint read" on paint_colors;
create policy "paint read" on paint_colors for select using (active or public.is_staff());
drop policy if exists "paint admin" on paint_colors;
create policy "paint admin" on paint_colors for all using (public.current_role() in ('admin', 'owner')) with check (public.current_role() in ('admin', 'owner'));

drop trigger if exists paint_colors_touch on paint_colors;
create trigger paint_colors_touch before update on paint_colors for each row execute function public.touch_updated_at();

grant select on paint_colors to anon, authenticated;
grant insert, update, delete on paint_colors to authenticated;
