import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Anonymous, cookie-free client for public pages (keeps them cacheable). Reads only what RLS allows anon. */
export function createPublicClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
