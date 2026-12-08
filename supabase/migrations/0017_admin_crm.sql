-- ═══════════════════════════════════════════════════════════════════════
-- 0017 · Admin: statuses, project details, CRM history, contractor management
--
--   • Lead statuses add Design in progress and Negotiation; project statuses
--     add Lead, Consultation, Scheduled, On hold and Final inspection.
--   • Projects get a project manager and start / target / completion dates.
--   • crm_interactions: calls, emails, texts, meetings and notes per customer.
--   • Contractors: roofing and "other" trades, service areas, internal notes
--     kept out of the contractor's own view, guarded verification:
--       – only the owner or an admin can change status or review documents;
--       – a credential can be marked reviewed only once its document is
--         uploaded, and any edit by the contractor clears the review;
--       – "verified" requires reviewed, unexpired insurance, plus a reviewed
--         license where one is required (general contractors, licensed
--         trades, or when a license number is on file).
--   • contractor_invites: a link that creates (or signs in to) a contractor
--     login and links it to the company record.
-- ═══════════════════════════════════════════════════════════════════════

alter type lead_status add value if not exists 'design_in_progress' after 'consult_done';
alter type lead_status add value if not exists 'negotiation' after 'proposal_sent';
alter type project_status add value if not exists 'lead' before 'draft';
alter type project_status add value if not exists 'consultation' after 'draft';
alter type project_status add value if not exists 'scheduled' after 'contracted';
alter type project_status add value if not exists 'on_hold' after 'in_progress';
alter type project_status add value if not exists 'final_inspection' after 'on_hold';

-- ─── Project details ────────────────────────────────────────────────────
alter table projects
  add column if not exists manager_id uuid references profiles(id) on delete set null,
  add column if not exists start_on date,
  add column if not exists target_end_on date,
  add column if not exists completed_on date;
create index if not exists projects_manager_idx on projects(manager_id);

create or replace function public.project_dates_touch()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status::text = 'completed' and (tg_op = 'INSERT' or old.status::text <> 'completed') and new.completed_on is null then
    new.completed_on := current_date;
  end if;
  return new;
end $$;
drop trigger if exists project_dates_touch on projects;
create trigger project_dates_touch before insert or update of status on projects for each row execute function public.project_dates_touch();

-- The project manager sees the project like its consultant does.
create or replace function public.can_access_project(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from projects p where p.id = pid and (p.owner_id = auth.uid() or p.created_by = auth.uid() or p.manager_id = auth.uid()))
      or exists (select 1 from project_members m where m.project_id = pid and m.user_id = auth.uid())
      or public.is_staff()
$$;

-- ─── CRM interaction history ────────────────────────────────────────────
create table if not exists crm_interactions (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references leads(id) on delete cascade,
  customer_id uuid references profiles(id) on delete cascade,
  project_id uuid references projects(id) on delete set null,
  kind text not null check (kind in ('call', 'email', 'text', 'meeting', 'site_visit', 'inquiry', 'note')),
  direction text check (direction is null or direction in ('inbound', 'outbound')),
  summary text not null check (length(summary) between 1 and 5000),
  occurred_at timestamptz not null default now(),
  follow_up_on date,
  created_by uuid references profiles(id) default auth.uid(),
  created_at timestamptz not null default now(),
  check (lead_id is not null or customer_id is not null)
);
create index if not exists crm_interactions_lead on crm_interactions(lead_id, occurred_at desc);
create index if not exists crm_interactions_customer on crm_interactions(customer_id, occurred_at desc);
alter table crm_interactions enable row level security;
drop policy if exists "crm staff" on crm_interactions;
create policy "crm staff" on crm_interactions for all using (public.is_staff()) with check (public.is_staff());
grant select, insert, update, delete on crm_interactions to authenticated;

-- ─── Contractors ────────────────────────────────────────────────────────
alter table contractors drop constraint if exists contractors_trades_check;
alter table contractors add constraint contractors_trades_check check (
  trades <@ array['general', 'plumbing', 'electrical', 'tile', 'flooring', 'cabinetry', 'carpentry', 'drywall', 'painting', 'glass', 'hvac', 'demolition', 'roofing', 'other']::text[]
);
alter table contractors add column if not exists service_areas text[] not null default '{}';

-- Internal notes move to a staff-only table: the contractor can read its own
-- contractors row, so notes there were visible to them.
create table if not exists contractor_notes (
  contractor_id uuid primary key references contractors(id) on delete cascade,
  body text not null default '' check (length(body) <= 8000),
  updated_by uuid references profiles(id) default auth.uid(),
  updated_at timestamptz not null default now()
);
alter table contractor_notes enable row level security;
drop policy if exists "contractor notes staff" on contractor_notes;
create policy "contractor notes staff" on contractor_notes for all using (public.is_staff()) with check (public.is_finance());
grant select, insert, update, delete on contractor_notes to authenticated;
insert into contractor_notes (contractor_id, body)
select id, notes from contractors where coalesce(trim(notes), '') <> ''
on conflict (contractor_id) do nothing;
update contractors set notes = null where notes is not null;

