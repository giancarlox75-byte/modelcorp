# ModelCorp AI platform

A self-service AI platform: one chat that researches, plans, writes and does approved work in the apps a customer connects. This folder holds the public site and the product (`/app`). It is separate from the home-remodeling platform in the repository root: its own dependencies, its own Cloudflare Worker (`modelcorp-ai-platform`) and its own database.

```bash
npm install
cp .env.example .env.local
npm run dev        # http://localhost:3100
```

With no settings filled in, the site works and the forms say accounts aren't open yet.

## Open for business

Do these in order. Each one switches on as soon as its settings are present.

1. **Database.** Create a *new* Supabase project. Run `supabase/migrations/0001_platform.sql` then `0002_business.sql`, `0003_selling.sql`, `0004_try.sql`, `0005_checkup.sql`, `0006_apps.sql`, `0007_growth.sql`, `0008_products.sql`, `0009_assistant.sql`, `0010_measure.sql` and `0011_front_desk.sql` in its SQL editor, in that order. The second also makes the private storage space for files. Keep *Confirm email* switched on: people sign in with an emailed link, and sessions made with a password are refused. Under Authentication, set the site address and add `<site>/auth/callback` to the redirect URLs. Connect your own email sender (SMTP) there: Supabase's built-in one only sends a few messages an hour. In the *Magic link* and *Confirm signup* email templates, also show the code with `{{ .Token }}`, for people who read the email on another device.
   **Continue with Google** (optional): in Google Cloud, create a separate OAuth web client whose redirect address is the callback URL Supabase shows under Authentication, Providers, Google. Paste its id and secret there, then set `NEXT_PUBLIC_GOOGLE_SIGNIN=true` and rebuild. It only asks for name and email, so it doesn't need the review that Gmail access does.
2. **AI.** Add an Anthropic API key, and set a monthly spending limit in the Anthropic console. Add OpenAI or Gemini as a backup if you like; customers can then choose them in the chat. Once you've tried them, list them in `NEXT_PUBLIC_MODELS` so the site says so. The default Claude model requires the provider's standard 30-day data retention.
   Visitors can send three messages on the home page before opening an account. That costs you money, so it stops for the day at `TRY_DAILY_DOLLARS` (5 if blank). `/app/admin` shows how many tried it and how many opened an account.
3. **Billing.** In Stripe, create the Pro and Business products with a monthly and an annual price each, matching `src/config/plans.ts`. Point a webhook at `<site>/api/stripe` for `customer.subscription.created`, `.updated` and `.deleted`. In the customer portal settings, allow switching between the four prices and cancelling at the end of the period.
4. **Google.** Create an OAuth web client with the redirect address `<site>/app/connections/callback`, and enable the Gmail and Calendar APIs. Reading Gmail is a restricted permission: until Google has verified the app, which includes a yearly outside security assessment, only test users you list (up to 100) can connect.
5. **Routines, repeat invoices, follow-ups and booking reminders.** Set `CRON_SECRET`, then have something call the scheduler every five minutes. In Supabase, enable `pg_cron` and `pg_net` and run:

   ```sql
   select cron.schedule('routines', '*/5 * * * *', $$
     select net.http_post(url := 'https://YOUR-SITE/api/cron',
       headers := '{"Authorization": "Bearer YOUR-CRON-SECRET"}'::jsonb)
   $$);
   ```

