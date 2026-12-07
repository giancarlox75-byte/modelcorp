/**
 * Integration status. Every external service is optional at boot; features
 * that need a missing service show a clear "not configured" state instead of
 * pretending to work.
 */
export const integrations = {
  supabase: () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  anthropic: () => Boolean(process.env.ANTHROPIC_API_KEY),
  imageProvider: () => {
    const p = process.env.IMAGE_PROVIDER ?? "openai";
    if (p === "openai") return Boolean(process.env.OPENAI_API_KEY);
    return false;
  },
  stripe: () => Boolean(process.env.STRIPE_SECRET_KEY),
};

export function integrationStatus() {
  return {
    supabase: integrations.supabase(),
    anthropic: integrations.anthropic(),
    imageProvider: integrations.imageProvider(),
    stripe: integrations.stripe(),
  };
}

export const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";
