"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";

export type PaintState = { ok?: boolean; error?: string; added?: number } | undefined;

const Paint = z.object({
  brand: z.string().trim().min(1, "Enter the brand").max(60),
  code: z.string().trim().max(40).transform((v) => v || null),
  name: z.string().trim().min(1, "Enter the color name").max(80),
  hex: z
    .string()
    .trim()
    .transform((v) => (v.startsWith("#") ? v : `#${v}`).toUpperCase())
    .refine((v) => /^#[0-9A-F]{6}$/.test(v), "Hex must be 6 digits, like #EDEAE0"),
  collection: z.string().trim().max(80).transform((v) => v || null),
  lrv: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .refine((v) => v === null || (Number.isFinite(v) && v >= 0 && v <= 100), "LRV is 0–100"),
  source_url: z
    .string()
    .trim()
    .transform((v) => v || null)
    .refine((v) => v === null || /^https:\/\/\S+$/.test(v), "Source must be an https:// link"),
});

async function admin() {
  const { supabase, profile } = await getSessionProfile();
  return ["owner", "admin"].includes(profile?.role ?? "") ? supabase : null;
}

const friendly = (msg: string) => (msg.includes("paint_colors_brand_code") ? "That brand already has a color with this code." : "Could not save the color.");

export async function savePaint(id: string | null, _: PaintState, form: FormData): Promise<PaintState> {
  const supabase = await admin();
  if (!supabase) return { error: "Only the owner or an admin can edit paint colors." };
  const f = Object.fromEntries(["brand", "code", "name", "hex", "collection", "lrv", "source_url"].map((k) => [k, String(form.get(k) ?? "")]));
  const p = Paint.safeParse(f);
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Check the fields." };
  const { error } = id ? await supabase.from("paint_colors").update(p.data).eq("id", id) : await supabase.from("paint_colors").insert(p.data);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/app/catalog/paints");
  return { ok: true, added: id ? 0 : 1 };
}

/**
 * Paste many colors at once, one per line: Brand, Code, Name, Hex[, Source URL]
 * (comma or tab separated, as copied from a spreadsheet).
 */
export async function importPaints(_: PaintState, form: FormData): Promise<PaintState> {
  const supabase = await admin();
  if (!supabase) return { error: "Only the owner or an admin can edit paint colors." };
  const rows = String(form.get("rows") ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 500);
  if (!rows.length) return { error: "Paste at least one line." };
  const out = [];
  for (const [i, line] of rows.entries()) {
    const c = line.split(line.includes("\t") ? "\t" : ",").map((s) => s.trim());
    if (i === 0 && /^brand$/i.test(c[0] ?? "")) continue; // header row
    const p = Paint.safeParse({ brand: c[0] ?? "", code: c[1] ?? "", name: c[2] ?? "", hex: c[3] ?? "", collection: "", lrv: "", source_url: c[4] ?? "" });
    if (!p.success) return { error: `Line ${i + 1}: ${p.error.issues[0]?.message}` };
    out.push(p.data);
  }
  const { error } = await supabase.from("paint_colors").insert(out);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/app/catalog/paints");
  return { ok: true, added: out.length };
}

export async function setPaintActive(id: string, active: boolean): Promise<PaintState> {
  const supabase = await admin();
  if (!supabase) return { error: "Not allowed." };
  const { error } = await supabase.from("paint_colors").update({ active }).eq("id", id);
  if (error) return { error: "Could not update." };
  revalidatePath("/app/catalog/paints");
  return { ok: true };
}

export async function deletePaint(id: string): Promise<PaintState> {
  const supabase = await admin();
  if (!supabase) return { error: "Not allowed." };
  const { error } = await supabase.from("paint_colors").delete().eq("id", id);
  if (error) return { error: "Could not delete." };
  revalidatePath("/app/catalog/paints");
  return { ok: true };
}
