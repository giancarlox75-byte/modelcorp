# ModelCorp AI platform: marketing site

The public site for ModelCorp's AI business intelligence and execution platform. It is a separate app from the home-remodeling platform in the repository root: its own dependencies, its own Cloudflare Worker (`modelcorp-ai-platform`) and its own database.

```bash
npm install
cp .env.example .env.local
npm run dev        # http://localhost:3100
```

## What works, and what doesn't yet

| Part | State | To finish it |
|---|---|---|
| Pages, navigation, demo, pricing, control panel | Working | The demo is scripted and labelled as a simulation |
| Sign-up and sign-in (email link) | Built, not connected | Create a **new** Supabase project, set the two `SUPABASE` variables, and add `<site>/auth/callback` to its redirect URLs. Until then the forms are disabled and say so |
| Payments | Not built | Choosing a plan saves an interest on the account. No checkout exists |
| Business tools (accounting, email…) | Not built | The site says no connections are available |
| Analytics | Events fire, nothing listens | Set `NEXT_PUBLIC_GTM_ID`. Visitors are asked first |
| Contact address, social links | Hidden | Set the variables in `.env.example` |
| Privacy, terms, cookies | Drafts | Have a lawyer review them |

Don't reuse the remodeling app's Supabase project: its signup trigger turns each new user into a homeowner or contractor.

`NEXT_PUBLIC_` values are fixed when the site is built, so rebuild after changing them. Set `NEXT_PUBLIC_SITE_URL` before going live or search engines will be given localhost addresses.

## Where to change things

- `src/config/plans.ts`: prices, limits, comparison table, pricing questions
- `src/config/platform.ts`: products, agents, audiences and the status of each
- `src/config/findings.ts`, `scenarios.ts`: the sample business and the demo
- `src/config/nav.ts`, `site.ts`: menus, footer, company details, testimonials
- `src/app/globals.css`: colours, type and layout (tokens at the top)
- `src/lib/analytics.ts`: the list of events

## Checks

```bash
npm run typecheck
npm run build && npm start   # then, in another terminal:
npm run test:e2e
```

## Deploy

`npm run deploy` builds for Cloudflare Workers and publishes with Wrangler.
