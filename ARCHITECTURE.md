# modelcorp — Architecture

Model Corp. is an AI-powered design-build remodeling company. It sells and coordinates the whole renovation; licensed contractors build it as Model Corp.'s subcontractors (or, at launch, a partner general contractor acts as prime). The software runs that business: in-home consultation on an iPad or self-service design → photo analysis and AI redesign → interactive 3D studio → estimate and proposal → contractor management → per-project financials.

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
| Company-managed by default (`projects.channel`) | Model Corp. sells the project. Self-service homeowners use the same engine and request a proposal from Model Corp. `marketplace` remains in the enum for possible future use only. |
| Delivery arrangement per project (`project_financials.delivery_model`) | `partner_gc_prime` (a licensed GC holds the construction contract) or `modelcorp_prime`. Switching later needs no redesign. The app never assumes Model Corp. is licensed to do regulated work. |
| In-home consultation as the primary sales flow | `/app/consult` (staff) starts or books a visit; `/app/consult/[id]` is a full-screen iPad flow: customer → photos → verified measurements → design brief and budget → AI concepts → 3D studio → wrap-up. Every step saves to the project as it goes, so a visit can be resumed. The project is owned by the consultant and linked to the customer record (`lead_id`) until the homeowner has an account. |
| Catalog prices are dated and sourced, and only replace allowances when chosen | A product only prices an estimate line when a consultant picks it for a fixture or finish (`SceneObject.productId`, `SurfaceSpec.productId`). Lines show the price, unit and check date; prices over 90 days old are flagged. Unpriced products keep the planning allowance. Saved estimates re-read prices on the server and snapshot the ones used. |
| Financials in separate owner/admin-only tables | Homeowners can edit their own `projects` row, so price, cost and margin live in `project_financials`, `project_costs` and `project_ledger` with `is_finance()` RLS. Contractor quotes (Model Corp.'s costs) are hidden from homeowners. |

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

## Data model (supabase/migrations/0001–0020)

- **Identity:** `profiles` (role: customer, consultant, contractor, admin, owner), `service_areas`
- **Company-managed pipeline:** `leads`, `appointments` (status scheduled → in_progress → completed / cancelled / no_show; wrap-up `outcome`), `proposals`
- **Projects:** `projects` (with `brief` JSON: styles, changes, finish, palette, what to keep, timeline, notes; validated by `BriefSchema` in `src/lib/consult/brief.ts`), `project_members`, `measurements`, `photos`
- **AI:** `room_analyses`, `redesigns` (with `parent_redesign_id` for iterative edits), `recommendations`, `ai_usage`
- **Design:** `design_versions` (scene JSON), `design_comments`
- **Catalog:** `suppliers` (staff-only: rep, account number, notes), `catalog_products` (real products entered by the owner/admin; a price requires `price_checked_at`, a unit and a `price_source`; `studio_kind` or `surface_material` links a product to a 3D studio fixture or finish; box prices need `coverage_sqft`; products are archived, never deleted). No products are seeded.
- **Estimating & documents:** `regional_pricing`, `estimates`, `documents`
- **Contractors:** `contractors` (staff-managed companies; login optional; trades; `is_general_contractor`), `contractor_credentials`, `project_assignments`, `quotes`, `messages`
- **Project financials (owner/admin only):** `project_financials` (delivery model, prime contractor, contract price, signed date; one row per project, created by trigger), `project_costs` (category, contractor or vendor, budget vs committed, status estimated → committed → invoiced → paid / void), `project_ledger` (money in from the customer, money out to contractors and vendors; scheduled / completed / cancelled), view `project_profitability` (projected cost = committed else budget; gross profit; margin; customer balance; owed to vendors)
- **Modernization (0020):** `service_categories` (admin-editable list used by leads, projects, equipment and reports), `smartliving_packages` (website packages with illustrative ranges), `project_equipment` (installed systems: model, serial, status, installer, warranty, manual, maintenance, protocols; costs staff-only), `home_assessments` + `assessment_recommendations` (Home Intelligence Assessment with a private report token), new columns on `leads` (`inquiry`, `service_categories`, `smart_home`, `photo_paths`), `projects.service_categories`, catalog compatibility fields, `project_costs.equipment_id`
- **Reserved for later:** `payments`, `commissions`, `subscription_plans`, `disputes`
- **Platform:** `platform_settings` (e.g. `commission_rate`), `activity_log`

Storage paths: `project-media/<project_id>/{existing|inspiration|redesigns}/<uuid>`. Storage policies reuse `can_access_project`.

## Phase plan

| Phase | Scope | State |
|---|---|---|
| 1 | Foundation, auth, role-aware dashboard (homeowner readiness + next step + activity; owner/consultant lead pipeline, appointments, proposals; contractor status), projects list, settings, photo upload, AI room analysis, AI redesign (whole and area), before/after, versions | **Built** |
| 2 | Interactive 3D bathroom editor (select, move, rotate, resize within limits, add, delete, materials, finishes, undo/redo), catalog UI, design version saving, iPad consultation mode | **Guided iPad consultation built** (`/app/consult`, `/app/consult/[id]`: start now or book, customer details, photos, verified measurements, design brief and budget, brief-driven AI concept prompts, studio with return link, wrap-up checklist and notes; completing moves the lead to consult done and the project to designing). **Studio built** at `/app/projects/[id]/studio`: fixture library, drag/snap/nudge, size and position in ft-in, room inspector with measurement sources, 3D/plan views, camera presets, undo/redo, versions saved to `design_versions`, live takeoff, preliminary estimate saved to `estimates` (recomputed server-side), Present mode for sitting with a client. **Catalog built** (`/app/catalog`: products and suppliers, dated prices, 3D studio links; the studio offers matching catalog products per fixture, floor and wet wall, and the estimate uses their prices) |
| 3 | Measurements → room geometry, 2D plans and elevations, takeoffs, cost estimation with regional rates, PDF package | Floor plan generator, estimator model, and scene takeoff (`src/lib/estimate/scene.ts`: areas, tile counts, line items from the 3D design) built |
| 4 | Contractor management and portal, bid requests and comparison, scheduling, progress tracking, change orders, customer approvals, financial management | **Started:** contractor directory (`/app/contractors`), bid requests and quote comparison (`/app/projects/[id]/bids`, `/app/bids`), per-project financials (`/app/projects/[id]/financials`: contract and delivery arrangement, costs, payments ledger, profitability), owner dashboard revenue and gross profit |
| 5 | Other room categories in 3D, mobile scanning (LiDAR / RoomPlan), DXF/IFC export | Schema and exporter hooks planned |


## Public website and lead capture (0006)

- Marketing pages live in the `src/app/(site)` route group: home, `/remodeling/[slug]` (kitchens, bathrooms, basements, living spaces; content in `src/lib/services.ts`), `/how-it-works`, `/financing`, `/faq`, `/book`, `/contractors`, `/privacy`, `/terms`, plus `sitemap.xml`, `robots.txt` and a generated Open Graph image.
- Business details come only from `NEXT_PUBLIC_*` env vars (`src/lib/site.ts`). Unset fields are hidden, never filled with placeholders. JSON-LD uses only configured fields.
- `/book` posts to a server action that calls `submit_lead(jsonb)`, a security-definer function granted to `anon`. It validates input, requires contact consent, folds repeats from the same phone/email within 24h into one lead, caps website volume at 200/hour, and matches a service area by ZIP prefix. Visitors cannot read leads. A honeypot field and a minimum fill time drop bots.
- Ad attribution: `Attribution` stores first-touch UTM tags, gclid/fbclid, landing page and referrer in localStorage (a new paid click replaces it). They're submitted with the form and stored on the lead. A successful booking pushes `consultation_requested` to the GTM dataLayer when `NEXT_PUBLIC_GTM_ID` is set.
- Staff work leads at `/app/leads`: status, owner, notes, channel attribution, schedule a visit or start a consultation from the lead.

## 3D studio: every room type (0007)

- Kitchens, living rooms, bedrooms and basements use the same `DesignScene` model as bathrooms. New object kinds: cabinets (base, sink, wall, tall), island, range, wall oven, fridge, dishwasher, hood, built-ins (bookcase, media wall, fireplace, closet system, wet bar), recessed lights, and staging furniture.
- Starter layouts per room (`starterScene` in `src/lib/design/presets.ts`) are fitted to the measured room by `sceneForRoom(w, d, h, type)`; items that can't fit are dropped. The library is per room (`fixturesFor`).
- Models live in `src/components/three/RoomFixtures.tsx`. Countertop and door style are object props applied room-wide from the inspector.
- Estimates for non-bathrooms (`estimateRoom` in `src/lib/estimate/scene.ts`): cabinets by linear foot, countertops by square foot, backsplash from the counter run, appliance allowances, built-ins, basement framing/insulation/drywall, plumbing and electrical by room. Furniture (`DECOR_KINDS`) is staging and never priced. Catalog products can link to the new kinds, priced each or per linear foot.

## Proposals and e-signature (0008)

- Staff build a proposal at `/app/projects/[id]/proposal`. The price sections come from the latest saved estimate × a markup (default 25%). Staff can edit lines, sections, scope, exclusions, assumptions, payment schedule (default 10/40/40/10), who performs the work, terms and the valid-until date. The cost basis and margin show only to staff, and are stored on the row (`cost_basis_cents`, `markup_pct`), never in `content`.
- One draft per project. Sending gives it a random 64-hex `public_token`, marks earlier open revisions `revised`, moves the project to `quoted` and the lead to `proposal_sent`. Editing after sending starts a new revision from the last one. A signed proposal locks the project; later changes are change orders.
- The customer opens `/p/[token]` (no account, `noindex`). It is printable and saves as a PDF from the browser. They sign with a typed name, a drawn signature (an SVG path) and consent, or decline with an optional reason. `proposal_by_token`, `sign_proposal` and `decline_proposal` are security-definer functions granted to `anon`. They expose only that one proposal (never drafts) and refuse expired, replaced or already-decided proposals.
- Signing records the name, email, signature, time, IP and user agent. It also sets the contract price on `project_financials`, books the payment schedule into `project_ledger` as scheduled receipts (the last milestone absorbs rounding), moves the project to `contracted` and marks the lead won.
- The `proposals` table is staff-only. Signed-in customers read `proposal_customer_view`, which leaves out cost and markup and hides everything from contractors. Lists: `/app/proposals` for staff (pipeline totals and win rate) and for customers.
- Not yet: emailing the link automatically (needs an email provider). For now, staff copy the link or open a pre-filled email or text from the builder.

## Messages (0009)

- Each project has a **homeowner thread** (homeowner ↔ team) and a **private thread per contractor** (contractor ↔ team). `can_access_thread(project, channel, contractor)` enforces this: staff see everything; a homeowner never sees contractor threads; a contractor sees only their own thread, on projects they're assigned to (not declined). Senders can't be spoofed (`sender_id = auth.uid()`), and messages can't be edited. Only owners and admins can delete one.
- `my_threads()` returns the inbox (last message and per-user unread count from `message_reads`). `thread_messages()` returns a thread with sender names, since homeowners can't read staff profiles. `mark_thread_read()` runs when a thread is opened or a reply is sent.
- `/app/messages` shows the inbox and thread. Projects have Message buttons for the homeowner and each assigned contractor. The sidebar shows the unread total. New messages arrive live through Supabase Realtime (`messages` is in the `supabase_realtime` publication); the page also refreshes on tab focus.
- Not yet: email or text alerts for new messages (needs an email/SMS provider).

## Contractor bids (0010)

- Staff invite contractors from `/app/projects/[id]/bids`. Each invite has a written scope (prefilled from the estimate with quantities only, no rates or prices) and a due date. `/app/bids` lists every bid request.
- A contractor with a login works from `/app/bids` and `/app/bids/[id]`. The packet (`bid_packet()`) has the scope, measurements, floor plan, fixtures and quantities from the latest 3D design. It never includes the estimate, the customer's price or contact details. The address appears once they agree to bid. They accept or decline, then submit an itemized quote by trade, with start date, duration, validity, exclusions and whether measurements were verified. They can revise (the revision number goes up) or withdraw.
- Contractors can only read their own quotes and can't write to the table directly. All changes go through `submit_quote`, `withdraw_quote` and `respond_bid_invite`, so a contractor can't award themselves or touch another company's bid. Staff can record a quote that came by email or on paper (`record_quote`) for contractors without a login.
- The comparison shows each quote against the cost estimate, and the margin against the customer's proposed or signed price. `award_quote` marks the quote awarded and the contractor active. It optionally marks the other quotes not selected, adds a committed cost line to `project_costs` (general contractor or subcontractor labor) and, for a general contractor, sets the project's prime contractor.
- Contractors don't use the project list; `/app/projects` sends them to Bids and jobs. Photos aren't in the packet yet, because storage access is tied to project access.

## The partner contractor holds the contract (0011)

The default arrangement (`delivery_model = partner_gc_prime`) works like this:

- The homeowner's agreement is with a licensed, verified general contractor, and the homeowner pays the contractor. Model Corp. designs, sells and coordinates the job, and the contractor pays Model Corp. a fee (default 15% of the customer price, in `platform_settings.default_fee_pct`).
- Order of work: design → bids → proposal. In the proposal builder, choose the contractor's quote. Each line is grossed up so the contractor nets exactly their quote and the difference is Model Corp.'s fee (`sectionsFromQuote`). The fee shows to staff only, but the terms say Model Corp. is paid by the contractor out of the price.
- Sending requires all of the following:
  - the contractor is a verified general contractor
  - a license number is on file
  - their insurance on file hasn't expired
  - a contractor price is set and is not above the customer price
  - staff confirm the contractor approved the proposal; any price change clears that confirmation
- When sent, the contractor's name, license, contact details and insurance carrier are snapshotted into the proposal. The proposal reads "Proposal and agreement", names the contractor, and says payments are made to them.
- Signing sets the contract price, contractor price, fee and prime contractor on `project_financials`. It books Model Corp.'s fee as a scheduled `fee` receipt from the contractor, not the homeowner's payments. It also marks the quote accepted and the contractor active. The contractor sees "View signed agreement" on their job.
- Awarding a general contractor's quote under this arrangement is not a Model Corp. cost. `project_profitability.revenue_cents` is the fee in this arrangement and the contract price when Model Corp. holds the contract. Margin and "still owed" use it, and so does the owner dashboard.
- Contractors carry their license number and state, insurance carrier and expiry, and address. A general contractor can't be marked verified without a license number.

## Rate card (0012)

The estimator's planning rates live in `src/lib/estimate/scene.ts` as built-in defaults. The owner can
override any of them at **Settings → Rate card** (`/app/settings/rates`); overrides are stored as
`platform_settings('rate_card') = { rates: { "table.key": n }, reviewed_on, note }` and read with
`get_rate_card()`. The studio (client preview) and `saveEstimate` (server, authoritative) both pass the
overrides to `estimateFromScene`, which calls `applyRates()` first. These are planning numbers for the
first conversation; the customer's contract price comes from the partner contractor's quote plus the fee.

## Paint library (0013)

`paint_colors` holds real brand colors (brand, code, name, hex, LRV, source URL), entered by the owner or an
admin at **Catalog → Paint colors** from the manufacturer's own color page. Active colors appear in the studio's
wall-paint picker next to the generic palette. A wall using a brand color stores `walls.paint = { brand, code, name }`
in the scene, so the design record, estimate line and assistant all name the exact color.

## AI design assistant

`POST /api/projects/[id]/assistant` (src/lib/ai/assistant.ts) runs Claude with tools that edit the scene:
paint, floor, accent surface, radiant heat, room size, add/remove/update objects, whole-room finish changes and
`get_estimate`. Every tool goes through `src/lib/design/edits.ts`, which applies the same size limits and room
bounds as the editor, and the result is validated with `DesignSceneSchema` before it returns. The studio's
"Ask the designer" panel takes text or voice (browser Web Speech API) and can read replies aloud; changes land
as one undoable step. Needs `ANTHROPIC_API_KEY`; the model is `ANTHROPIC_MODEL` (default claude-opus-5-5).
Usage is recorded in `ai_usage` (insert policy added in 0014).

## Jobsite operations (0015)

Contractors see only projects they are assigned to (`works_on_project`). Pages: `/app/jobs` and `/app/jobs/[id]` for contractors (mobile-first), `/app/projects/[id]/jobsite` for staff, `/app/projects/[id]/changes` for the homeowner, `/app/notifications` for everyone.

- **Tasks** (`project_tasks`): Not started → Assigned → In progress / Blocked → Awaiting inspection → Completed → Approved. Contractors move their own tasks through `contractor_update_task`; a blocked task needs a note. Completed is never approval: only staff approve, through `review_task`, and a trigger stamps who and when.
- **Daily reports** (`daily_reports`): one per contractor per day; drafts are editable; `submit_daily_report` locks the report and flags problems, delays and safety concerns to staff.
- **Change orders** (`change_orders`, read-only through RLS): contractors submit their cost (labor, materials, schedule days) and never set the price. Staff can mark one under review; only the owner or an admin approves or rejects and sets the customer price. If the homeowner must approve, nothing is booked until they sign (`customer_decide_change_order`); then `book_change_order` raises the contract price and books the money (partner model: the margin goes into Model Corp.'s fee; prime model: a ledger entry plus a committed cost). Homeowners see change orders without costs (`customer_change_orders`).
- **Contractor invoices** (`contractor_invoices`): submitted with backup; the owner or an admin approves, rejects, marks paid or voids. Under the prime model, approval schedules a payout in the ledger and payment completes it. `contractor_money` gives each contractor its agreed price, approved changes, invoiced, paid and remaining balance.
- **Notifications**: written only by internal security-definer functions (`notify*`, not executable by clients); shown with a badge in the sidebar.
- **Photos**: contractors upload to `project-media/<project>/site/<their user id>/`; RPCs reject any other path.

## Homeowner portal (0016)

`/app/projects/[id]/progress` is one page with six tabs. Staff and the homeowner see the same page; staff get the editing controls. Contractors are sent to their job page instead.

- **Timeline** (`project_milestones`): staff add milestones (or the standard set) and choose which ones the homeowner sees (`visible_to_customer`). Marking one done notifies the homeowner.
- **Updates** (`project_updates`): progress posts with photo galleries; shared posts notify the homeowner.
- **Design**: staff send a saved design for approval (`request_design_approval`). The homeowner approves it or asks for changes (`decide_design`), with a typed name; `design_approvals` records who and when. Approval sets `projects.approved_version_id`.
- **Payments** (`customer_payments`): contract total, approved change orders, and the payment schedule from the ledger (receipts only, never costs or fees). When the partner contractor holds the contract, the homeowner pays them directly, so only the totals are shown. No card data is entered or stored anywhere.
- **Walkthrough and warranty**: the homeowner or staff add punch-list items once work is underway (`walkthrough_items`). Staff mark items fixed, the homeowner accepts or reopens each one, and signs off when all are accepted (`project_signoffs`). Warranty requests (`warranty_requests`) open once the project is complete; staff update the status and the homeowner is notified.
- **Documents**: `documents.visibility` is internal, customer, contractors or everyone. Files live under `<project>/docs/`; storage policies only let a homeowner or contractor read a file there if its documents row is shared with them, and only staff can upload or delete.

The customer dashboard shows a "Needs your decision" list (designs to approve, change orders to review, fixed walkthrough items), upcoming milestones and recent updates.

## Admin: CRM, project details, contractor management (0017)

- **Statuses.** Leads: New lead, Contacted, Consultation scheduled, Design in progress, Estimate sent (`proposal_sent`), Negotiation, Contract signed (`won`), Lost; `consult_done` stays for older records. Projects: Lead, Draft, Consultation, Design, Design approved, Estimating, Awaiting approval (`quoted`), Contracted, Scheduled, In progress, On hold, Final inspection, Completed, Cancelled. Labels live in `src/lib/leads/status.ts` and `src/lib/projects/types.ts`.
- **Project details.** `projects.manager_id`, `start_on`, `target_end_on`, `completed_on` (set automatically on completion). Staff edit them, plus status and budget, on the project page; progress is the share of milestones done. The project manager gets project access and staff notifications.
- **CRM.** `/app/leads/[id]` is the customer profile: contact and property, pipeline status and owner, projects, and one history merging logged interactions (`crm_interactions`: calls, emails, texts, meetings, site visits, inquiries, notes, with follow-up dates), appointments, project starts and project messages. Staff can add customers by hand.
- **Contractors.** `/app/contractors/[id]` shows documents, verification, portal access, projects, performance (approved tasks, on-time share, overdue tasks, daily reports) and payment history. Rules enforced in the database:
  - only the owner or an admin can change a contractor's status or review documents;
  - a document can be marked reviewed only after it's uploaded, and any change by the contractor sends it back for review (staff are notified);
  - verifying requires reviewed, unexpired insurance, plus a reviewed license for general contractors, licensed trades (plumbing, electrical, HVAC, roofing) or when a license number is on file;
  - once verified, a contractor can't edit its own license or insurance details.
  Internal notes moved to `contractor_notes` (staff only); the contractor can read its own `contractors` row, so notes there were visible to them.
- **Invitations.** Staff create a link (`contractor_invites`, 14 days) for an existing record or a new company. `/join/[token]` lets the contractor create a login (the invite is claimed during sign-up) or sign in and accept. Contractors who sign up without one apply at `/app/profile` and upload their documents there.

## Admin: calendar, messages, proposals, reports, documents (0018–0019)

- **Calendar** (`/app/calendar`, month / week / day). `appointments` are calendar events: kind (consultation, site measure, property inspection, contractor visit, construction start, install, delivery, milestone, permit inspection, final walkthrough, meeting, other), title, project, team member (`assigned_to`), contractor, all-day, location, notes, and whether the homeowner sees it. Times are entered and shown in the browser's timezone. Saving checks `calendar_conflicts()`: overlapping events for the same team member or contractor, and contractor days off (`contractor_unavailability`); staff can save anyway. A new contractor on an event, a reschedule or a cancellation notifies the contractor and (if visible) the homeowner; notification text gives the time in UTC. Contractors see their own events under "Schedule" and mark their own days off. Project milestones show on the calendar.
- **Messages.** Each project has an internal thread (channel `internal`) only staff can read, alongside the homeowner and contractor threads. Messages can carry photos and files (`messages.attachment_paths`, checked by `valid_message_paths()`; files live in `project-media` under `<project>/msg/<sender>/`, or `<project>/docs/internal-msg/` for internal threads, which only staff can read). Each thread shows who has read the latest message (`thread_read_by()`).
- **Proposals.** Sections can be marked taxable; a sales tax rate and a discount (with a reason) are optional. The total is subtotal − discount + tax on the taxable share after discount (`breakdown()` in `src/lib/proposals/types.ts`); the stored total and the payment schedule use it. Sales tax is excluded from Model Corp.'s fee on partner contracts. From the private link the homeowner can sign, decline, or request changes (`request_proposal_changes()`), which notifies staff and shows on the proposal page; the proposal stays open.
- **Walkthrough sign-off** takes an optional 1–5 rating, used by the satisfaction report.
- **Reports** (`/app/reports`, owner and admin): revenue by month (contracted vs cash), revenue by project, expenses by project, gross profit (projected and actual cash), contractor performance, completion times, delayed projects, lead conversion (by month and source), customer satisfaction. Each exports as CSV (`/app/reports/export`). All figures come from records; empty tables mean no records yet.
- **Overview dashboard** (staff): attention required (delayed projects, overdue and blocked tasks, contractor issues, customers waiting on us, change orders awaiting approval, invoices and overdue customer payments, upcoming deadlines), project / customer / contractor counts, and for the owner and admins: customer payments outstanding, contractor payments pending, expenses, estimated profit and a six-month revenue chart, plus recent activity.
- **Documents** (`/app/documents`, staff): every project's documents with filters by project, type, visibility and search; upload to any project and change who can see each file.

## AI project brief

Staff can ask for a brief on any project (project page → "AI project brief"). The server builds a text snapshot of the project's records (status and dates, milestones, tasks, recent daily reports, change orders, invoices, punch list, warranty, calendar; financials only for the owner and admins) and Claude returns a health rating, summary, risks, recommended next steps, what isn't recorded, and a draft homeowner update (`src/lib/ai/project-brief.ts`). It is advisory: it reads, writes text, and changes nothing. The draft update is never sent; staff edit and post it themselves. Usage is logged to `ai_usage` (operation `project_brief`). Needs `ANTHROPIC_API_KEY`.


## ModelCorp expansion: SmartLiving, equipment, assessments (0020)

**Positioning.** The website leads with the tagline *Smarter Homes. Better Living. Lasting Value.* and three service lines: remodeling, ModelCorp SmartLiving (`/smartliving`) and home energy & efficiency (`/energy`), plus the Home Intelligence Assessment (`/assessment`). Brand copy lives in `src/lib/brand.ts`; it makes no claims about history, volume, savings, returns or resale value, and states that regulated work is performed by appropriately licensed professionals.

**Service categories.** `service_categories` is the single list (Remodeling, Smart Home Technology, Home Security, Energy Management, Home Modernization, Electrical Upgrades, HVAC & Climate, Other), editable at `/app/settings/services`. A trigger (`categories_guard`) dedupes and rejects unknown keys on `projects` and `leads`.

**SmartLiving inquiries are leads.** The public booking form and the portal's `/app/request` call `submit_lead()` with `inquiry`, `service_categories` and a whitelisted `smart_home` object (features, platform, existing devices, package, home age). Signed-in customers' leads are linked to their account; photos are accepted only from their own `project-media/inquiries/<uid>/` folder. Leads show the request type, SmartLiving details and photos (signed URLs).

**Packages.** `smartliving_packages` (Essentials, Plus, Complete seeded with the owner's ranges) render on `/smartliving` with the disclaimer that ranges are illustrative and confirmed after an assessment. The page hides the packages section when none are available.

**Equipment.** `/app/projects/[id]/equipment`: staff record equipment (manually or from the catalog), status planned → ordered → delivered → installed, serials, installer, warranty, manual (https only), maintenance, protocols and installation instructions. Unit and installation costs are owner/admin only and post once to `project_costs` (categories `equipment` and `subcontractor_labor`, linked by `equipment_id`), so they flow into `project_profitability` and Reports → Profit by service. Customers and contractors read equipment through `project_equipment_list()`, which never returns costs; instructions are shown to staff and the assigned contractor only. Contractors record installs with `contractor_record_install()` (no price or scope changes).

**Estimating.** Proposal items gain an optional `kind` (equipment, materials, labor, installation, subcontractor, delivery, permits, fees, other), `qty` × `unit_cents` (recomputed on the server) and `optional` (shown as optional upgrades, excluded from the total). A SmartLiving package can be added as a section of lines to price. Remodeling and SmartLiving can be combined in one proposal; versioning, approval and the ledger are unchanged.

**Contractor specialties.** Trades gain smart_home, low_voltage, security, solar_battery, lighting, networking. Bid invitations filter by specialty and list contractors that match the project's services first (`CATEGORY_TRADES`).

**Home Intelligence Assessment.** `/app/assessments`: start from a lead or project, record findings per area (rating + notes), add recommendations (area, recommended/optional, priority, cost range, specialist, energy note; a rebate requires a source link, enforced by a check constraint). Sending generates a private link `/a/<token>`; the customer marks items interested / not now (`respond_assessment()`), staff are notified, and "Convert to proposal" creates a draft proposal (and a project from the lead if needed) priced at the top of each range for staff to refine.

**Customer home record.** `/app/home` (from `customer_home_record()`) lists only real records: the customer's projects, installed equipment with warranties and manuals, and warranty requests.

## Future-ready foundation (not built as working features)

These are deliberately **not** presented as features. The data model leaves room for them; each needs credentials, partner agreements or hardware before it can be real.

| Future capability | Foundation already in place | What it still needs |
|---|---|---|
| Connected home dashboard (live device status) | `project_equipment` with protocols, platform and location per device; `catalog_products.ecosystems` | A device integration per platform (e.g. a Home Assistant instance the homeowner authorizes, or vendor cloud APIs with OAuth), a token store per home, and the homeowner's consent. No device data is read today. |
| Energy insights from smart panels | Equipment rows for panels and monitors; `energy` service category | A vendor API agreement and per-home authorization; savings would still be shown only with stated assumptions. |
| AI home assistant | The AI project brief pattern (`src/lib/ai/project-brief.ts`): read-only snapshot → Claude → advisory text | A homeowner-facing prompt over the home record and equipment manuals, with the same rule: advisory, never acts on devices. |
| Digital home record / maintenance reminders | `customer_home_record()`, warranty expiry dates, maintenance notes | Scheduled reminders need an email/SMS provider (Resend or similar) and the homeowner's opt-in. |
| Rebate lookup | `rebate_note` + required `rebate_source_url` | A maintained, sourced rebate dataset; until then staff enter only verified programs. |

Platform names (Apple Home, Google Home, Alexa, SmartThings, Home Assistant, Matter) are stored as compatibility facts from manufacturer specifications; the app does not connect to any of them.
