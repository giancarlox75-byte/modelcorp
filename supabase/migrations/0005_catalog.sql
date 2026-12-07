-- ════════════════════════════════════════════════════════════════════════
-- modelcorp — product catalog
--
-- Real products Model Corp. sells, entered by the owner or an admin:
--   • a price is only stored with the date it was checked and where it came
--     from (supplier website, quote, price list, invoice);
--   • studio_kind / surface_material link a product to the 3D studio, so a
--     generic fixture or finish can be swapped for the real product and the
--     estimate uses its price instead of a planning allowance;
--   • suppliers (where Model Corp. buys) are internal: staff only.
-- No products are seeded. The catalog starts empty.
-- ════════════════════════════════════════════════════════════════════════

alter table suppliers
  add column contact_name text,
  add column email text,
  add column phone text,
  add column account_number text,
  add column notes text,
  add column active boolean not null default true,
  add column created_by uuid references profiles(id),
  add column updated_at timestamptz not null default now();

drop policy if exists "suppliers read" on suppliers;
create policy "suppliers staff read" on suppliers for select using (public.is_staff());

alter table catalog_products
  add column studio_kind text,
  add column surface_material text,
  add column finish_key text,
  add column price_source text,
  add column coverage_sqft numeric(8, 3),
  add column lead_time_days integer,
  add column created_by uuid references profiles(id),
  add column updated_at timestamptz not null default now();

alter table catalog_products
  add constraint catalog_category_check check (category in ('fixture', 'tile', 'flooring', 'cabinet', 'countertop', 'plumbing', 'lighting', 'glass', 'accessory', 'other')),
  add constraint catalog_unit_check check (price_unit is null or price_unit in ('each', 'sqft', 'linear_ft', 'box')),
  add constraint catalog_price_dated check (price_cents is null or (price_cents >= 0 and price_checked_at is not null and price_unit is not null)),
  add constraint catalog_box_coverage check (price_unit is distinct from 'box' or coalesce(coverage_sqft, 0) > 0),
  add constraint catalog_source_check check (price_source is null or price_source in ('website', 'quote', 'price_list', 'invoice', 'other')),
  add constraint catalog_studio_kind_check check (studio_kind is null or studio_kind in (
    'vanity_single', 'vanity_double', 'vanity_floating', 'tub_freestanding', 'tub_builtin', 'shower_walkin', 'toilet', 'mirror', 'pendant', 'towel_rack', 'shelf')),
  add constraint catalog_surface_check check (surface_material is null or surface_material in (
    'paint', 'ceramic_tile', 'porcelain_tile', 'subway_tile', 'marble', 'natural_stone', 'luxury_vinyl', 'hardwood', 'wallpaper', 'concrete')),
  add constraint catalog_finish_check check (finish_key is null or finish_key in ('matte_black', 'brushed_gold', 'polished_chrome', 'brushed_nickel', 'oil_rubbed_bronze')),
  add constraint catalog_one_studio_link check (studio_kind is null or surface_material is null),
  add constraint catalog_dims_positive check (coalesce(width_m, 1) > 0 and coalesce(height_m, 1) > 0 and coalesce(depth_m, 1) > 0),
  add constraint catalog_lead_time check (lead_time_days is null or lead_time_days between 0 and 365);

create index if not exists catalog_studio_kind_idx on catalog_products(studio_kind) where studio_kind is not null;
create index if not exists catalog_surface_idx on catalog_products(surface_material) where surface_material is not null;
create index if not exists catalog_supplier_idx on catalog_products(supplier_id);

create trigger suppliers_touch before update on suppliers for each row execute function public.touch_updated_at();
create trigger catalog_products_touch before update on catalog_products for each row execute function public.touch_updated_at();
