-- ════════════════════════════════════════════════════════════════════════
-- modelcorp — catalog links for every room type
--
-- The 3D studio now designs kitchens, living rooms, bedrooms and basements.
-- Catalog products can link to the new cabinet, appliance, built-in and
-- lighting kinds. Furniture stays unlinked: it's staging and never priced.
-- ════════════════════════════════════════════════════════════════════════

alter table catalog_products drop constraint catalog_studio_kind_check;
alter table catalog_products add constraint catalog_studio_kind_check check (studio_kind is null or studio_kind in (
  'vanity_floating', 'vanity_single', 'vanity_double', 'tub_freestanding', 'tub_builtin', 'shower_walkin',
  'toilet', 'mirror', 'pendant', 'towel_rack', 'shelf',
  'cabinet_base', 'cabinet_sink', 'cabinet_wall', 'cabinet_tall', 'island',
  'range', 'cooktop_wall_oven', 'fridge', 'dishwasher', 'range_hood',
  'builtin_shelves', 'media_wall', 'fireplace', 'closet_system', 'wet_bar', 'recessed_light'
));
