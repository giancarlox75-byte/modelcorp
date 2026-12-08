# Deploying to Cloudflare

The app runs on Cloudflare Workers through the OpenNext adapter (`@opennextjs/cloudflare`).
`wrangler.jsonc` and `open-next.config.ts` are already in the repo.

## 1. Connect the repository (Workers Builds)

Cloudflare dashboard → **Workers & Pages → Create → Import a repository** → pick this GitHub repo.

| Setting | Value |
|---|---|
| Production branch | the branch you deploy (merge `claude/kind-hamilton-65e5nj` into it first) |
| Build command | `npx opennextjs-cloudflare build` |
| Deploy command | `npx opennextjs-cloudflare deploy` |
| Root directory | `/` |

Use **Workers**, not the older Pages "Next.js" preset: that preset does not run server actions or API routes.

To change these later: the Worker → **Settings → Build → Build configuration** (edit), then **Retry build**.

> **Deploy fails in a few seconds right after "Installing"?** The build command is empty or the deploy
> command is plain `npx wrangler deploy`. Nothing built `.open-next/worker.js`, so there is nothing to
> upload. Set the build and deploy commands exactly as in the table above.

## 2. Environment variables

Add each of these twice: under **Build → Variables** (the `NEXT_PUBLIC_` ones are baked into the
browser bundle at build time) and under the Worker's **Settings → Variables and Secrets** (read at run time).
Store keys as **Secret**.

| Name | Required | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase → Project settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | same page (the public anon key) |
| `NEXT_PUBLIC_SITE_URL` | yes | your live address, e.g. `https://yourdomain.com` (proposal links use it) |
| `ANTHROPIC_API_KEY` | for AI | turns on photo analysis and the studio design assistant (Secret) |
| `ANTHROPIC_MODEL` | no | defaults to `claude-opus-5-5` |
| `OPENAI_API_KEY`, `IMAGE_PROVIDER` | for redesign images | (Secret) |
| `NEXT_PUBLIC_BUSINESS_*`, `NEXT_PUBLIC_LICENSE_LINE`, `NEXT_PUBLIC_GTM_ID` | before advertising | the real business details shown on the site |

Leave `SUPABASE_SERVICE_ROLE_KEY` off unless a feature needs it; the app uses row-level security with the user's session.

## 3. Database migrations

Supabase → **SQL Editor**: run every file in `supabase/migrations/` in order, `0001_init.sql` through
`0019_proposal_changes.sql`. Cloudflare does not run them. Each new migration added later must be run
once, before or right after the deploy that needs it.

## 4. Supabase settings

Supabase → **Authentication → URL configuration**: set **Site URL** to your live address and add
`https://yourdomain.com/**` to **Redirect URLs**, or sign-up confirmation emails will point at localhost.

## 5. Check it

After the first deploy, open the site, create an account, start a project, open the 3D studio and click
**Ask the designer**. If it says the assistant isn't connected, `ANTHROPIC_API_KEY` is missing from the
Worker's run-time variables. If sign-in or every page fails, the `NEXT_PUBLIC_SUPABASE_*` variables were
missing from the **build** variables (they are baked in at build time): add them and retry the build.

## Local preview of the Worker

```bash
npm run preview
```

The bundle is about 2.8 MB gzipped, under the 3 MB Workers free-plan limit. If it grows past that, the
Workers Paid plan raises the limit to 10 MB.
