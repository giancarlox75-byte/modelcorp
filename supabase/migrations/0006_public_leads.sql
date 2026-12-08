-- ════════════════════════════════════════════════════════════════════════
-- modelcorp — website lead capture
--
-- Visitors book an in-home consultation from the public website without an
-- account. The form calls submit_lead(), a security-definer function that
-- only inserts a lead: it validates every field, requires contact consent,
-- folds repeat submissions from the same phone/email into one lead, and caps
-- overall volume to blunt spam. Visitors can't read leads back.
-- Ad attribution (utm_*, gclid, fbclid, landing page, referrer) is stored on
-- the lead so advertising spend can be tied to booked consultations.
-- ════════════════════════════════════════════════════════════════════════

alter table leads
  add column room_type text,
  add column timeline text,
  add column budget_range text,
  add column financing_interest text,
  add column message text,
  add column contact_consent_at timestamptz,
  add column utm_source text,
  add column utm_medium text,
  add column utm_campaign text,
  add column utm_term text,
  add column utm_content text,
  add column gclid text,
  add column fbclid text,
  add column landing_path text,
  add column referrer text;

alter table leads
  add constraint leads_room_check check (room_type is null or room_type in ('bathroom', 'kitchen', 'basement', 'living_room', 'bedroom', 'multiple', 'other')),
  add constraint leads_timeline_check check (timeline is null or timeline in ('asap', '1_3', '3_6', 'later', 'unsure')),
  add constraint leads_budget_check check (budget_range is null or budget_range in ('under_15', '15_30', '30_50', '50_100', 'over_100', 'unsure')),
  add constraint leads_financing_check check (financing_interest is null or financing_interest in ('yes', 'maybe', 'no'));

create index if not exists leads_created_idx on leads(created_at desc);
create index if not exists leads_phone_idx on leads(phone);
create index if not exists leads_email_idx on leads(lower(email));

create or replace function public.submit_lead(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := left(btrim(coalesce(p->>'full_name', '')), 160);
  v_email text := nullif(lower(left(btrim(coalesce(p->>'email', '')), 200)), '');
  v_phone text := nullif(left(btrim(coalesce(p->>'phone', '')), 40), '');
  v_digits text := regexp_replace(coalesce(p->>'phone', ''), '\D', '', 'g');
  v_zip text := nullif(left(btrim(coalesce(p->>'postal_code', '')), 20), '');
  v_existing uuid;
  v_id uuid;
  v_area uuid;
  t text;
begin
  if length(v_name) < 2 then raise exception 'Please enter your name.' using errcode = '22023'; end if;
  if v_phone is null and v_email is null then raise exception 'Please enter a phone number or email.' using errcode = '22023'; end if;
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Please check your email address.' using errcode = '22023'; end if;
  if v_phone is not null and length(v_digits) not between 7 and 15 then raise exception 'Please check your phone number.' using errcode = '22023'; end if;
  if coalesce((p->>'consent')::boolean, false) is not true then raise exception 'Please agree to be contacted about your project.' using errcode = '22023'; end if;

  -- Spam ceiling: the whole site, per hour.
  if (select count(*) from leads where source = 'website' and created_at > now() - interval '1 hour') >= 200 then
    raise exception 'We''re receiving a lot of requests right now. Please call or try again shortly.' using errcode = '22023';
  end if;

  -- Same person again within a day: add to their lead instead of creating another.
  select id into v_existing from leads
   where created_at > now() - interval '24 hours'
     and ((v_phone is not null and regexp_replace(coalesce(phone, ''), '\D', '', 'g') = v_digits) or (v_email is not null and lower(email) = v_email))
   order by created_at desc limit 1;
  if v_existing is not null then
    update leads set
      message = left(concat_ws(E'\n\n', message, nullif(btrim(coalesce(p->>'message', '')), '')), 4000),
      room_type = coalesce(room_type, nullif(p->>'room_type', '')),
      notes = left(concat_ws(E'\n', notes, 'Submitted the website form again ' || to_char(now(), 'YYYY-MM-DD HH24:MI')), 4000)
    where id = v_existing;
    return v_existing;
  end if;

  -- Match a service area by ZIP prefix, if one is configured.
  if v_zip is not null then
    select id into v_area from service_areas
     where active and exists (select 1 from unnest(postal_prefixes) pre where v_zip like pre || '%')
     limit 1;
  end if;

  insert into leads (
    full_name, email, phone, address_line1, city, postal_code, service_area_id, source, status,
    room_type, timeline, budget_range, financing_interest, message, contact_consent_at,
    utm_source, utm_medium, utm_campaign, utm_term, utm_content, gclid, fbclid, landing_path, referrer
  ) values (
    v_name, v_email, v_phone,
    nullif(left(btrim(coalesce(p->>'address_line1', '')), 200), ''),
    nullif(left(btrim(coalesce(p->>'city', '')), 120), ''),
    v_zip, v_area, 'website', 'new',
    case when p->>'room_type' in ('bathroom', 'kitchen', 'basement', 'living_room', 'bedroom', 'multiple', 'other') then p->>'room_type' end,
    case when p->>'timeline' in ('asap', '1_3', '3_6', 'later', 'unsure') then p->>'timeline' end,
    case when p->>'budget_range' in ('under_15', '15_30', '30_50', '50_100', 'over_100', 'unsure') then p->>'budget_range' end,
    case when p->>'financing_interest' in ('yes', 'maybe', 'no') then p->>'financing_interest' end,
    nullif(left(btrim(coalesce(p->>'message', '')), 4000), ''),
    now(),
    nullif(left(p->>'utm_source', 120), ''), nullif(left(p->>'utm_medium', 120), ''), nullif(left(p->>'utm_campaign', 200), ''),
    nullif(left(p->>'utm_term', 200), ''), nullif(left(p->>'utm_content', 200), ''),
    nullif(left(p->>'gclid', 300), ''), nullif(left(p->>'fbclid', 300), ''),
    nullif(left(p->>'landing_path', 300), ''), nullif(left(p->>'referrer', 500), '')
  ) returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.submit_lead(jsonb) from public;
grant execute on function public.submit_lead(jsonb) to anon, authenticated, service_role;
