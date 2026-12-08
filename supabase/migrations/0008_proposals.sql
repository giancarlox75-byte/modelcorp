-- ════════════════════════════════════════════════════════════════════════
-- modelcorp — proposals and e-signature
--
-- Staff write a proposal from a saved estimate (with markup) and send it.
-- The customer opens it from a private link (no account needed), and either
-- signs or declines. Signing records the signer's name, signature, time, IP
-- and browser, sets the contract price on the project's financials, books the
-- payment schedule into the ledger as scheduled receipts, and marks the lead
-- won. The link only ever exposes that one proposal, and never drafts.
-- ════════════════════════════════════════════════════════════════════════

alter table proposals
  add column public_token text unique,
  add column title text,
  add column total_cents bigint check (total_cents is null or total_cents >= 0),
  add column cost_basis_cents bigint check (cost_basis_cents is null or cost_basis_cents >= 0),
  add column markup_pct numeric(6, 2),
  add column valid_until date,
  add column viewed_at timestamptz,
  add column declined_at timestamptz,
  add column decline_reason text,
  add column signature text,
  add column signer_email text,
  add column signer_ip text,
  add column signer_user_agent text,
  add column sent_by uuid references profiles(id),
  add column updated_at timestamptz not null default now();

create index if not exists proposals_project_idx on proposals(project_id, revision desc);
create trigger proposals_touch before update on proposals for each row execute function public.touch_updated_at();

-- Customers with an account see their sent proposals, but never the cost
-- basis or markup. They read through this view (owner rights, filtered to
-- projects they can access); the table itself becomes staff-only.
drop policy if exists "proposals customer read" on proposals;
create or replace view proposal_customer_view as
select id, project_id, revision, status, title, total_cents, valid_until, content, sent_at, viewed_at, signed_at, signer_name, declined_at, public_token, created_at
from proposals
where status <> 'draft' and public.can_access_project(project_id) and coalesce(public.current_role()::text, '') <> 'contractor';

/** A sent proposal by its private link, for the customer page. Marks it viewed. */
create or replace function public.proposal_by_token(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r proposals%rowtype;
  pr record;
begin
  if p_token is null or length(p_token) < 32 then return null; end if;
  select * into r from proposals where public_token = p_token and status <> 'draft';
  if not found then return null; end if;
  if r.status = 'sent' then
    update proposals set status = 'viewed', viewed_at = now() where id = r.id;
    r.status := 'viewed';
  end if;
  select p.name, p.room_type, p.property_address into pr from projects p where p.id = r.project_id;
  return jsonb_build_object(
    'id', r.id, 'revision', r.revision, 'status', r.status, 'title', r.title, 'total_cents', r.total_cents,
    'valid_until', r.valid_until, 'content', r.content, 'sent_at', r.sent_at, 'signed_at', r.signed_at,
    'signer_name', r.signer_name, 'signature', r.signature, 'declined_at', r.declined_at,
    'superseded', exists (select 1 from proposals x where x.project_id = r.project_id and x.revision > r.revision and x.status <> 'draft'),
    'project', jsonb_build_object('name', pr.name, 'room_type', pr.room_type, 'address', pr.property_address)
  );
end;
$$;

/** Sign a proposal from its private link. */
create or replace function public.sign_proposal(p_token text, p_name text, p_email text, p_signature text, p_agree boolean, p_ip text, p_user_agent text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r proposals%rowtype;
  v_name text := left(btrim(coalesce(p_name, '')), 160);
  v_lead uuid;
  m jsonb;
  i int := 0;
  v_amount bigint;
  v_sum bigint := 0;
  v_count int;
begin
  select * into r from proposals where public_token = p_token for update;
  if not found or r.status = 'draft' then raise exception 'This proposal link isn''t valid.' using errcode = '22023'; end if;
  if r.status = 'approved' then raise exception 'This proposal has already been signed.' using errcode = '22023'; end if;
  if r.status in ('declined', 'revised') then raise exception 'This proposal is no longer open. Please contact us for the current version.' using errcode = '22023'; end if;
  if exists (select 1 from proposals x where x.project_id = r.project_id and x.revision > r.revision and x.status <> 'draft') then
    raise exception 'A newer version of this proposal has been sent. Please use the latest link.' using errcode = '22023';
  end if;
  if r.valid_until is not null and r.valid_until < current_date then raise exception 'This proposal has expired. Please contact us for an updated one.' using errcode = '22023'; end if;
  if length(v_name) < 2 then raise exception 'Please type your full name.' using errcode = '22023'; end if;
  if coalesce(p_agree, false) is not true then raise exception 'Please confirm you agree to the proposal and its terms.' using errcode = '22023'; end if;
  if p_signature is null or length(p_signature) < 10 or length(p_signature) > 60000 then raise exception 'Please sign in the box.' using errcode = '22023'; end if;

  update proposals set
    status = 'approved', signed_at = now(), signer_name = v_name,
    signer_email = nullif(left(btrim(coalesce(p_email, '')), 200), ''),
    signature = p_signature, signer_ip = left(p_ip, 100), signer_user_agent = left(p_user_agent, 400)
  where id = r.id;

  update project_financials set
    contract_price_cents = r.total_cents, contract_signed_on = current_date, proposal_id = r.id, updated_at = now()
  where project_id = r.project_id;

  update projects set status = 'contracted' where id = r.project_id and status in ('draft', 'designing', 'design_approved', 'estimate_requested', 'quoted');

  select lead_id into v_lead from projects where id = r.project_id;
  if v_lead is not null then update leads set status = 'won' where id = v_lead; end if;

  -- Payment schedule → scheduled receipts. The last milestone absorbs rounding.
  v_count := coalesce(jsonb_array_length(r.content->'payments'), 0);
  if r.total_cents is not null and v_count > 0 then
    for m in select * from jsonb_array_elements(r.content->'payments') loop
      i := i + 1;
      if i = v_count then v_amount := r.total_cents - v_sum;
      else v_amount := round(r.total_cents * coalesce((m->>'pct')::numeric, 0) / 100); end if;
      v_sum := v_sum + v_amount;
      if v_amount > 0 then
        insert into project_ledger (project_id, direction, kind, amount_cents, status, notes)
        values (r.project_id, 'in', case when i = 1 then 'deposit' when i = v_count then 'final' else 'progress' end, v_amount, 'scheduled',
                left(coalesce(m->>'label', 'Payment') || ' · proposal rev. ' || r.revision, 300));
      end if;
    end loop;
  end if;

  return jsonb_build_object('ok', true, 'signed_at', now());
end;
$$;

create or replace function public.decline_proposal(p_token text, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r proposals%rowtype;
begin
  select * into r from proposals where public_token = p_token for update;
  if not found or r.status = 'draft' then raise exception 'This proposal link isn''t valid.' using errcode = '22023'; end if;
  if r.status in ('approved', 'declined', 'revised') then raise exception 'This proposal is no longer open.' using errcode = '22023'; end if;
  update proposals set status = 'declined', declined_at = now(), decline_reason = nullif(left(btrim(coalesce(p_reason, '')), 2000), '') where id = r.id;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.proposal_by_token(text) from public;
revoke all on function public.sign_proposal(text, text, text, text, boolean, text, text) from public;
revoke all on function public.decline_proposal(text, text) from public;
grant execute on function public.proposal_by_token(text) to anon, authenticated, service_role;
grant execute on function public.sign_proposal(text, text, text, text, boolean, text, text) to anon, authenticated, service_role;
grant execute on function public.decline_proposal(text, text) to anon, authenticated, service_role;

revoke all on proposal_customer_view from anon, public;
grant select on proposal_customer_view to authenticated;
