import "server-only";
import { accountsOpen } from "@/config/site";

const has = (...names: string[]) => names.every((n) => Boolean(process.env[n]));

/** What this deployment is set up for. The app hides or explains anything that isn't configured. */
export const setup = () => ({
  data: accountsOpen && has("SUPABASE_SERVICE_ROLE_KEY", "ENCRYPTION_KEY"),
  ai: has("ANTHROPIC_API_KEY") || has("OPENAI_API_KEY", "OPENAI_MODEL", "OPENAI_PRICE") || has("GOOGLE_AI_API_KEY", "GOOGLE_AI_MODEL", "GOOGLE_AI_PRICE"),
  billing: has("STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_PRICE_PRO_MONTHLY", "STRIPE_PRICE_PRO_ANNUAL", "STRIPE_PRICE_BUSINESS_MONTHLY", "STRIPE_PRICE_BUSINESS_ANNUAL"),
  google: has("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"),
  routines: has("CRON_SECRET"),
  email: has("RESEND_API_KEY", "EMAIL_FROM"),
  cards: has("STRIPE_SECRET_KEY", "STRIPE_CONNECT_WEBHOOK_SECRET"),
  domains: has("CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ZONE_ID", "CUSTOM_DOMAIN_TARGET"),
  texts: has("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM") && Number(process.env.TWILIO_PRICE) > 0,
  pictures: has("OPENAI_API_KEY", "IMAGE_MODEL", "IMAGE_PRICE"),
});

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3100").replace(/\/$/, "");
