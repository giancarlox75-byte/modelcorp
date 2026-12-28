import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { accountsOpen } from "@/config/site";

/** Null until a Supabase project is connected. */
export async function getSupabase() {
  if (!accountsOpen) return null;
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server components can't write cookies; middleware refreshes the session.
        }
      },
    },
  });
}
