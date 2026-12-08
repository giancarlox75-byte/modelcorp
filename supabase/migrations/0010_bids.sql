-- ════════════════════════════════════════════════════════════════════════
-- modelcorp — contractor bid requests and quotes
--
-- Staff invite contractors to bid on a project with a written scope and a
-- due date. A contractor with a login opens a bid packet (measurements, the
-- latest 3D design, the scope) without customer prices or contact details,
-- accepts or declines the invitation, and submits an itemized quote. Staff
-- can also record a quote received by email or on paper. Awarding a quote
-- books it as a committed cost on the project's financials.
--
-- Contractors write only through the functions below, so they can never mark
-- their own quote accepted or touch another company's bid.
-- ════════════════════════════════════════════════════════════════════════

alter table project_assignments
  add column scope text,
  add column bid_due_on date,
  add column invited_by uuid references profiles(id),
  add column responded_at timestamptz,
  add column updated_at timestamptz not null default now();
alter table project_assignments add constraint project_assignments_status_check
  check (status in ('invited', 'accepted', 'declined', 'active', 'completed'));
create trigger project_assignments_touch before update on project_assignments for each row execute function public.touch_updated_at();

alter table quotes
  add column revision integer not null default 1,
  add column exclusions text,
  add column valid_until date,
  add column start_available_on date,
  add column duration_days integer check (duration_days is null or duration_days between 1 and 730),
  add column submitted_at timestamptz,
  add column decided_at timestamptz,
  add column decided_by uuid references profiles(id),
  add column entered_by uuid references profiles(id),
  add column updated_at timestamptz not null default now();
alter table quotes alter column total_cents type bigint;
alter table quotes add constraint quotes_total_check check (total_cents is null or total_cents >= 0);
create unique index if not exists quotes_one_per_contractor on quotes(project_id, contractor_id);
create trigger quotes_touch before update on quotes for each row execute function public.touch_updated_at();

-- Contractors read their own quotes; all writes go through the functions.
drop policy if exists "quotes contractor" on quotes;
create policy "quotes contractor read" on quotes for select using (contractor_id = public.my_contractor_id());

/** Validated line items → normalized jsonb and total. */
create or replace function public.normalize_quote_items(p_items jsonb, out items jsonb, out total bigint)
language plpgsql immutable as $$
declare
  it jsonb;
  amt bigint;
  d text;
begin
  items := '[]'::jsonb; total := 0;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one line to the quote.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) > 100 then raise exception 'A quote can have up to 100 lines.' using errcode = '22023'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    d := left(btrim(coalesce(it->>'description', '')), 300);
    if d = '' then raise exception 'Every line needs a description.' using errcode = '22023'; end if;
    begin
      amt := (it->>'amount_cents')::bigint;
    exception when others then
      raise exception 'Every line needs an amount.' using errcode = '22023';
    end;
    if amt is null or amt < 0 or amt > 10000000000 then raise exception 'Every line needs an amount.' using errcode = '22023'; end if;
    items := items || jsonb_build_object('description', d, 'trade', left(coalesce(it->>'trade', 'general'), 40), 'amount_cents', amt);
    total := total + amt;
  end loop;
  if total <= 0 then raise exception 'The quote total must be more than $0.' using errcode = '22023'; end if;
end $$;

