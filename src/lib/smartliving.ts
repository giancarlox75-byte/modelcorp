import "server-only";
import { createPublicClient } from "@/lib/supabase/public";
import type { SmartPackage } from "@/lib/modernization";

/** Available SmartLiving packages, managed by admins in the app. Empty if the database is unreachable. */
export async function getPackages(): Promise<SmartPackage[]> {
  try {
    const { data } = await createPublicClient().from("smartliving_packages").select("*").eq("available", true).order("sort");
    return (data ?? []) as SmartPackage[];
  } catch {
    return [];
  }
}
