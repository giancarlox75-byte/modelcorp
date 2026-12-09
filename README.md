# modelcorp

AI-powered home remodeling platform: photograph a room, redesign it with AI, build it in 3D, and get plans, estimates and contractors.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the system design, data model and phase plan.

## Stack

Next.js 15 · React 19 · TypeScript · Tailwind CSS 4 · Three.js / React Three Fiber · Supabase (Auth, Postgres, Storage) · Anthropic Claude · pluggable image-editing provider · Stripe Connect (Phase 4)

Typeface: Space Grotesk (self-hosted via `@fontsource`), JetBrains Mono for labels.

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill in keys (see below)
npm run dev
```

Open http://localhost:3000. The marketing site works with no keys. The app (`/app`) needs Supabase; `/setup` shows which integrations have keys set.

### 1. Supabase (required for the app)

1. Create a project at supabase.com.
2. Go to **SQL Editor** and run each file in `supabase/migrations/` in order (`0001_init.sql`, `0002_design_build.sql`, `0003_api_grants.sql`, `0004_consultations.sql`, `0005_catalog.sql`, `0006_public_leads.sql`, `0007_room_kinds.sql`, `0008_proposals.sql`, `0009_messages.sql`, `0010_bids.sql`, `0011_partner_contracts.sql`, `0012_rate_card.sql`, `0013_paint_colors.sql`, `0014_ai_usage_insert.sql`, `0015_jobsite.sql`, `0016_customer_portal.sql`, `0017_admin_crm.sql`, `0018_calendar_messages.sql`, `0019_proposal_changes.sql`, then `0020_modernization.sql`). This creates the tables, row-level security, triggers, storage buckets, project financials, consultations, the product catalog, website lead capture, proposals with e-signature, project messaging, contractor bidding, the owner's rate card, and jobsite operations (tasks, daily reports, change orders, contractor invoices, notifications) and the homeowner portal (timeline, updates, design approvals, payments, walkthrough, warranty, documents), the admin CRM and contractor onboarding, the calendar, internal messages and proposal change requests, and the modernization expansion (service categories, SmartLiving packages and inquiries, project equipment and warranties, contractor specialties, the Home Intelligence Assessment and the customer home record).

   Public business details shown on the website (phone, email, service area, licensing line, financing partner, Google Tag Manager id) are set with the `NEXT_PUBLIC_*` variables listed in `.env.example`. Anything left blank is hidden.
3. In **Project Settings → API**, copy the URL, the `anon` key and the `service_role` key into `.env.local`.
4. In **Authentication → URL Configuration**, add `http://localhost:3000/auth/callback` (and your production URL) to the redirect URLs.
5. To give yourself staff access, run in the SQL editor:
   ```sql
   update profiles set role = 'owner' where id = (select id from auth.users where email = 'you@example.com');
   ```

### 2. Anthropic (AI room analysis)

Create an API key at console.anthropic.com and set `ANTHROPIC_API_KEY`. Default model: `claude-opus-5-5` (override with `ANTHROPIC_MODEL`).

### 3. Image editing (AI photo redesign)

Claude doesn't generate images, so redesigns use a separate provider. Currently supported: `IMAGE_PROVIDER=openai` with `OPENAI_API_KEY` (model `gpt-image-1`, override with `OPENAI_IMAGE_MODEL`). Other providers plug into `src/lib/ai/image/`.

### 4. Stripe Connect (Phase 4)

Not used yet. The variables are reserved in `.env.example`.

## Scripts

| Command | |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build (also type-checks) |
| `npm run typecheck` | TypeScript only |

## Project layout

```
src/
  app/
    page.tsx                 landing page
    (auth)/                  login, signup, server actions
    app/                     authenticated app (dashboard, projects)
    api/projects/[id]/       analyze + redesign endpoints
    setup/                   integration status page
  components/
    three/                   3D engine: RoomCanvas, RoomShell, Fixtures, textures
    plans/FloorPlan.tsx      2D plan generated from design data
    project/                 workspace, uploader, analysis view, mask painter, before/after
    landing/                 marketing sections
  lib/
    design/                  DesignScene types + presets (source of truth)
    estimate/                preliminary cost model
    ai/                      Claude analysis, image-edit adapter, schemas
    supabase/                server/browser/admin clients
supabase/migrations/         database schema
```

## Principles enforced in code

- No fake AI output: missing integrations return a 503 naming the env vars, and the UI says so.
- Measurements are tagged `verified`, `manual` or `ai_estimate`; AI estimates include confidence and their reference basis.
- Estimates are `preliminary` until a contractor verifies them. Default rates are labeled planning assumptions.
- The catalog holds only real supplier data (empty until imported). Nothing is invented.
- The AI never makes structural or building-code determinations.
