-- More apps to connect: ones with their own sign-in, such as Shopify and QuickBooks. Run after 0005_checkup.sql.
alter table public.connections drop constraint connections_kind_check;
alter table public.connections add constraint connections_kind_check check (kind in ('google', 'mcp', 'oauth'));
alter table public.connections add column app text; -- the connector's id, for kind oauth
grant select (app) on public.connections to authenticated;
