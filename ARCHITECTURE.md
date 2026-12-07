# modelcorp — Architecture

AI-powered remodeling platform: photo analysis → AI redesign → interactive 3D studio → documented plans and estimates → contractor marketplace, plus a company-managed in-home consultation business on the same engine.

## System overview

```
┌──────────────────────────── Next.js 15 (App Router, TypeScript) ────────────────────────────┐
│                                                                                              │
│  Marketing site (/)        Customer app (/app)      Field consultant   Contractor   Admin    │
│  landing, live 3D demo     projects, photos,        In-Home Design     dashboard    dashboard│
│                            analysis, redesign       Mode (Phase 4)     (Phase 4)    (Ph. 4)  │
│                                                                                              │
│  ┌──────────────┐  ┌──────────────────┐  ┌───────────────────┐  ┌──────────────────────┐     │
│  │ 3D engine    │  │ AI visualization │  │ Estimator         │  │ Documents            │     │
│  │ R3F / three  │  │ (photo pipeline) │  │ rate tables,      │  │ floor plans (SVG),   │     │
│  │ DesignScene  │  │ Claude analysis, │  │ line items,       │  │ PDF package,         │     │
│  │ → geometry   │  │ image-edit       │  │ regional pricing  │  │ DXF/IFC exporters    │     │
│  └──────┬───────┘  │ adapter          │  └─────────┬─────────┘  └──────────┬───────────┘     │
│         │          └────────┬─────────┘            │                       │                 │
│         └─────────── DesignScene JSON (single source of truth) ───────────┘                 │
└──────────────────────────────────────────────┬───────────────────────────────────────────────┘
                                               │
        ┌──────────────────────┬───────────────┼────────────────┬─────────────────────┐
        ▼                      ▼               ▼                ▼                     ▼
  Supabase Auth        Postgres + RLS    Supabase Storage   Anthropic API        Image provider
  (email/password)     (31 tables)       project-media,     (Claude: vision,     (OpenAI images
                                         contractor-docs    structured output)    edits; pluggable)
                                                                                 Stripe Connect (Ph. 4)
```

### The two systems kept apart

1. **AI visualization** (`src/lib/ai/*`): works on *photographs*. Claude analyzes a photo into structured data (`RoomAnalysis`); a separate image-editing provider produces redesigned photos, either whole-image or masked (area) edits. The output is pictures for exploring ideas, and it is labeled as not to scale.
2. **3D modeling** (`src/lib/design/*`, `src/components/three/*`): works on *design data*. A `DesignScene` (room dimensions, surfaces, parametric objects in meters) is rendered by React Three Fiber, edited in the studio, and is the input to floor plans, takeoffs and estimates.

They connect through data, not pixels. Analysis results seed measurements and fixture choices for a starter scene; photos never become geometry.

## Key design decisions

| Decision | Why |
|---|---|
| `DesignScene` JSON is the source of truth | The renderer, editor, floor-plan generator, estimator and exporters all read the same object. A change in the studio updates every derived artifact. |
| Parametric fixtures and procedural tiling textures | Real geometry sized from data, with materials mapped in world units. Catalog products with GLB models replace them via `catalog_products.model_url`. |
| Every measurement has a `source` (`verified` / `manual` / `ai_estimate`) | Traceability from the start. Displays prefer verified over manual over AI. AI estimates carry confidence and the reference they were based on. |
| Estimates are always `preliminary` until a contractor verifies them | Enforced in the data model (`estimates.status`) and shown in the UI. Default rates are labeled planning assumptions; admins configure regional rates. |
| Integration adapters with explicit "not configured" states | No feature pretends to work. Missing keys produce a 503 with the env var names, and the UI says what's missing. |
| Row-level security on every table | Access follows project membership (`can_access_project`). Self-signup can only create `customer` or `contractor`; staff roles are granted by an admin. |
| `projects.channel` = `marketplace` or `company_managed` | Local company projects and independent marketplace projects share accounts, catalog, AI engine and contractor database, but report separately. |

## External services and credentials

| Service | Needed for | Env vars | Status |
|---|---|---|---|
| Supabase | Auth, Postgres, storage | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Required |
| Anthropic | Room analysis (vision + structured output), design assistant | `ANTHROPIC_API_KEY`, optional `ANTHROPIC_MODEL` (default `claude-opus-5-5`) | Phase 1 |
| Image editing | Photo redesign and masked edits | `IMAGE_PROVIDER=openai`, `OPENAI_API_KEY`, optional `OPENAI_IMAGE_MODEL` | Phase 1 |
| Stripe Connect | Marketplace payments, payouts, commissions | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Phase 4 |
| Supplier catalogs | Real products, prices, 3D models | Per supplier (adapter in `suppliers.integration`) | Phase 2+ |

Claude analyzes images but does not generate them, which is why photo redesign uses a second provider. To add one (Replicate, Stability, fal, Google), implement `ImageEditor` in `src/lib/ai/image/` and register it in `getImageEditor()`.

Claude requests go through the beta Messages endpoint with server-side refusal fallbacks (`fallbacks: "default"`) and a Zod schema (`RoomAnalysisSchema`) enforced via structured outputs.

## Data model (supabase/migrations/0001_init.sql)

- **Identity:** `profiles` (role: customer, consultant, contractor, admin, owner), `service_areas`
- **Company-managed pipeline:** `leads`, `appointments`, `proposals`
- **Projects:** `projects`, `project_members`, `measurements`, `photos`
- **AI:** `room_analyses`, `redesigns` (with `parent_redesign_id` for iterative edits), `recommendations`, `ai_usage`
- **Design:** `design_versions` (scene JSON), `design_comments`
- **Catalog:** `suppliers`, `catalog_products` (price plus `price_checked_at`, dimensions, `model_url`, variants)
- **Estimating & documents:** `regional_pricing`, `estimates`, `documents`
- **Marketplace:** `contractors`, `contractor_credentials`, `project_assignments`, `quotes`, `messages`, `payments`, `commissions`, `subscription_plans`, `disputes`
- **Platform:** `platform_settings` (e.g. `commission_rate`), `activity_log`

Storage paths: `project-media/<project_id>/{existing|inspiration|redesigns}/<uuid>`. Storage policies reuse `can_access_project`.

## Phase plan

| Phase | Scope | State |
|---|---|---|
| 1 | Foundation, auth, role-aware dashboard (homeowner readiness + next step + activity; owner/consultant lead pipeline, appointments, proposals; contractor status), projects list, settings, photo upload, AI room analysis, AI redesign (whole and area), before/after, versions | **Built** |
| 2 | Interactive 3D bathroom editor (select, move, rotate, resize within limits, add, delete, materials, finishes, undo/redo), catalog UI, design version saving, iPad consultation mode | **Studio built** at `/app/projects/[id]/studio`: fixture library, drag/snap/nudge, size and position in ft-in, room inspector with measurement sources, 3D/plan views, camera presets, undo/redo, versions saved to `design_versions`, live takeoff, preliminary estimate saved to `estimates` (recomputed server-side), Present mode for sitting with a client. Real product catalog next |
| 3 | Measurements → room geometry, 2D plans and elevations, takeoffs, cost estimation with regional rates, PDF package | Floor plan generator, estimator model, and scene takeoff (`src/lib/estimate/scene.ts`: areas, tile counts, line items from the 3D design) built |
| 4 | Contractor onboarding and verification, quotes, messaging, Stripe Connect, commissions; owner and field consultant dashboards, In-Home Design Mode, proposals | Schema in place |
| 5 | Other room categories in 3D, mobile scanning (LiDAR / RoomPlan), DXF/IFC export | Schema and exporter hooks planned |
