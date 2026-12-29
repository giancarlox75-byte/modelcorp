-- The check-up: what ModelCorp found, what to do about it, and whether it helped. Run after 0004_try.sql.

alter table public.accounts add column profile jsonb not null default '{}'; -- what the owner said about the business during setup

create table public.findings (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts on delete cascade,
  chat_id uuid references public.chats on delete set null,
  title text not null,
  happened text not null,
  evidence text not null,
  matters text not null,
  importance text not null check (importance in ('high', 'medium', 'low')),
  basis text not null check (basis in ('verified', 'estimate', 'missing')),
  action text not null,  -- the words on the button
  request text not null, -- what the button asks ModelCorp to do
  metric text,           -- a number from business_numbers() that should move
  baseline bigint,       -- what it was when this was found
  status text not null default 'open' check (status in ('open', 'working', 'done', 'dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.findings (account_id, status, created_at desc);

-- The numbers the check-up watches. Only the customer's own records here, so it costs no credits.
create function public.business_numbers(account uuid, today date) returns json
language sql stable set search_path = '' as $$
  with e as (select kind, amount_cents, day > today - 30 as recent from public.entries where account_id = account and day > today - 60 and day <= today),
  late as (select i.total_cents, i.due_on, i.currency = a.currency as ours from public.invoices i join public.accounts a on a.id = i.account_id
    where i.account_id = account and i.kind = 'invoice' and i.status = 'sent' and i.due_on < today)
  select json_build_object(
    'sales_30_days', (select coalesce(sum(amount_cents), 0) from e where kind = 'in' and recent),
    'sales_30_days_before', (select coalesce(sum(amount_cents), 0) from e where kind = 'in' and not recent),
    'costs_30_days', (select coalesce(sum(amount_cents), 0) from e where kind = 'out' and recent),
    'costs_30_days_before', (select coalesce(sum(amount_cents), 0) from e where kind = 'out' and not recent),
    'overdue_invoices', (select count(*) from late),
    'overdue_money', (select coalesce(sum(total_cents), 0) from late where ours),
    'oldest_overdue', (select min(due_on) from late),
    'quiet_quotes', (select count(*) from public.invoices where account_id = account and kind = 'quote' and status = 'sent' and issued_on <= today - 7),
    'waiting_leads', (select count(*) from public.contacts where account_id = account and stage = 'lead' and coalesce(next_contact_on, updated_at::date + 3) <= today),
    'quiet_customers', (select count(*) from public.contacts c where c.account_id = account and c.stage = 'customer'
      and (select max(i.issued_on) from public.invoices i where i.account_id = account and i.contact_id = c.id and i.status <> 'void') < today - 180),
    'late_tasks', (select count(*) from public.tasks where account_id = account and not done and due_on < today)
  )
$$;

alter table public.findings enable row level security;
revoke all on public.findings from anon, authenticated;
grant all on public.findings to service_role;
grant select on public.findings to authenticated;
create policy "own account" on public.findings for select to authenticated using (account_id in (select public.my_accounts()));
revoke all on function public.business_numbers(uuid, date) from public, anon, authenticated;
grant execute on function public.business_numbers(uuid, date) to service_role;
