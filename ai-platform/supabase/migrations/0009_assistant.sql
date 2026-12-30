-- The website assistant: answers a business's visitors, saves leads and books times. Run after 0008_products.sql.
create table public.assistants (
  account_id uuid primary key references public.accounts on delete cascade,
  key uuid not null unique default gen_random_uuid(), -- public: it's in the address and in the code on their website
  is_on boolean not null default false,
  blocked boolean not null default false, -- taken down by ModelCorp
  name text not null default '',
  greeting text not null default '',
  about text not null default '' check (length(about) <= 12000),    -- what it may tell people
  ask_for text not null default '' check (length(ask_for) <= 1000), -- what to find out about a lead
  websites text[] not null default '{}',                            -- the only sites that may show it
  on_sites boolean not null default true,                           -- a link on their ModelCorp websites
  color text not null default '#1f6feb' check (color ~ '^#[0-9a-f]{6}$'),
  monthly_credits int not null default 300 check (monthly_credits between 10 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.assist_chats (
  id uuid primary key default gen_random_uuid(), -- known only to the visitor's browser
  account_id uuid not null references public.accounts on delete cascade,
  who text not null, -- a keyed hash of the network address, only used for limits
  test boolean not null default false,
  used int not null default 0,
  cost_micros bigint not null default 0,
  messages jsonb not null default '[]',
  outcome text not null default 'talk' check (outcome in ('talk', 'lead', 'booked')),
  wants text not null default '',
  timing text not null default '' check (timing in ('', 'now', 'soon', 'looking')),
  needs_person boolean not null default false,
  gaps text[] not null default '{}', -- questions it had no answer to
  contact_id uuid references public.contacts on delete set null,
  task_id uuid references public.tasks on delete set null,
  removed boolean not null default false,
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now()
);
create index on public.assist_chats (account_id, last_at desc);
create index on public.assist_chats (last_at);
create index on public.assist_chats (contact_id);
create index on public.assist_chats (task_id);

-- Counts one message before it's answered and sets aside what it may cost. Returns the chat, or why not.
create function public.assist_message(assistant uuid, chat uuid, visitor text, testing boolean, since timestamptz, per_chat int, per_address int, reserve bigint) returns json
language plpgsql set search_path = '' as $$
declare a public.assistants; c public.assist_chats;
begin
  select * into a from public.assistants where key = assistant for update;
  if a.key is null then return json_build_object('stop', 'off'); end if;
  select * into c from public.assist_chats where id = chat and account_id = a.account_id and test = testing and not removed and last_at > now() - interval '1 day';
  if c.used >= per_chat then return json_build_object('stop', 'chat'); end if;
  if (select coalesce(sum(used), 0) from public.assist_chats where account_id = a.account_id and who = visitor and last_at > now() - interval '1 day') >= per_address then return json_build_object('stop', 'address'); end if;
  if (select coalesce(sum(cost_micros), 0) from public.assist_chats where account_id = a.account_id and created_at >= since) + reserve > a.monthly_credits::bigint * 10000 then return json_build_object('stop', 'budget'); end if;
  if c.id is null then insert into public.assist_chats (account_id, who, test) values (a.account_id, visitor, testing) returning * into c; end if;
  update public.assist_chats set used = used + 1, cost_micros = cost_micros + reserve, last_at = now() where id = c.id returning * into c;
  return row_to_json(c);
end $$;

-- Saves the answer and its real cost. Without an answer, the message doesn't count.
create function public.finish_assist(chat uuid, said jsonb, cost bigint, reserve bigint) returns void
language sql set search_path = '' as $$
  update public.assist_chats set
    cost_micros = greatest(0, cost_micros - reserve + cost),
    used = used - (case when said is null then 1 else 0 end),
    messages = case when removed then messages else messages || coalesce(said, '[]') end
  where id = chat
$$;

create function public.assist_gap(chat uuid, question text) returns void
language sql set search_path = '' as $$
  update public.assist_chats set gaps = array_append(gaps, left(question, 300)) where id = chat and cardinality(gaps) < 10 and not left(question, 300) = any(gaps)
$$;

alter table public.assistants enable row level security;
alter table public.assist_chats enable row level security;
revoke all on public.assistants, public.assist_chats from anon, authenticated;
grant all on public.assistants, public.assist_chats to service_role;
grant select on public.assistants, public.assist_chats to authenticated;
create policy "own account" on public.assistants for select to authenticated using (account_id in (select public.my_accounts()));
create policy "own account" on public.assist_chats for select to authenticated using (account_id in (select public.my_accounts()));

do $$
declare f text;
begin
  foreach f in array array['assist_message(uuid, uuid, text, boolean, timestamptz, int, int, bigint)', 'finish_assist(uuid, jsonb, bigint, bigint)', 'assist_gap(uuid, text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
