#!/usr/bin/env bash
# Tests the whole product. Needs Postgres 16 (running, reachable with PGHOST/PGPORT/PGUSER),
# a PostgREST binary in POSTGREST, and Playwright. Uses a throwaway database called mctest.
set -euo pipefail
cd "$(dirname "$0")/../.."
export APP_PORT=${APP_PORT:-3101} SERVICES_PORT=${SERVICES_PORT:-54400} REST_PORT=${REST_PORT:-54401}
: "${POSTGREST:?Set POSTGREST to the postgrest binary}"
export PGDATABASE=postgres
psql -qc "drop database if exists mctest with (force)" -c "create database mctest"
for r in authenticator anon authenticated service_role; do psql -qc "drop role if exists $r" 2>/dev/null || true; done
export PGDATABASE=mctest
psql -qv ON_ERROR_STOP=1 -f tests/platform/stub.sql -f supabase/migrations/0001_platform.sql -f supabase/migrations/0002_business.sql -f supabase/migrations/0003_selling.sql -f supabase/migrations/0004_try.sql -f supabase/migrations/0005_checkup.sql -f supabase/migrations/0006_apps.sql -f supabase/migrations/0007_growth.sql -f supabase/migrations/0008_products.sql -f supabase/migrations/0009_assistant.sql -f supabase/migrations/0010_measure.sql -f supabase/migrations/0011_front_desk.sql

SECRET=test-secret-that-is-at-least-32-characters
PGRST_DB_URI="postgres://authenticator:test@$PGHOST:$PGPORT/mctest" PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon \
  PGRST_JWT_SECRET=$SECRET PGRST_SERVER_PORT=$REST_PORT PGRST_LOG_LEVEL=error env -u PGDATABASE -u PGHOST -u PGPORT -u PGUSER "$POSTGREST" &
trap 'kill $(jobs -p) 2>/dev/null' EXIT

S=http://localhost:$SERVICES_PORT
export NEXT_PUBLIC_SITE_URL=http://localhost:$APP_PORT NEXT_PUBLIC_SUPABASE_URL=$S NEXT_PUBLIC_SUPABASE_ANON_KEY=anon
export SUPABASE_SERVICE_ROLE_KEY=$(node -e "import('./tests/platform/services.mjs').then(m=>console.log(m.jwt({role:'service_role'})))")
export ENCRYPTION_KEY=$(head -c32 /dev/zero | base64) ADMIN_EMAILS=owner@example.com CRON_SECRET=cron-test MCP_ALLOW_LOCAL=true
export ANTHROPIC_API_KEY=test ANTHROPIC_BASE_URL=$S/anthropic OPENAI_API_KEY=test OPENAI_BASE_URL=$S/openai OPENAI_MODEL=backup OPENAI_PRICE=1,0.1,4
export GOOGLE_CLIENT_ID=test GOOGLE_CLIENT_SECRET=test GOOGLE_AUTH_URL=$S/google/auth GOOGLE_TOKEN_URL=$S/google/token GOOGLE_API_URL=$S/google
export APPS_TEST_URL=$S/apps NEXT_PUBLIC_APPS=shopify,quickbooks,microsoft,hubspot
for a in SHOPIFY QUICKBOOKS MICROSOFT HUBSPOT SLACK; do export ${a}_CLIENT_ID=$a-id ${a}_CLIENT_SECRET=$a-secret; done
export RESEND_API_KEY=test EMAIL_FROM="ModelCorp <hello@example.com>" RESEND_API_URL=$S/resend IMAGE_MODEL=pictures IMAGE_PRICE=0.05
export TWILIO_ACCOUNT_SID=AC1 TWILIO_AUTH_TOKEN=test TWILIO_FROM=+15550100000 TWILIO_PRICE=0.03 TWILIO_API_URL=$S/twilio NEXT_PUBLIC_GOOGLE_SIGNIN=true
export STRIPE_SECRET_KEY=sk_test_x STRIPE_WEBHOOK_SECRET=whsec_test STRIPE_CONNECT_WEBHOOK_SECRET=whsec_connect STRIPE_API_URL=$S
export CLOUDFLARE_API_TOKEN=test CLOUDFLARE_ZONE_ID=zone CLOUDFLARE_API_URL=$S/cloudflare CUSTOM_DOMAIN_TARGET=sites.modelcorp.test DNS_API_URL=$S/dns
export STRIPE_PRICE_PRO_MONTHLY=price_pm STRIPE_PRICE_PRO_ANNUAL=price_pa STRIPE_PRICE_BUSINESS_MONTHLY=price_bm STRIPE_PRICE_BUSINESS_ANNUAL=price_ba

[ -n "${SKIP_BUILD:-}" ] || npx next build > "${LOG_DIR:-/tmp}/app-build.log" 2>&1 || { tail -30 "${LOG_DIR:-/tmp}/app-build.log"; exit 1; }
node node_modules/next/dist/bin/next start -p $APP_PORT > "${LOG_DIR:-/tmp}/app-server.log" 2>&1 &
# PART=growth runs the second half, and PART=film films the demo. To run both halves at once, give each its own copy of the app, Postgres and ports.
node "tests/platform/${PART:-run}.mjs"
