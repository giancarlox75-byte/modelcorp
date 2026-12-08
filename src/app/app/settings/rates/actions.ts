"use server";

import { revalidatePath } from "next/cache";
import { getSessionProfile } from "@/lib/supabase/server";
import { DEFAULT_RATES, type RateTable } from "@/lib/estimate/scene";
import { RATE_GROUPS } from "@/lib/estimate/rate-labels";

export type RateCardState = { ok?: boolean; error?: string; saved?: number } | undefined;

const PCT = new Set(RATE_GROUPS.flatMap((g) => Object.entries(g.rates).filter(([, m]) => m.unit === "pct").map(([k]) => `${g.table}.${k}`)));

/** Saves only the rates that differ from the built-in defaults; a blank field means "use the default". */
export async function saveRateCard(_: RateCardState, form: FormData): Promise<RateCardState> {
  const { supabase, profile } = await getSessionProfile();
  if (!["owner", "admin"].includes(profile?.role ?? "")) return { error: "Only the owner or an admin can change rates." };

  const rates: Record<string, number> = {};
  for (const [table, defaults] of Object.entries(DEFAULT_RATES) as [RateTable, Record<string, number>][]) {
    for (const [key, def] of Object.entries(defaults)) {
      const id = `${table}.${key}`;
      const raw = String(form.get(id) ?? "").trim().replace(/[$,\s]/g, "");
      if (raw === "") continue;
      let n = Number(raw);
      if (!Number.isFinite(n) || n < 0) return { error: `Check the value for ${id}: enter a number of 0 or more.` };
      if (PCT.has(id)) {
        if (n > 100) return { error: "Percent values must be between 0 and 100." };
        n = Math.round(n * 100) / 10000;
      }
      if (n > 1_000_000) return { error: `The value for ${id} is too large.` };
      if (n !== def) rates[id] = n;
    }
  }
  const reviewed = String(form.get("reviewed_on") ?? "").trim();
  if (reviewed && !/^\d{4}-\d{2}-\d{2}$/.test(reviewed)) return { error: "Enter the review date as a date." };
  const note = String(form.get("note") ?? "").trim().slice(0, 500);

  const { data, error } = await supabase
    .from("platform_settings")
    .upsert({ key: "rate_card", value: { rates, reviewed_on: reviewed || null, note: note || null }, updated_at: new Date().toISOString() }, { onConflict: "key" })
    .select("key");
  if (error || !data?.length) return { error: "Could not save the rate card." };
  revalidatePath("/app/settings/rates");
  return { ok: true, saved: Object.keys(rates).length };
}
