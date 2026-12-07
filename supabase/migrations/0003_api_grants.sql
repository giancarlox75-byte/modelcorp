-- ════════════════════════════════════════════════════════════════════════
-- modelcorp — Data API grants
--
-- Supabase projects created with "Grant API access to new tables
-- automatically" turned off don't give the API roles access to new tables.
-- Grant it explicitly so the app works either way. Row-level security (on
-- every table, see 0001/0002) still decides which rows each user can touch.
-- Safe to run more than once.
-- ════════════════════════════════════════════════════════════════════════

grant usage on schema public to anon, authenticated, service_role;

-- Signed-in users: table access is filtered by RLS policies.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- Signed-out visitors: only what RLS policies allow without a login
-- (service areas, active catalog products, active plans). No writes.
grant select on all tables in schema public to anon;
grant execute on all functions in schema public to anon;

-- Server-side admin client (bypasses RLS; key never reaches the browser).
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Tables added by future migrations get the same grants.
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public grant execute on functions to authenticated, anon;
alter default privileges in schema public grant select on tables to anon;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
