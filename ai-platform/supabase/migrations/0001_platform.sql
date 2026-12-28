-- ModelCorp platform schema. Run on a NEW Supabase project (not the remodeling app's).
--
-- Security model: signed-in people can only READ rows of accounts they belong to.
-- Every write goes through the server, which holds the service key. So nobody can
-- change their plan, credits or connections with the public key in the browser.

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'My workspace',
  use_case text check (use_case in ('individual', 'entrepreneur', 'business', 'team')),
  goals text not null default '',
  onboarded_at timestamptz,
  paused boolean not null default false,
  plan text not null default 'starter' check (plan in ('starter', 'pro', 'business')),
  billing_status text not null default 'none',
  billing_period text check (billing_period in ('monthly', 'annual')),
  period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  created_at timestamptz not null default now()
);

create table public.members (
  account_id uuid not null references public.accounts on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  email text not null,
  role text not null default 'owner' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (account_id, user_id)
);
create index on public.members (user_id);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  name text not null,
  goal text not null default '',
  created_at timestamptz not null default now()
);
create index on public.projects (account_id, created_at desc);

create table public.chats (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  project_id uuid references public.projects on delete set null,
  title text not null default 'New chat',
  busy_until timestamptz, -- a reply is being written until then
  run_id uuid,
  stop boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.chats (account_id, updated_at desc);

-- parts is json, not jsonb: keeping key order lets AI providers reuse their prompt cache.
create table public.messages (
  chat_id uuid not null references public.chats on delete cascade,
  id text not null,
  account_id uuid not null references public.accounts on delete cascade,
  seq bigint generated always as identity,
  role text not null check (role in ('user', 'assistant', 'system')),
  parts json not null,
  created_at timestamptz not null default now(),
  primary key (chat_id, id)
);
create index on public.messages (chat_id, seq);

create table public.memories (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  project_id uuid references public.projects on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);
create index on public.memories (account_id, created_at);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  project_id uuid references public.projects on delete set null,
  chat_id uuid references public.chats on delete set null,
  title text not null,
  kind text not null check (kind in ('document', 'website', 'table')),
  content text not null,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.documents (account_id, updated_at desc);

create table public.connections (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  kind text not null check (kind in ('google', 'mcp')),
  name text not null,
  url text,
  status text not null default 'pending' check (status in ('pending', 'connected', 'error')),
  -- read: may never change anything. ask: every change waits for approval.
  permission text not null default 'ask' check (permission in ('read', 'ask')),
  secret text, -- encrypted by the server (AES-GCM); not readable by customers
  last_error text,
  created_at timestamptz not null default now()
);
create index on public.connections (account_id);

create table public.routines (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  chat_id uuid not null references public.chats on delete cascade,
  title text not null,
  request text not null,
  every text not null check (every in ('day', 'week', 'month')),
  enabled boolean not null default true,
  next_run_at timestamptz not null,
  last_run_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.routines (next_run_at) where enabled;

create table public.activity (
  id bigint generated always as identity primary key,
  account_id uuid not null references public.accounts on delete cascade,
  chat_id uuid references public.chats on delete set null,
  action text not null,
  detail text not null default '',
  outcome text not null check (outcome in ('done', 'approved', 'declined', 'blocked', 'failed')),
  created_at timestamptz not null default now()
);
create index on public.activity (account_id, id desc);

create table public.usage (
  id bigint generated always as identity primary key,
  account_id uuid not null references public.accounts on delete cascade,
  chat_id uuid references public.chats on delete set null,
  model text not null,
  purpose text not null,
  input_tokens int not null default 0,
  cached_tokens int not null default 0,
  output_tokens int not null default 0,
  cost_micros bigint not null, -- millionths of a US dollar
  created_at timestamptz not null default now()
);
create index on public.usage (account_id, created_at);

create table public.feedback (
  id bigint generated always as identity primary key,
  account_id uuid not null references public.accounts on delete cascade,
  message text not null,
  page text not null default '',
  created_at timestamptz not null default now()
);

create table public.errors (
  id bigint generated always as identity primary key,
  account_id uuid references public.accounts on delete cascade,
  source text not null,
  message text not null,
  created_at timestamptz not null default now()
);

-- People an owner has asked to join. Used once, when that email address first signs up.
create table public.invites (
  account_id uuid not null references public.accounts on delete cascade,
  email text not null check (email = lower(email)),
  created_at timestamptz not null default now(),
  primary key (account_id, email)
);

-- ── Every new person gets their own account ─────────────────────────────
create function public.create_account_for_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  delete from public.invites i where i.email = lower(new.email)
    and i.account_id = (select account_id from public.invites where email = lower(new.email) order by created_at limit 1)
    returning i.account_id into new_id;
  if new_id is not null then
    insert into public.members (account_id, user_id, email, role) values (new_id, new.id, new.email, 'member');
  else
    insert into public.accounts default values returning id into new_id;
    insert into public.members (account_id, user_id, email) values (new_id, new.id, coalesce(new.email, ''));
  end if;
  return new;
end $$;
revoke all on function public.create_account_for_user() from public, anon, authenticated;

create trigger on_user_created after insert on auth.users
  for each row execute function public.create_account_for_user();

-- ── Access ──────────────────────────────────────────────────────────────
create function public.my_accounts() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select account_id from public.members where user_id = (select auth.uid())
$$;
revoke all on function public.my_accounts() from public, anon;
grant execute on function public.my_accounts() to authenticated;

do $$
declare t text;
begin
  foreach t in array array['accounts','members','projects','chats','messages','memories','documents','connections','routines','activity','usage','feedback','errors','invites'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  foreach t in array array['members','invites','projects','chats','messages','memories','documents','routines','activity','usage'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "own account" on public.%I for select to authenticated using (account_id in (select public.my_accounts()))', t);
  end loop;
end $$;

grant select on public.accounts to authenticated;
create policy "own account" on public.accounts for select to authenticated using (id in (select public.my_accounts()));

-- Everything about a connection except its secret.
grant select (id, account_id, kind, name, url, status, permission, last_error, created_at) on public.connections to authenticated;
create policy "own account" on public.connections for select to authenticated using (account_id in (select public.my_accounts()));

-- ── Server-only functions ───────────────────────────────────────────────
create function public.spent_micros(account uuid, since timestamptz) returns bigint
language sql stable set search_path = '' as $$
  select coalesce(sum(cost_micros), 0)::bigint from public.usage where account_id = account and created_at >= since
$$;

-- One reply at a time per chat and three per account. Returns the run's id, or null if busy.
-- The claim runs out by itself if a server dies.
create function public.claim_chat(chat uuid, account uuid) returns uuid
language plpgsql set search_path = '' as $$
declare run uuid;
begin
  perform 1 from public.accounts where id = account for update;
  if (select count(*) from public.chats where account_id = account and busy_until > now()) >= 3 then return null; end if;
  update public.chats set busy_until = now() + interval '1 minute', run_id = gen_random_uuid(), stop = false, updated_at = now()
    where id = chat and account_id = account and (busy_until is null or busy_until < now())
    returning run_id into run;
  return run;
end $$;

-- Called every few seconds during a reply. False means stop: the customer asked to, paused everything, or lost the claim.
create function public.keep_chat(chat uuid, run uuid) returns boolean
language sql set search_path = '' as $$
  with c as (
    update public.chats set busy_until = now() + interval '1 minute' where id = chat and run_id = run returning stop, account_id
  ) select coalesce((select not c.stop and not a.paused from c join public.accounts a on a.id = c.account_id), false)
$$;

-- Hands out due routines, moving each to its next time first so that none runs twice.
create function public.claim_routines(max_rows int) returns setof public.routines
language sql set search_path = '' as $$
  update public.routines r set
    last_run_at = now(),
    next_run_at = greatest(r.next_run_at, now() - ('1 ' || r.every)::interval) + ('1 ' || r.every)::interval
  where r.id in (
    select id from public.routines where enabled and next_run_at <= now()
    order by next_run_at limit max_rows for update skip locked
  ) returning r.*
$$;

create function public.admin_summary() returns json
language sql stable set search_path = '' as $$
  select json_build_object(
    'accounts', (select count(*) from public.accounts),
    'onboarded', (select count(*) from public.accounts where onboarded_at is not null),
    'new_7d', (select count(*) from public.accounts where created_at > now() - interval '7 days'),
    'active_7d', (select count(distinct account_id) from public.usage where created_at > now() - interval '7 days'),
    'plans', (select coalesce(json_agg(p), '[]') from (select plan, billing_period, count(*) from public.accounts group by 1, 2 order by 1, 2) p),
    'cancelling', (select count(*) from public.accounts where cancel_at_period_end),
    'past_due', (select count(*) from public.accounts where billing_status in ('past_due', 'unpaid')),
    'cost_30d', (select coalesce(sum(cost_micros), 0) from public.usage where created_at > now() - interval '30 days'),
    'models', (select coalesce(json_agg(m), '[]') from (select model, count(*) as calls, sum(cost_micros) as cost from public.usage where created_at > now() - interval '30 days' group by 1 order by 3 desc) m),
    'days', (select json_agg(d order by d.day) from (
      select day::date as day,
        (select count(*) from public.messages where role = 'user' and created_at::date = day::date) as requests,
        (select coalesce(sum(cost_micros), 0) from public.usage where created_at::date = day::date) as cost
      from generate_series(current_date - 13, current_date, interval '1 day') day) d),
    'outcomes', (select coalesce(json_agg(o), '[]') from (select outcome, count(*) from public.activity where created_at > now() - interval '30 days' group by 1 order by 2 desc) o),
    'connections', (select coalesce(json_agg(c), '[]') from (select name, status, count(*) from public.connections group by 1, 2 order by 3 desc limit 20) c),
    'errors', (select coalesce(json_agg(e), '[]') from (select id, source, message, created_at from public.errors order by id desc limit 20) e),
    'feedback', (select coalesce(json_agg(f), '[]') from (select id, message, page, created_at from public.feedback order by id desc limit 20) f)
  )
$$;

revoke all on function public.spent_micros(uuid, timestamptz), public.claim_chat(uuid, uuid), public.keep_chat(uuid, uuid), public.claim_routines(int), public.admin_summary() from public, anon, authenticated;
grant execute on function public.spent_micros(uuid, timestamptz), public.claim_chat(uuid, uuid), public.keep_chat(uuid, uuid), public.claim_routines(int), public.admin_summary() to service_role;
