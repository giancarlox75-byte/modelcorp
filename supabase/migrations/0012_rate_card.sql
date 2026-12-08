-- ════════════════════════════════════════════════════════════════════════
-- modelcorp — owner rate card
--
-- The estimator's planning rates (labor per sq ft, allowances) can be set by
-- the owner from local pricing: their partner contractor's quotes and
-- supplier prices. Stored as overrides on platform_settings('rate_card'):
--   { "rates": { "base.tileLaborSqft": 15, ... }, "reviewed_on": "2026-12-08", "note": "…" }
-- Everyone signed in can read it (the studio estimates with it); only the
-- owner or an admin can change it (the existing platform_settings policy).
-- ════════════════════════════════════════════════════════════════════════

insert into platform_settings (key, value) values ('rate_card', '{"rates": {}}') on conflict (key) do nothing;

create or replace function public.get_rate_card()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select value from platform_settings where key = 'rate_card'), '{"rates": {}}'::jsonb)
$$;
revoke all on function public.get_rate_card() from public;
grant execute on function public.get_rate_card() to authenticated, service_role;
