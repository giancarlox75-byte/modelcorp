-- ════════════════════════════════════════════════════════════════════════
-- modelcorp — the partner contractor holds the contract
--
-- In the partner arrangement (delivery_model = 'partner_gc_prime', the
-- default) the homeowner's agreement is with the licensed contractor, and the
-- homeowner pays the contractor. Model Corp. designs, sells and coordinates
-- the job and is paid a fee by the contractor.
--
--   • Contractors carry license and insurance details that print on the
--     proposal.
--   • A proposal names its contractor, the contractor's price (from their
--     quote) and Model Corp.'s fee, and records that the contractor approved
--     it before it went out. The fee amount stays staff-only.
--   • Signing books Model Corp.'s fee as a receivable from the contractor
--     (not the homeowner's payments, which go to the contractor).
--   • Awarding a general contractor's quote under the partner arrangement is
--     not a Model Corp. cost; it sets the prime contractor and their price.
--   • Profitability: under the partner arrangement Model Corp.'s revenue is
--     the fee, so margin is fee minus Model Corp.'s own costs.
-- ════════════════════════════════════════════════════════════════════════

alter table contractors
  add column license_number text,
  add column license_state text,
  add column insurance_carrier text,
  add column insurance_expires_on date,
  add column address text;

insert into platform_settings (key, value) values ('default_fee_pct', '15') on conflict (key) do nothing;

alter table project_financials
  add column fee_pct numeric(5, 2) check (fee_pct is null or (fee_pct >= 0 and fee_pct < 100)),
  add column fee_cents bigint check (fee_cents is null or fee_cents >= 0),
  add column contractor_price_cents bigint check (contractor_price_cents is null or contractor_price_cents >= 0);

alter table proposals
  add column contractor_id uuid references contractors(id) on delete set null,
  add column quote_id uuid references quotes(id) on delete set null,
  add column fee_pct numeric(5, 2) check (fee_pct is null or (fee_pct >= 0 and fee_pct < 100)),
  add column fee_cents bigint check (fee_cents is null or fee_cents >= 0),
  add column contractor_price_cents bigint check (contractor_price_cents is null or contractor_price_cents >= 0),
  add column contractor_approved_at timestamptz,
  add column contractor_approved_by uuid references profiles(id),
  add column delivery_model delivery_model;

-- Fee receipts from the contractor are money in.
alter table project_ledger drop constraint if exists project_ledger_kind_check;
do $$
declare c record;
begin
  for c in select conname from pg_constraint where conrelid = 'project_ledger'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%direction%kind%' loop
    execute format('alter table project_ledger drop constraint %I', c.conname);
  end loop;
end $$;
alter table project_ledger add constraint project_ledger_kind_check
  check (kind in ('deposit', 'progress', 'final', 'change_order', 'fee', 'refund', 'payout', 'expense'));
alter table project_ledger add constraint project_ledger_direction_kind_check
  check ((direction = 'in' and kind in ('deposit', 'progress', 'final', 'change_order', 'fee'))
      or (direction = 'out' and kind in ('payout', 'expense', 'refund')));

-- The contractor party, as printed on the proposal (no fee, no cost).
create or replace function public.proposal_contractor_json(cid uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when c.id is null then null else jsonb_build_object(
    'name', c.business_name, 'license_number', c.license_number, 'license_state', c.license_state,
    'phone', c.phone, 'email', c.email, 'address', c.address, 'insurance_carrier', c.insurance_carrier) end
  from (select 1) x left join contractors c on c.id = cid
$$;
revoke all on function public.proposal_contractor_json(uuid) from public;

create or replace view proposal_customer_view as
select id, project_id, revision, status, title, total_cents, valid_until, content, sent_at, viewed_at, signed_at, signer_name, declined_at, public_token, created_at,
       delivery_model, public.proposal_contractor_json(contractor_id) as contractor
from proposals
where status <> 'draft' and public.can_access_project(project_id) and coalesce(public.current_role()::text, '') <> 'contractor';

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
    'delivery_model', r.delivery_model, 'contractor', public.proposal_contractor_json(r.contractor_id),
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
  v_partner boolean;
  v_cname text;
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

  v_partner := coalesce(r.delivery_model, 'modelcorp_prime') = 'partner_gc_prime' and r.contractor_id is not null;

  update project_financials set
    contract_price_cents = r.total_cents, contract_signed_on = current_date, proposal_id = r.id, updated_at = now(),
    delivery_model = coalesce(r.delivery_model, delivery_model),
    prime_contractor_id = case when v_partner then r.contractor_id else prime_contractor_id end,
    fee_pct = case when v_partner then r.fee_pct else fee_pct end,
    fee_cents = case when v_partner then r.fee_cents else fee_cents end,
    contractor_price_cents = case when v_partner then r.contractor_price_cents else contractor_price_cents end
  where project_id = r.project_id;

  update projects set status = 'contracted' where id = r.project_id and status in ('draft', 'designing', 'design_approved', 'estimate_requested', 'quoted');
  if r.quote_id is not null then
    update quotes set status = 'accepted', decided_at = coalesce(decided_at, now()) where id = r.quote_id and status = 'submitted';
  end if;
  if r.contractor_id is not null then
    update project_assignments set status = 'active' where project_id = r.project_id and contractor_id = r.contractor_id and status in ('invited', 'accepted');
  end if;

  select lead_id into v_lead from projects where id = r.project_id;
  if v_lead is not null then update leads set status = 'won' where id = v_lead; end if;

  if v_partner then
    -- The homeowner pays the contractor. Model Corp.'s receivable is its fee.
    if coalesce(r.fee_cents, 0) > 0 then
      select business_name into v_cname from contractors where id = r.contractor_id;
      insert into project_ledger (project_id, direction, kind, amount_cents, status, contractor_id, notes)
      values (r.project_id, 'in', 'fee', r.fee_cents, 'scheduled', r.contractor_id,
              left('Model Corp. fee from ' || coalesce(v_cname, 'contractor') || ' · proposal rev. ' || r.revision, 300));
    end if;
  else
    -- Model Corp. holds the contract: the payment schedule is money in.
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
  end if;

  return jsonb_build_object('ok', true, 'signed_at', now());
end;
$$;

/** Award a quote (see 0010). Under the partner arrangement a general contractor's price is theirs, not a Model Corp. cost. */
create or replace function public.award_quote(p_quote uuid, p_decline_others boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  q quotes%rowtype;
  c contractors%rowtype;
  dm delivery_model;
begin
  if not public.is_staff() then raise exception 'Staff only.' using errcode = '42501'; end if;
  select * into q from quotes where id = p_quote for update;
  if not found then raise exception 'Quote not found.' using errcode = '22023'; end if;
  if q.status <> 'submitted' then raise exception 'Only a submitted quote can be awarded.' using errcode = '22023'; end if;
  select * into c from contractors where id = q.contractor_id;
  select delivery_model into dm from project_financials where project_id = q.project_id;

  update quotes set status = 'accepted', decided_at = now(), decided_by = auth.uid() where id = q.id;
  update project_assignments set status = 'active' where project_id = q.project_id and contractor_id = q.contractor_id;
  if p_decline_others then
    update quotes set status = 'declined', decided_at = now(), decided_by = auth.uid()
     where project_id = q.project_id and id <> q.id and status = 'submitted';
  end if;

  if c.is_general_contractor and coalesce(dm, 'partner_gc_prime') = 'partner_gc_prime' then
    update project_financials set prime_contractor_id = c.id, contractor_price_cents = q.total_cents, updated_at = now() where project_id = q.project_id;
  else
    insert into project_costs (project_id, category, description, contractor_id, quote_id, budget_cents, committed_cents, status, created_by)
    values (q.project_id, case when c.is_general_contractor then 'general_contractor' else 'subcontractor_labor' end::cost_category,
            left(c.business_name || ' · quote rev. ' || q.revision, 300), q.contractor_id, q.id, q.total_cents, q.total_cents, 'committed', auth.uid());
    if c.is_general_contractor then
      update project_financials set prime_contractor_id = c.id, updated_at = now() where project_id = q.project_id and prime_contractor_id is null;
    end if;
  end if;
end $$;

-- Profitability: revenue is the contract price when Model Corp. holds the
-- contract, and the fee when the partner contractor does.
drop view if exists project_profitability;
create view project_profitability with (security_invoker = true) as
select
  p.id as project_id,
  p.name,
  p.status,
  p.room_type,
  f.delivery_model,
  f.prime_contractor_id,
  f.contract_price_cents,
  f.contract_signed_on,
  f.fee_pct,
  f.fee_cents,
  f.contractor_price_cents,
  case when f.delivery_model = 'partner_gc_prime' then f.fee_cents else f.contract_price_cents end as revenue_cents,
  coalesce(c.projected_cost_cents, 0) as projected_cost_cents,
  coalesce(c.committed_cost_cents, 0) as committed_cost_cents,
  coalesce(c.cost_lines, 0) as cost_lines,
  coalesce(l.received_cents, 0) as received_cents,
  coalesce(l.refunded_cents, 0) as refunded_cents,
  coalesce(l.paid_out_cents, 0) as paid_out_cents,
  coalesce(l.scheduled_in_cents, 0) as scheduled_in_cents,
  coalesce(l.scheduled_out_cents, 0) as scheduled_out_cents,
  case when r.revenue is null then null else r.revenue - coalesce(c.projected_cost_cents, 0) end as gross_profit_cents,
  case when r.revenue is null or r.revenue = 0 then null
       else round((r.revenue - coalesce(c.projected_cost_cents, 0))::numeric / r.revenue, 4) end as gross_margin,
  -- What is still owed to Model Corp.: by the homeowner (Model Corp. prime) or by the contractor (fee, partner prime).
  case when r.revenue is null then null
       else r.revenue - coalesce(l.received_cents, 0) + coalesce(l.refunded_cents, 0) end as customer_balance_cents,
  greatest(coalesce(c.committed_cost_cents, 0) - coalesce(l.paid_out_cents, 0), 0) as owed_to_vendors_cents
from projects p
join project_financials f on f.project_id = p.id
cross join lateral (select case when f.delivery_model = 'partner_gc_prime' then f.fee_cents else f.contract_price_cents end as revenue) r
left join (
  select project_id,
         sum(coalesce(committed_cents, budget_cents)) filter (where status <> 'void') as projected_cost_cents,
         sum(committed_cents) filter (where status in ('committed', 'invoiced', 'paid')) as committed_cost_cents,
         count(*) filter (where status <> 'void') as cost_lines
  from project_costs group by project_id
) c on c.project_id = p.id
left join (
  select project_id,
         sum(amount_cents) filter (where direction = 'in' and status = 'completed') as received_cents,
         sum(amount_cents) filter (where direction = 'out' and kind = 'refund' and status = 'completed') as refunded_cents,
         sum(amount_cents) filter (where direction = 'out' and kind <> 'refund' and status = 'completed') as paid_out_cents,
         sum(amount_cents) filter (where direction = 'in' and status = 'scheduled') as scheduled_in_cents,
         sum(amount_cents) filter (where direction = 'out' and status = 'scheduled') as scheduled_out_cents
  from project_ledger group by project_id
) l on l.project_id = p.id;
grant select on project_profitability to authenticated;

/** For staff building a proposal: the project's arrangement, prime contractor and default fee. */
create or replace function public.project_contract_setup(pid uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when not public.is_staff() then null else jsonb_build_object(
    'delivery_model', coalesce(f.delivery_model::text, 'partner_gc_prime'),
    'prime_contractor_id', f.prime_contractor_id,
    'default_fee_pct', coalesce((select (value #>> '{}')::numeric from platform_settings where key = 'default_fee_pct'), 15)
  ) end
  from (select 1) x left join project_financials f on f.project_id = pid
$$;
revoke all on function public.project_contract_setup(uuid) from public;
grant execute on function public.project_contract_setup(uuid) to authenticated, service_role;

/** The bid packet (0010) plus, for the contractor holding the signed agreement, its link. */
create or replace function public.contract_link_for_contractor(p_assignment uuid)
returns text language sql stable security definer set search_path = public as $$
  select pr.public_token
  from project_assignments a
  join proposals pr on pr.project_id = a.project_id and pr.contractor_id = a.contractor_id and pr.status = 'approved'
  where a.id = p_assignment and (a.contractor_id = public.my_contractor_id() or public.is_staff())
  order by pr.revision desc limit 1
$$;
revoke all on function public.contract_link_for_contractor(uuid) from public;
grant execute on function public.contract_link_for_contractor(uuid) to authenticated, service_role;
