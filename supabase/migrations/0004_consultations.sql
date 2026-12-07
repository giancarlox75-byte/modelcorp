-- ════════════════════════════════════════════════════════════════════════
-- modelcorp — in-home consultations
--
-- A consultant visits a homeowner with an iPad: customer record (lead) →
-- project → consultation (appointment) with photos, verified measurements,
-- a design brief, AI concepts and the 3D studio.
--   • projects.brief: style, what to change and keep, priorities, timeline.
--     Homeowners designing on their own fill in the same brief.
--   • appointments get a status and completion time.
--   • leads get audit columns.
-- A project created in the home is owned by the consultant (owner_id) and
-- linked to the customer record (lead_id) until the homeowner has an account.
-- ════════════════════════════════════════════════════════════════════════

alter table projects add column if not exists brief jsonb not null default '{}'::jsonb;
alter table projects add constraint projects_brief_object check (jsonb_typeof(brief) = 'object');

create type appointment_status as enum ('scheduled', 'in_progress', 'completed', 'cancelled', 'no_show');

alter table appointments
  add column status appointment_status not null default 'scheduled',
  add column started_at timestamptz,
  add column completed_at timestamptz,
  add column outcome text,                       -- consultant's wrap-up notes
  add column created_by uuid references profiles(id),
  add column updated_at timestamptz not null default now();
create index if not exists appointments_project_idx on appointments(project_id);
create index if not exists appointments_lead_idx on appointments(lead_id);
create index if not exists appointments_starts_idx on appointments(starts_at);

alter table leads
  add column created_by uuid references profiles(id),
  add column updated_at timestamptz not null default now();
create index if not exists projects_lead_idx on projects(lead_id);

create trigger appointments_touch before update on appointments for each row execute function public.touch_updated_at();
create trigger leads_touch before update on leads for each row execute function public.touch_updated_at();

-- Grants for the new columns' tables are already covered by 0003 (table-level).