/** The bid packet for one invitation. No customer price, cost or contact details. */
create or replace function public.bid_packet(p_assignment uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  a project_assignments%rowtype;
  pr projects%rowtype;
  q quotes%rowtype;
  v record;
  staff boolean := public.is_staff();
begin
  select * into a from project_assignments where id = p_assignment;
  if not found then return null; end if;
  if not staff and a.contractor_id is distinct from public.my_contractor_id() then return null; end if;
  select * into pr from projects where id = a.project_id;
  select * into q from quotes where project_id = a.project_id and contractor_id = a.contractor_id;
  select name, scene, created_at into v from design_versions where project_id = a.project_id order by created_at desc limit 1;
  return jsonb_build_object(
    'assignment', jsonb_build_object('id', a.id, 'status', a.status, 'scope', a.scope, 'bid_due_on', a.bid_due_on, 'created_at', a.created_at, 'responded_at', a.responded_at),
    'contractor', (select jsonb_build_object('id', c.id, 'name', c.business_name) from contractors c where c.id = a.contractor_id),
    'project', jsonb_build_object(
      'id', pr.id, 'name', pr.name, 'room_type', pr.room_type, 'description', pr.description,
      -- The address is shared once the contractor agrees to bid.
      'address', case when staff or a.status in ('accepted', 'active', 'completed') then pr.property_address end
    ),
    'measurements', coalesce((select jsonb_agg(jsonb_build_object('label', m.label, 'value_m', m.value_m, 'source', m.source, 'note', m.note) order by m.created_at)
                              from measurements m where m.project_id = a.project_id), '[]'::jsonb),
    'design', case when v is null then null else jsonb_build_object('name', v.name, 'scene', v.scene, 'created_at', v.created_at) end,
    'quote', case when q.id is null then null else jsonb_build_object(
      'id', q.id, 'status', q.status, 'revision', q.revision, 'line_items', q.line_items, 'total_cents', q.total_cents, 'notes', q.notes,
      'exclusions', q.exclusions, 'valid_until', q.valid_until, 'start_available_on', q.start_available_on, 'duration_days', q.duration_days,
      'measurements_verified', q.measurements_verified, 'submitted_at', q.submitted_at, 'decided_at', q.decided_at) end
  );
end $$;

/** The signed-in contractor's invitations and jobs. */
create or replace function public.my_bid_requests()
returns table (assignment_id uuid, project_id uuid, project_name text, room_type text, status text, bid_due_on date,
               invited_at timestamptz, quote_status text, quote_total_cents bigint, quote_submitted_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.id, a.project_id, p.name, p.room_type::text, a.status, a.bid_due_on, a.created_at, q.status::text, q.total_cents, q.submitted_at
  from project_assignments a
  join projects p on p.id = a.project_id
  left join quotes q on q.project_id = a.project_id and q.contractor_id = a.contractor_id
  where a.contractor_id = public.my_contractor_id()
  order by a.created_at desc
$$;

/** Contractor accepts (agrees to bid) or declines an invitation. */
create or replace function public.respond_bid_invite(p_assignment uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare a project_assignments%rowtype;
begin
  select * into a from project_assignments where id = p_assignment for update;
  if not found or a.contractor_id is distinct from public.my_contractor_id() then raise exception 'Invitation not found.' using errcode = '22023'; end if;
  if a.status not in ('invited', 'accepted') then raise exception 'This invitation is no longer open.' using errcode = '22023'; end if;
  if not p_accept and exists (select 1 from quotes where project_id = a.project_id and contractor_id = a.contractor_id and status = 'submitted') then
    update quotes set status = 'withdrawn' where project_id = a.project_id and contractor_id = a.contractor_id;
  end if;
  update project_assignments set status = case when p_accept then 'accepted' else 'declined' end, responded_at = now() where id = a.id;
end $$;

/** Contractor submits (or revises) their quote for an invitation. */
create or replace function public.submit_quote(p_assignment uuid, p_items jsonb, p_notes text, p_exclusions text, p_verified boolean,
                                               p_valid_until date, p_start date, p_duration integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a project_assignments%rowtype;
  q quotes%rowtype;
  n record;
begin
  select * into a from project_assignments where id = p_assignment for update;
  if not found or a.contractor_id is distinct from public.my_contractor_id() then raise exception 'Invitation not found.' using errcode = '22023'; end if;
  if a.status not in ('invited', 'accepted') then raise exception 'This bid request is closed.' using errcode = '22023'; end if;
  if p_valid_until is not null and p_valid_until < current_date then raise exception 'The valid-until date has passed.' using errcode = '22023'; end if;
  if p_duration is not null and (p_duration < 1 or p_duration > 730) then raise exception 'Duration must be between 1 and 730 days.' using errcode = '22023'; end if;
  select * into n from public.normalize_quote_items(p_items);
  select * into q from quotes where project_id = a.project_id and contractor_id = a.contractor_id for update;
  if found and q.status in ('accepted', 'declined') then raise exception 'This quote has already been decided.' using errcode = '22023'; end if;

  if q.id is null then
    insert into quotes (project_id, contractor_id, status, line_items, total_cents, notes, exclusions, measurements_verified, valid_until, start_available_on, duration_days, submitted_at)
    values (a.project_id, a.contractor_id, 'submitted', n.items, n.total, nullif(left(btrim(coalesce(p_notes, '')), 4000), ''), nullif(left(btrim(coalesce(p_exclusions, '')), 4000), ''),
            coalesce(p_verified, false), p_valid_until, p_start, p_duration, now())
    returning * into q;
  else
    update quotes set status = 'submitted', line_items = n.items, total_cents = n.total,
      notes = nullif(left(btrim(coalesce(p_notes, '')), 4000), ''), exclusions = nullif(left(btrim(coalesce(p_exclusions, '')), 4000), ''),
      measurements_verified = coalesce(p_verified, false), valid_until = p_valid_until, start_available_on = p_start, duration_days = p_duration,
      submitted_at = now(), revision = case when q.status = 'draft' then q.revision else q.revision + 1 end
    where id = q.id returning * into q;
  end if;
  if a.status = 'invited' then update project_assignments set status = 'accepted', responded_at = now() where id = a.id; end if;
  return jsonb_build_object('id', q.id, 'total_cents', q.total_cents, 'revision', q.revision);
end $$;

create or replace function public.withdraw_quote(p_assignment uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a project_assignments%rowtype;
begin
  select * into a from project_assignments where id = p_assignment;
  if not found or a.contractor_id is distinct from public.my_contractor_id() then raise exception 'Invitation not found.' using errcode = '22023'; end if;
  update quotes set status = 'withdrawn' where project_id = a.project_id and contractor_id = a.contractor_id and status = 'submitted';
  if not found then raise exception 'There is no open quote to withdraw.' using errcode = '22023'; end if;
end $$;

/** Staff record a quote received by email or on paper, for any invited contractor. */
create or replace function public.record_quote(p_assignment uuid, p_items jsonb, p_notes text, p_exclusions text, p_verified boolean,
                                               p_valid_until date, p_start date, p_duration integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a project_assignments%rowtype;
  q quotes%rowtype;
  n record;
begin
  if not public.is_staff() then raise exception 'Staff only.' using errcode = '42501'; end if;
  select * into a from project_assignments where id = p_assignment for update;
  if not found then raise exception 'Invitation not found.' using errcode = '22023'; end if;
  select * into n from public.normalize_quote_items(p_items);
  select * into q from quotes where project_id = a.project_id and contractor_id = a.contractor_id for update;
  if found and q.status in ('accepted', 'declined') then raise exception 'This quote has already been decided.' using errcode = '22023'; end if;
  insert into quotes (project_id, contractor_id, status, line_items, total_cents, notes, exclusions, measurements_verified, valid_until, start_available_on, duration_days, submitted_at, entered_by)
  values (a.project_id, a.contractor_id, 'submitted', n.items, n.total, nullif(left(btrim(coalesce(p_notes, '')), 4000), ''), nullif(left(btrim(coalesce(p_exclusions, '')), 4000), ''),
          coalesce(p_verified, false), p_valid_until, p_start, p_duration, now(), auth.uid())
  on conflict (project_id, contractor_id) do update set
    status = 'submitted', line_items = excluded.line_items, total_cents = excluded.total_cents, notes = excluded.notes, exclusions = excluded.exclusions,
    measurements_verified = excluded.measurements_verified, valid_until = excluded.valid_until, start_available_on = excluded.start_available_on,
    duration_days = excluded.duration_days, submitted_at = now(), entered_by = auth.uid(), revision = quotes.revision + 1
  returning * into q;
  if a.status in ('invited', 'declined') then update project_assignments set status = 'accepted', responded_at = coalesce(responded_at, now()) where id = a.id; end if;
  return jsonb_build_object('id', q.id, 'total_cents', q.total_cents);
end $$;

/**
 * Award a quote: it becomes a committed cost on the project. Optionally
 * decline the other open quotes. A general contractor's award also sets the
 * project's prime contractor.
 */
create or replace function public.award_quote(p_quote uuid, p_decline_others boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  q quotes%rowtype;
  c contractors%rowtype;
begin
  if not public.is_staff() then raise exception 'Staff only.' using errcode = '42501'; end if;
  select * into q from quotes where id = p_quote for update;
  if not found then raise exception 'Quote not found.' using errcode = '22023'; end if;
  if q.status <> 'submitted' then raise exception 'Only a submitted quote can be awarded.' using errcode = '22023'; end if;
  select * into c from contractors where id = q.contractor_id;

  update quotes set status = 'accepted', decided_at = now(), decided_by = auth.uid() where id = q.id;
  update project_assignments set status = 'active' where project_id = q.project_id and contractor_id = q.contractor_id;
  if p_decline_others then
    update quotes set status = 'declined', decided_at = now(), decided_by = auth.uid()
     where project_id = q.project_id and id <> q.id and status = 'submitted';
  end if;

  insert into project_costs (project_id, category, description, contractor_id, quote_id, budget_cents, committed_cents, status, created_by)
  values (q.project_id, case when c.is_general_contractor then 'general_contractor' else 'subcontractor_labor' end::cost_category,
          left(c.business_name || ' · quote rev. ' || q.revision, 300), q.contractor_id, q.id, q.total_cents, q.total_cents, 'committed', auth.uid());

  if c.is_general_contractor then
    update project_financials set prime_contractor_id = c.id, updated_at = now() where project_id = q.project_id and prime_contractor_id is null;
  end if;
end $$;

/** Staff decline a submitted quote. */
create or replace function public.decline_quote(p_quote uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Staff only.' using errcode = '42501'; end if;
  update quotes set status = 'declined', decided_at = now(), decided_by = auth.uid() where id = p_quote and status = 'submitted';
  if not found then raise exception 'Only a submitted quote can be declined.' using errcode = '22023'; end if;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'normalize_quote_items(jsonb)', 'bid_packet(uuid)', 'my_bid_requests()', 'respond_bid_invite(uuid, boolean)',
    'submit_quote(uuid, jsonb, text, text, boolean, date, date, integer)', 'withdraw_quote(uuid)',
    'record_quote(uuid, jsonb, text, text, boolean, date, date, integer)', 'award_quote(uuid, boolean)', 'decline_quote(uuid)']
  loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end $$;
