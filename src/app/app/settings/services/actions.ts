"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";
import { isFinanceRole } from "@/lib/finance/types";
import type { JobState } from "@/app/app/jobsite/actions";

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : (v ?? null));
const money = z.preprocess(
  (v) => (blank(v) == null ? null : Number(String(v).replace(/[$,\s]/g, ""))),
  z.number({ message: "Enter a dollar amount" }).finite().nonnegative("Can't be negative").max(10_000_000).nullable(),
);
const lines = (f: FormData, k: string, max = 30) =>
  String(f.get(k) ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, max)
    .map((s) => s.slice(0, 200));

async function admin() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) return { error: "Your session ended. Sign in again." } as const;
  if (!isFinanceRole(profile?.role)) return { error: "Only the owner or an administrator can change this." } as const;
  return { supabase } as const;
}

function done() {
  revalidatePath("/app/settings/services");
  revalidatePath("/smartliving");
  revalidatePath("/book");
}

const Category = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{1,39}$/, "Use lowercase letters, numbers and underscores"),
  label: z.string().trim().min(1, "Enter a name").max(80),
  description: z.preprocess(blank, z.string().trim().max(600).nullable()),
  sort: z.coerce.number().int().min(0).max(10000),
  active: z.boolean(),
});

export async function saveCategory(_: JobState, form: FormData): Promise<JobState> {
  const a = await admin();
  if ("error" in a) return { error: a.error };
  const p = Category.safeParse({
    key: form.get("key"),
    label: form.get("label"),
    description: form.get("description"),
    sort: form.get("sort") || 0,
    active: form.get("active") === "on",
  });
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Check the fields." };
  const isNew = form.get("new") === "1";
  const { error } = isNew
    ? await a.supabase.from("service_categories").insert(p.data)
    : await a.supabase.from("service_categories").update({ label: p.data.label, description: p.data.description, sort: p.data.sort, active: p.data.active }).eq("key", p.data.key);
  if (error) return { error: error.code === "23505" ? "That key is already in use." : error.message };
  done();
  return { ok: true };
}

const Pkg = z
  .object({
    slug: z.string().regex(/^[a-z0-9-]{1,40}$/, "Use lowercase letters, numbers and dashes"),
    name: z.string().trim().min(1, "Enter a name").max(80),
    tagline: z.preprocess(blank, z.string().trim().max(160).nullable()),
    description: z.preprocess(blank, z.string().trim().max(1200).nullable()),
    price_min: money,
    price_max: money,
    price_open_ended: z.boolean(),
    price_note: z.preprocess(blank, z.string().trim().max(400).nullable()),
    image_url: z.preprocess(blank, z.string().trim().max(1000).regex(/^(\/|https:\/\/)/, "Use a site path starting with / or an https:// link").nullable()),
    available: z.boolean(),
    sort: z.coerce.number().int().min(0).max(10000),
  })
  .refine((d) => d.price_min == null || d.price_max == null || d.price_max >= d.price_min, { message: "The high end must be at least the low end." });

export async function savePackage(_: JobState, form: FormData): Promise<JobState> {
  const a = await admin();
  if ("error" in a) return { error: a.error };
  const f = (k: string) => form.get(k);
  const p = Pkg.safeParse({
    slug: f("slug"),
    name: f("name"),
    tagline: f("tagline"),
    description: f("description"),
    price_min: f("price_min"),
    price_max: f("price_max"),
    price_open_ended: f("price_open_ended") === "on",
    price_note: f("price_note"),
    image_url: f("image_url"),
    available: f("available") === "on",
    sort: f("sort") || 0,
  });
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Check the fields." };
  const d = p.data;
  const row = {
    slug: d.slug,
    name: d.name,
    tagline: d.tagline,
    description: d.description,
    price_min_cents: d.price_min == null ? null : Math.round(d.price_min * 100),
    price_max_cents: d.price_max == null ? null : Math.round(d.price_max * 100),
    price_open_ended: d.price_open_ended,
    price_note: d.price_note,
    inclusions: lines(form, "inclusions"),
    optional_upgrades: lines(form, "optional_upgrades"),
    image_url: d.image_url,
    available: d.available,
    sort: d.sort,
  };
  const id = String(f("id") ?? "");
  const { error } = id
    ? await a.supabase.from("smartliving_packages").update(row).eq("id", id)
    : await a.supabase.from("smartliving_packages").insert(row);
  if (error) return { error: error.code === "23505" ? "That slug is already in use." : error.message };
  done();
  return { ok: true };
}