6. **Emails to customers of ModelCorp.** Optional. Make a [Resend](https://resend.com) account, confirm your domain, and set `RESEND_API_KEY` and `EMAIL_FROM`. Owners then hear about website inquiries, bookings, card payments, accepted quotes and finished routines, people who book get a confirmation and a reminder, and invited teammates get their link. This also opens automatic follow-ups for paid plans: repeat invoices sent by themselves, late invoice reminders and review requests. They go to your customers' customers from your domain, at most 200 a day for each account, so watch your sender reputation in Resend.
   **Text reminders** (optional): make a [Twilio](https://www.twilio.com) account and set the four `TWILIO_` values. In the United States you must register your texts first (A2P 10DLC, or verify a toll-free number). Each text's price comes out of the customer's credits.
7. **Card payments on customers' invoices.** Optional. In Stripe, switch on *Connect* and complete its platform profile (you're a platform whose users collect payments directly, and Stripe carries the losses). Add a second webhook to `<site>/api/stripe` that listens to events on *connected accounts*: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `account.updated`, `account.application.deauthorized`, `charge.refunded` and `charge.dispute.created`. Put its secret in `STRIPE_CONNECT_WEBHOOK_SECRET`. ModelCorp takes no fee and never holds the money. Try it in Stripe's test mode first.
8. **Customers' own domains.** Optional. In Cloudflare, enable *Custom hostnames* (Cloudflare for SaaS) on your own zone and set a fallback origin. Add the route `*/*` for this Worker on that zone, so requests for customers' domains reach it. Create an API token that can edit *SSL and Certificates* for that zone only. Then set `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ZONE_ID` and `CUSTOM_DOMAIN_TARGET`, the name customers point their domain at. Cloudflare may charge for more than its included number of hostnames.
9. **Pictures.** Optional. Set `OPENAI_API_KEY`, `IMAGE_MODEL` and `IMAGE_PRICE` to let the AI make pictures, then remove them from "Planned" under Model Studio in `src/config/platform.ts`.
10. **Yourself.** Put your address in `ADMIN_EMAILS`, sign in, and open `/app/admin` for revenue, usage, AI costs, errors, feedback and what's still switched off.
11. **Try each connection** in `src/config/connectors.ts` with a real account. They were tested against stand-ins only. Remove any that fail. Some services must approve an app like this one first.
12. **Have a lawyer read** the terms, privacy and cookie pages, then `npm run deploy`.

`NEXT_PUBLIC_` values are fixed when the site is built. For the live site they are in `live.env`: change them there and push, and Cloudflare rebuilds. Everything else goes under *Variables and Secrets* in Cloudflare.

Cloudflare builds from GitHub with root directory `ai-platform`, build command `npm run cf:build` and deploy command `npx wrangler deploy`.

### More apps

Shopify, QuickBooks, Microsoft 365, Google Drive, Google Analytics, HubSpot, Slack and Meta Ads each need an app that you register with that company. For each one:

1. Register the app. Its redirect address is always `<site>/app/connections/callback`.
2. Put its id and secret in Cloudflare (names in `.env.example`).
3. Sign in as an admin, connect it on the Connections page, and ask for something real.
4. Add its name to `NEXT_PUBLIC_APPS` and rebuild. Customers can now connect it, and the site stops listing it as planned.

| App | Where to register | Good to know |
| --- | --- | --- |
| Shopify | Shopify's developer dashboard | Permissions: `read_orders`, `read_products`, `read_customers`. Orders older than 60 days need `read_all_orders`, which Shopify grants on request. Names and emails need its protected customer data approval. Send the three privacy webhooks to `<site>/api/shopify`; requests appear on the admin page. Shopify reviews apps that other stores install. |
| QuickBooks | Intuit's developer site | Development keys only reach a sample company: set `QUICKBOOKS_SANDBOX=true`. Production keys need Intuit's app assessment. The permission allows changes, but ModelCorp only reads. |
| Microsoft 365 | Microsoft Entra, App registrations | Choose accounts in any organisation and personal accounts. Delegated Graph permissions: Mail.Read, Mail.ReadWrite, Mail.Send, Calendars.Read, Calendars.ReadWrite, Files.Read, offline_access. Some companies only allow verified publishers. The secret expires, so note the date. |
| Google Drive, Google Analytics | The same Google client as Gmail | Enable the Drive API, or the Analytics Admin and Data APIs. Drive's read permission is restricted, like Gmail's. |
| HubSpot | HubSpot, Development, MCP Auth Apps | Check that a second HubSpot account can connect before you open it. |
| Slack | Slack's app settings | Slack only allows its connector for apps published in its Marketplace, or used inside your own workspace. |
| Meta Ads | Meta for Developers | Needs the ads MCP use case, and the redirect address under Facebook Login for Business. |

monday.com needs nothing from you, but the customer's own admin may have to allow it.


## What to know about running it

- **Costs are capped by credits.** One credit pays for one US cent of AI. A free account can cost up to about $1 a month, Pro up to $15 and Business up to $50, before hosting and payment fees. A reply already under way can go slightly over.
- **Free accounts share a daily limit** of $25 of AI, so nobody can run up a bill with throwaway accounts. Change it with `FREE_DAILY_DOLLARS`. You're emailed (at `ADMIN_EMAILS`) when it's reached, and when AI spending passes $20 a day and three times the usual (`ALERT_DAILY_DOLLARS`), errors pile up, payments fail, sign-ups jump or an app stops working for several accounts. It doesn't detect break-ins.
- **Back up the database.** Supabase's free plan makes no backups and pauses projects nobody uses. Move to a paid plan before the first paying customer.
- **Anyone can make a free account.** Turn on Supabase's CAPTCHA and rate limits before you advertise.
- **Customers' websites** are served from your own address, under `/s/`. They can't run scripts or collect anything except messages to their owner. Someone could still publish a scam, so read reports and use *Take down a website or booking page* on the admin page.
- **Invoices** are simple ones. Some countries require more, such as registered e-invoicing.
- **Long replies on Cloudflare.** If a customer closes the page, Cloudflare allows the work about 30 more seconds. What was finished by then is kept. Routines run through the same limit, so watch them on the admin page.

## Where to change things

- `src/config/plans.ts`: prices, credits, limits, comparison table, pricing questions
- `src/config/models.ts`: AI models customers can choose, which plans include them, and the planned ones
- `src/config/connectors.ts`: apps customers can connect, and the planned list. `src/lib/platform/apps.ts`: sign-in and tools for the ones reached through their own API
- `src/config/platform.ts`: parts of the platform and the status of each, specialists, audiences
- `src/config/scenarios.ts`, `findings.ts`: the demo and its fictional company
- `src/lib/platform/prompt.ts`: how the AI behaves
- `src/lib/platform/craft.ts`: how the AI designs and writes, and the check on what it makes
- `src/lib/platform/models.ts`: AI models and what they cost
- `src/lib/platform/business.ts`: rules for customers, tasks, quotes, invoices and money
- `src/config/checkup.ts`: what the Check-up page notices by itself, the numbers it watches and the assessment request
- `src/config/report.ts`, `src/lib/platform/report.ts`: the morning report. `results.ts`: the Results page. `competitors.ts`: saved competitors. `watch.ts`: the free plan's daily limit and your alerts
- `src/config/trades.ts`: ready-made setups by trade, including what the website assistant asks and hands over. `src/config/first-steps.ts`: the first steps on Today
- `src/lib/platform/files.ts`, `sites.ts`: files and live websites
- `src/lib/platform/payments.ts`, `domains.ts`, `booking.ts`: card payments, own domains and online booking
- `src/lib/platform/tools.ts`: what the AI can do, and what needs approval
- `src/app/globals.css`, `src/app/app/app.css`: the look of the site and the app

## Checks

```bash
npm run typecheck
npm run build && npm start   # then, in another terminal:
npm run test:e2e             # the public site
npm run test:platform        # the product, with a real database and stand-in services
```

`test:platform` needs Postgres 16 and [PostgREST](https://github.com/PostgREST/postgrest/releases); see the top of `tests/platform/start.sh`. Point it only at a throwaway Postgres server: it recreates roles and a database called `mctest`.

### Known: a rare redraw as a page starts

On a busy machine, about 1 page load in 300 logs React error 418 and is drawn a second time, which could lose something typed in that first moment. It was measured on the setup page and also seen on the admin page. Delaying scripts one at a time doesn't cause it, and wrapping the root layout's children in `Slot` doesn't help. The tests report it as "no browser errors" when it happens.
