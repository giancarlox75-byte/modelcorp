-- Run after 0003. Lets visitors try the chat on the home page before they have an account.

create table public.trials (
  id uuid primary key default gen_random_uuid(),
  -- A keyed hash of the network address, only used for limits.
  who text not null,
  used int not null default 0,
  cost_micros bigint not null default 0,
  messages jsonb not null default '[]',
  claimed_by uuid references public.accounts on delete set null,
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now()
);
create index on public.trials (last_at);
alter table public.trials enable row level security;
revoke all on public.trials from anon, authenticated;
grant all on public.trials to service_role;

-- Counts one message before it's answered, and sets aside what it may cost. Returns the trial, or why not.
create function public.try_message(trial uuid, visitor text, per_visitor int, per_address int, budget bigint, reserve bigint) returns json
language plpgsql set search_path = '' as $$
declare t public.trials;
begin
  perform pg_advisory_xact_lock(4004);
  delete from public.trials where last_at < now() - interval '7 days';
  select * into t from public.trials where id = trial;
  if t.used >= per_visitor or t.claimed_by is not null then return json_build_object('stop', 'visitor'); end if;
  if (select coalesce(sum(used), 0) from public.trials where who = visitor and last_at > now() - interval '1 day') >= per_address then return json_build_object('stop', 'address'); end if;
  if (select coalesce(sum(cost_micros), 0) from public.trials where last_at > now() - interval '1 day') + reserve > budget then return json_build_object('stop', 'budget'); end if;
  if t.id is null then insert into public.trials (who) values (visitor) returning * into t; end if;
  update public.trials set used = used + 1, cost_micros = cost_micros + reserve, last_at = now() where id = t.id returning * into t;
  return json_build_object('id', t.id, 'used', t.used, 'messages', t.messages);
end $$;

-- Saves the answer and its real cost. Without an answer, the message doesn't count.
create function public.finish_try(trial uuid, said jsonb, cost bigint, reserve bigint) returns void
language sql set search_path = '' as $$
  update public.trials set
    cost_micros = greatest(0, cost_micros - reserve + cost),
    used = used - (case when said is null then 1 else 0 end),
    messages = case when claimed_by is null then messages || coalesce(said, '[]') else messages end
  where id = trial
$$;

-- Moves a visitor's chat into the account they opened. Works once.
create function public.claim_trial(trial uuid, account uuid) returns uuid
language plpgsql set search_path = '' as $$
declare t public.trials; chat uuid; m jsonb;
begin
  select * into t from public.trials where id = trial and claimed_by is null and messages <> '[]' and last_at > now() - interval '7 days' for update;
  if t.id is null then return null; end if;
  insert into public.chats (account_id, title) values (account, left(regexp_replace(t.messages -> 0 ->> 'text', '\s+', ' ', 'g'), 60)) returning id into chat;
  for m in select value from jsonb_array_elements(t.messages) with ordinality order by ordinality loop
    insert into public.messages (account_id, chat_id, id, role, parts)
      values (account, chat, gen_random_uuid()::text, m ->> 'role', jsonb_build_array(jsonb_build_object('type', 'text', 'text', m ->> 'text')));
  end loop;
  update public.trials set claimed_by = account, messages = '[]' where id = t.id;
  return chat;
end $$;

do $$
declare f text;
begin
  foreach f in array array['try_message(uuid, text, int, int, bigint, bigint)', 'finish_try(uuid, jsonb, bigint, bigint)', 'claim_trial(uuid, uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
