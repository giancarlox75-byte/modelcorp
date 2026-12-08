-- ═══════════════════════════════════════════════════════════════════════
-- 0019 · Proposal link shows the homeowner's pending change request
--
--   proposal_by_token() also returns change_request / change_requested_at
--   (added in 0018), so the private link can show what was asked for.
-- ═══════════════════════════════════════════════════════════════════════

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
    'change_request', r.change_request, 'change_requested_at', r.change_requested_at,
    'superseded', exists (select 1 from proposals x where x.project_id = r.project_id and x.revision > r.revision and x.status <> 'draft'),
    'project', jsonb_build_object('name', pr.name, 'room_type', pr.room_type, 'address', pr.property_address)
  );
end;
$$;
