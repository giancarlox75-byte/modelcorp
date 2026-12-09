"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";
import { isFinanceRole } from "@/lib/finance/types";
import type { JobState } from "@/app/app/jobsite/actions";

const Id = z.string().uuid();
const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : (v ?? null));
const txt = (max: number) => z.preprocess(blank, z.string().trim().max(max).nullable());
const date = z.preprocess(blank, z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date").nullable());
const money = z.preprocess(
  (v) => (blank(v) == null ? null : Number(String(v).replace(/[$,\s]/g, ""))),
  z.number({ message: "Enter a dollar amount" }).finite().nonnegative().max(10_000_000).nullable(),
);
const PROTOCOLS = ["matter", "thread", "zigbee", "z_wave", "wifi", "bluetooth", "wired", "proprietary"];

const Equipment = z
  .object({
    name: z.string().trim().min(1, "Enter what it is").max(200),
    brand: txt(120),
    model: txt(120),
    serial_number: txt(120),
    location: txt(120),
    quantity: z.coerce.number().int().min(1).max(999),
    unit_cost: money,
    install_cost: money,
    status: z.enum(["planned", "ordered", "delivered", "installed", "removed"]),
    installed_on: date,
    installed_by: z.preprocess(blank, z.string().uuid().nullable()),
    warranty_provider: txt(160),
    warranty_expires_on: date,
    manual_url: z.preprocess(blank, z.string().trim().max(1000).regex(/^https:\/\//, "Manual links must start with https://").nullable()),
    install_instructions: txt(4000),
    maintenance: txt(2000),
    notes: txt(2000),
    service_category: z.preprocess(blank, z.string().regex(/^[a-z][a-z0-9_]{1,39}$/).nullable()),
    catalog_product_id: z.preprocess(blank, z.string().uuid().nullable()),
  })
  .refine((d) => d.status !== "installed" || d.installed_on, { message: "Enter the installation date for installed equipment.", path: ["installed_on"] });

async function staff() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) return { error: "Your session ended. Sign in again." } as const;
  if (!["owner", "admin", "consultant"].includes(profile?.role ?? "")) return { error: "Only ModelCorp staff can edit equipment." } as const;
  return { supabase, user, finance: isFinanceRole(profile?.role) } as const;
}

const refresh = (pid: string) => {
  revalidatePath(`/app/projects/${pid}/equipment`);
  revalidatePath(`/app/projects/${pid}`);
};

export async function saveEquipment(projectId: string, _: JobState, form: FormData): Promise<JobState> {
  if (!Id.safeParse(projectId).success) return { error: "Unknown project." };
  const a = await staff();
  if ("error" in a) return { error: a.error };
  const f = (k: string) => form.get(k);
  const p = Equipment.safeParse({
    name: f("name"), brand: f("brand"), model: f("model"), serial_number: f("serial_number"), location: f("location"), quantity: f("quantity") || 1,
    unit_cost: f("unit_cost"), install_cost: f("install_cost"), status: f("status") || "planned", installed_on: f("installed_on"), installed_by: f("installed_by"),
    warranty_provider: f("warranty_provider"), warranty_expires_on: f("warranty_expires_on"), manual_url: f("manual_url"), install_instructions: f("install_instructions"),
    maintenance: f("maintenance"), notes: f("notes"), service_category: f("service_category"), catalog_product_id: f("catalog_product_id"),
  });
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Check the fields." };
  const d = p.data;
  const row: Record<string, unknown> = {
    name: d.name, brand: d.brand, model: d.model, serial_number: d.serial_number, location: d.location, quantity: d.quantity,
    status: d.status, installed_on: d.installed_on, installed_by: d.installed_by, warranty_provider: d.warranty_provider,
    warranty_expires_on: d.warranty_expires_on, manual_url: d.manual_url, install_instructions: d.install_instructions,
    maintenance: d.maintenance, notes: d.notes, service_category: d.service_category, catalog_product_id: d.catalog_product_id,
    protocols: form.getAll("protocols").map(String).filter((x) => PROTOCOLS.includes(x)),
    updated_at: new Date().toISOString(),
  };
  // Costs are owner/admin information; consultants can't set or change them.
  if (a.finance) {
    row.unit_cost_cents = d.unit_cost == null ? null : Math.round(d.unit_cost * 100);
    row.install_cost_cents = d.install_cost == null ? null : Math.round(d.install_cost * 100);
  }
  const id = String(f("id") ?? "");
  const { error } = id
    ? await a.supabase.from("project_equipment").update(row).eq("id", id).eq("project_id", projectId)
    : await a.supabase.from("project_equipment").insert({ ...row, project_id: projectId });
  if (error) return { error: error.message };
  refresh(projectId);
  return { ok: true };
}

/** Start an equipment row from a catalog product (name, brand, model, price, warranty, manual). */
export async function addFromCatalog(projectId: string, _: JobState, form: FormData): Promise<JobState> {
  if (!Id.safeParse(projectId).success) return { error: "Unknown project." };
  const a = await staff();
  if ("error" in a) return { error: a.error };
  const pid = String(form.get("catalog_product_id") ?? "");
  if (!Id.safeParse(pid).success) return { error: "Choose a product." };
  const qty = Math.min(999, Math.max(1, Math.round(Number(form.get("quantity") || 1)) || 1));
  const { data: prod } = await a.supabase
    .from("catalog_products")
    .select("id, name, manufacturer, sku, price_cents, price_unit, install_cost_cents, warranty_months, manual_url, service_category, protocols")
    .eq("id", pid)
    .maybeSingle();
  if (!prod) return { error: "That product no longer exists." };
  const row: Record<string, unknown> = {
    project_id: projectId,
    catalog_product_id: prod.id,
    name: prod.name,
    brand: prod.manufacturer,
    model: prod.sku,
    quantity: qty,
    service_category: prod.service_category,
    protocols: prod.protocols ?? [],
    manual_url: prod.manual_url,
    location: String(form.get("location") ?? "").trim().slice(0, 120) || null,
    notes: prod.warranty_months ? `Manufacturer warranty listed in the catalog: ${prod.warranty_months} months. Set the expiry date once installed.` : null,
  };
  if (a.finance) {
    row.unit_cost_cents = prod.price_unit === "each" ? prod.price_cents : null;
    row.install_cost_cents = prod.install_cost_cents;
  }
  const { error } = await a.supabase.from("project_equipment").insert(row);
  if (error) return { error: error.message };
  refresh(projectId);
  return { ok: true };
}

/**
 * Owner/admin: add the equipment (and its installation) to the project's
 * costs as estimated lines, once. Lines already posted are skipped.
 */
export async function postEquipmentCosts(projectId: string, _: JobState): Promise<JobState> {
  if (!Id.safeParse(projectId).success) return { error: "Unknown project." };
  const a = await staff();
  if ("error" in a) return { error: a.error };
  if (!a.finance) return { error: "Only the owner or an administrator can post costs." };
  const [{ data: items }, { data: posted }] = await Promise.all([
    a.supabase.from("project_equipment").select("id, name, brand, model, quantity, unit_cost_cents, install_cost_cents, status").eq("project_id", projectId).neq("status", "removed"),
    a.supabase.from("project_costs").select("equipment_id, category").eq("project_id", projectId).not("equipment_id", "is", null),
  ]);
  const done = new Set((posted ?? []).map((p) => `${p.equipment_id}:${p.category}`));
  const rows: Record<string, unknown>[] = [];
  for (const e of items ?? []) {
    const label = [e.brand, e.model].filter(Boolean).join(" ");
    const desc = `${e.name}${label ? ` (${label})` : ""}${e.quantity > 1 ? ` × ${e.quantity}` : ""}`.slice(0, 280);
    if (e.unit_cost_cents != null && !done.has(`${e.id}:equipment`))
      rows.push({ project_id: projectId, category: "equipment", description: desc, budget_cents: e.unit_cost_cents * e.quantity, status: "estimated", equipment_id: e.id, created_by: a.user.id });
    if (e.install_cost_cents != null && !done.has(`${e.id}:subcontractor_labor`))
      rows.push({ project_id: projectId, category: "subcontractor_labor", description: `Install: ${desc}`.slice(0, 300), budget_cents: e.install_cost_cents * e.quantity, status: "estimated", equipment_id: e.id, created_by: a.user.id });
  }
  if (!rows.length) return { error: "Nothing new to post. Add unit or installation costs first; lines already posted are skipped." };
  const { error } = await a.supabase.from("project_costs").insert(rows);
  if (error) return { error: error.message };
  revalidatePath(`/app/projects/${projectId}/financials`);
  refresh(projectId);
  return { ok: true, id: String(rows.length) };
}

/** Contractor on the job: mark installed (never price or scope). */
export async function recordInstall(projectId: string, equipmentId: string, _: JobState, form: FormData): Promise<JobState> {
  if (!Id.safeParse(projectId).success || !Id.safeParse(equipmentId).success) return { error: "Unknown equipment." };
  const { supabase, user } = await getSessionProfile();
  if (!user) return { error: "Your session ended. Sign in again." };
  const on = String(form.get("installed_on") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(on)) return { error: "Enter the installation date." };
  const { error } = await supabase.rpc("contractor_record_install", {
    p_id: equipmentId,
    p_serial: String(form.get("serial_number") ?? "").slice(0, 120),
    p_installed_on: on,
    p_notes: String(form.get("notes") ?? "").slice(0, 1000),
  });
  if (error) return { error: error.code === "42501" ? "You're not assigned to this job." : error.message };
  revalidatePath(`/app/projects/${projectId}/equipment`);
  revalidatePath(`/app/jobs/${projectId}`);
  return { ok: true };
}