alter table contractor_credentials
  add column if not exists reviewed_by uuid references profiles(id),
  add column if not exists reviewed_at timestamptz,
  add column if not exists review_note text check (review_note is null or length(review_note) <= 1000);

/** Which credentials verification needs for this contractor. */
create or replace function public.contractor_needs_license(c contractors)
returns boolean language sql stable as $$
  select c.is_general_contractor or coalesce(trim(c.license_number), '') <> ''
      or c.trades && array['general', 'plumbing', 'electrical', 'hvac', 'roofing']::text[]
$$;

create or replace function public.contractor_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_ins boolean; v_lic boolean;
begin
  -- System work (migrations, service-role scripts) has no signed-in user.
  if auth.uid() is null then return new; end if;
  if not public.is_finance() then
    -- Contractors and consultants can't change verification.
    if tg_op = 'INSERT' then
      new.status := 'pending'; new.verified_at := null; new.verified_by := null;
    else
      new.status := old.status; new.verified_at := old.verified_at; new.verified_by := old.verified_by;
      if old.status = 'verified' and (new.license_number is distinct from old.license_number or new.license_state is distinct from old.license_state
         or new.insurance_carrier is distinct from old.insurance_carrier or new.insurance_expires_on is distinct from old.insurance_expires_on
         or new.is_general_contractor is distinct from old.is_general_contractor) then
        raise exception 'Your license and insurance details are verified. Upload the new document under Credentials and Model Corp. will update them.' using errcode = '42501';
      end if;
    end if;
    return new;
  end if;

  if new.status = 'verified' and (tg_op = 'INSERT' or old.status <> 'verified') then
    select exists (select 1 from contractor_credentials cc where cc.contractor_id = new.id and cc.kind = 'insurance' and cc.reviewed
                     and cc.storage_path is not null and (cc.expires_on is null or cc.expires_on >= current_date)) into v_ins;
    select exists (select 1 from contractor_credentials cc where cc.contractor_id = new.id and cc.kind = 'license' and cc.reviewed
                     and cc.storage_path is not null and (cc.expires_on is null or cc.expires_on >= current_date)) into v_lic;
    if tg_op = 'INSERT' or not v_ins then
      raise exception 'Review the insurance certificate before verifying: upload it under Credentials, check it, and mark it reviewed.' using errcode = '22023';
    end if;
    if public.contractor_needs_license(new) and not v_lic then
      raise exception 'Review the license before verifying: upload it under Credentials, check it, and mark it reviewed.' using errcode = '22023';
    end if;
    new.verified_at := now(); new.verified_by := auth.uid();
  end if;
  if new.status <> 'verified' then new.verified_at := null; new.verified_by := null; end if;
  return new;
end $$;
drop trigger if exists contractor_guard on contractors;
create trigger contractor_guard before insert or update on contractors for each row execute function public.contractor_guard();

create or replace function public.credential_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_finance() then
    if new.reviewed and (tg_op = 'INSERT' or not old.reviewed) then
      if new.storage_path is null then raise exception 'Upload the document before marking it reviewed.' using errcode = '22023'; end if;
      new.reviewed_by := auth.uid(); new.reviewed_at := now();
    end if;
    if tg_op = 'UPDATE' and old.reviewed and new.storage_path is distinct from old.storage_path then
      new.reviewed := false;
    end if;
  else
    -- A contractor's upload or edit always goes back for review.
    new.reviewed := false;
  end if;
  if not new.reviewed then new.reviewed_by := null; new.reviewed_at := null; end if;
  return new;
end $$;
drop trigger if exists credential_guard on contractor_credentials;
create trigger credential_guard before insert or update on contractor_credentials for each row execute function public.credential_guard();

-- If the insurance or license behind a verification stops being valid, flag it.
create or replace function public.credential_unreview_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare c contractors%rowtype;
begin
  if tg_op = 'UPDATE' and old.reviewed and not new.reviewed then
    select * into c from contractors where id = new.contractor_id;
    if c.status = 'verified' then
      perform public.notify_staff(null, 'contractor', 'Credential needs review: ' || c.business_name, initcap(new.kind) || ' was changed.', '/app/contractors/' || c.id);
    end if;
  elsif tg_op = 'INSERT' and not new.reviewed then
    select * into c from contractors where id = new.contractor_id;
    perform public.notify_staff(null, 'contractor', 'New ' || new.kind || ' to review: ' || c.business_name, null, '/app/contractors/' || c.id);
  end if;
  return new;
end $$;
drop trigger if exists credential_unreview_notify on contractor_credentials;
create trigger credential_unreview_notify after insert or update on contractor_credentials for each row execute function public.credential_unreview_notify();

-- Contractors edit their own record (contact details, trades, areas); the guard
-- above keeps verification out of their hands.
drop policy if exists "contractors self" on contractors;
create policy "contractors self" on contractors for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- ─── Invitations ────────────────────────────────────────────────────────
create table if not exists contractor_invites (
  id uuid primary key default gen_random_uuid(),
  contractor_id uuid references contractors(id) on delete cascade,
  business_name text check (business_name is null or length(business_name) between 1 and 160),
  email text check (email is null or length(email) <= 200),
  token text not null unique default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  accepted_by uuid references profiles(id),
  created_by uuid references profiles(id) default auth.uid(),
  created_at timestamptz not null default now(),
  check (contractor_id is not null or business_name is not null)
);
alter table contractor_invites enable row level security;
drop policy if exists "invites finance" on contractor_invites;
create policy "invites finance" on contractor_invites for all using (public.is_finance()) with check (public.is_finance());
grant select, insert, update, delete on contractor_invites to authenticated;

/** Public: what an invite link is for (no personal data). */
create or replace function public.contractor_invite_info(p_token text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'business_name', coalesce(c.business_name, i.business_name),
    'valid', i.accepted_at is null and i.expires_at > now() and (c.id is null or c.profile_id is null),
    'accepted', i.accepted_at is not null
  )
  from contractor_invites i left join contractors c on c.id = i.contractor_id
  where i.token = p_token and length(p_token) >= 32
$$;

create or replace function public.claim_contractor_invite_for(p_token text, p_user uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare i contractor_invites%rowtype; v_cid uuid; v_role user_role; v_existing uuid;
begin
  select * into i from contractor_invites where token = p_token and length(p_token) >= 32 for update;
  if not found or i.accepted_at is not null or i.expires_at <= now() then
    raise exception 'This invitation link has expired or was already used. Ask Model Corp. for a new one.' using errcode = '22023';
  end if;
  select role into v_role from profiles where id = p_user;
  if v_role in ('owner', 'admin', 'consultant') then raise exception 'Staff accounts can''t accept contractor invitations.' using errcode = '42501'; end if;
  if v_role = 'customer' and exists (select 1 from projects where owner_id = p_user) then
    raise exception 'This login is a homeowner account. Sign up with another email for your business.' using errcode = '42501';
  end if;
  select id into v_existing from contractors where profile_id = p_user;
  if i.contractor_id is not null then
    if v_existing is not null and v_existing <> i.contractor_id then raise exception 'This login is already linked to another company.' using errcode = '22023'; end if;
    update contractors set profile_id = p_user where id = i.contractor_id and (profile_id is null or profile_id = p_user) returning id into v_cid;
    if v_cid is null then raise exception 'That company already has a login. Ask Model Corp. for help.' using errcode = '22023'; end if;
  elsif v_existing is not null then
    v_cid := v_existing;
  else
    insert into contractors (profile_id, business_name, email) values (p_user, i.business_name, i.email) returning id into v_cid;
  end if;
  update profiles set role = 'contractor' where id = p_user and role = 'customer';
  update contractor_invites set accepted_at = now(), accepted_by = p_user, contractor_id = v_cid where id = i.id;
  perform public.notify_staff(null, 'contractor', 'Invitation accepted: ' || (select business_name from contractors where id = v_cid), null, '/app/contractors/' || v_cid);
  return v_cid;
end $$;

create or replace function public.claim_contractor_invite(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  return public.claim_contractor_invite_for(p_token, auth.uid());
end $$;

-- Sign-up with an invitation link claims it straight away.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  requested text := coalesce(new.raw_user_meta_data->>'role', 'customer');
  v_invite text := new.raw_user_meta_data->>'invite';
begin
  if requested not in ('customer', 'contractor') then requested := 'customer'; end if;
  insert into profiles (id, role, full_name) values (new.id, requested::user_role, new.raw_user_meta_data->>'full_name');
  if v_invite is not null then
    begin
      perform public.claim_contractor_invite_for(v_invite, new.id);
    exception when others then
      null; -- an invalid invite never blocks sign-up; the join page explains it
    end;
  end if;
  return new;
end $$;

-- Staff-only notifications without a project (contractor events).
create or replace function public.notify_staff(p_project uuid, p_kind text, p_title text, p_body text, p_href text)
returns void language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  for u in
    select id from profiles where role in ('owner', 'admin')
    union
    select p.created_by from projects p join profiles pr on pr.id = p.created_by
    where p_project is not null and p.id = p_project and pr.role in ('owner', 'admin', 'consultant')
    union
    select p.manager_id from projects p where p_project is not null and p.id = p_project and p.manager_id is not null
  loop
    perform public.notify(u, p_project, p_kind, p_title, p_body, p_href);
  end loop;
end $$;

-- ─── Grants ─────────────────────────────────────────────────────────────
revoke all on function public.contractor_invite_info(text) from public;
grant execute on function public.contractor_invite_info(text) to anon, authenticated, service_role;
revoke all on function public.claim_contractor_invite(text) from public, anon;
grant execute on function public.claim_contractor_invite(text) to authenticated, service_role;
revoke all on function public.claim_contractor_invite_for(text, uuid) from public, anon, authenticated;
grant execute on function public.claim_contractor_invite_for(text, uuid) to service_role;
revoke all on function public.notify_staff(uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.contractor_guard() from public, anon, authenticated;
revoke all on function public.credential_guard() from public, anon, authenticated;
revoke all on function public.credential_unreview_notify() from public, anon, authenticated;
revoke all on function public.project_dates_touch() from public, anon, authenticated;
