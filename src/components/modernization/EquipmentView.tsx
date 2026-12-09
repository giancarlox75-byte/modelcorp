"use client";

import { useActionState, useState } from "react";
import type { JobState } from "@/app/app/jobsite/actions";
import { ActionForm, Label, inputCls } from "@/components/jobsite/kit";
import { Button, Notice } from "@/components/ui/form";
import { EQUIPMENT_STATUS, PROTOCOLS, PROTOCOL_LABEL, categoryLabel } from "@/lib/modernization";

export interface EquipmentRow {
  id: string;
  name: string;
  brand: string | null;
  model: string | null;
  serial_number: string | null;
  location: string | null;
  quantity: number;
  status: string;
  installed_on: string | null;
  warranty_provider: string | null;
  warranty_expires_on: string | null;
  manual_url: string | null;
  maintenance: string | null;
  install_instructions: string | null;
  service_category: string | null;
  protocols: string[] | null;
  // Staff only
  unit_cost_cents?: number | null;
  install_cost_cents?: number | null;
  installed_by?: string | null;
  notes?: string | null;
  catalog_product_id?: string | null;
  contractors?: { business_name: string } | null;
}

type Act = (s: JobState, f: FormData) => Promise<JobState>;
const usd = (c: number | null | undefined) => (c == null ? "—" : (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD" }));
const day = (d: string | null) => (d ? new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : null);

export function EquipmentView({
  rows,
  role,
  finance,
  products,
  contractors,
  categories,
  actions,
}: {
  projectId: string;
  rows: EquipmentRow[];
  role: "staff" | "contractor" | "customer";
  finance: boolean;
  products: { id: string; name: string; manufacturer: string | null; category: string }[];
  contractors: { id: string; business_name: string }[];
  categories: { key: string; label: string }[];
  actions: { save: Act; addFromCatalog: Act; postCosts: (s: JobState) => Promise<JobState>; recordInstall: (equipmentId: string, s: JobState, f: FormData) => Promise<JobState> };
}) {
  const [adding, setAdding] = useState<null | "manual" | "catalog">(null);
  const [costState, postCosts, posting] = useActionState(actions.postCosts, undefined);
  const live = rows.filter((r) => r.status !== "removed");
  const today = new Date().toISOString().slice(0, 10);
  const totals = finance
    ? live.reduce((a, r) => ({ eq: a.eq + (r.unit_cost_cents ?? 0) * r.quantity, inst: a.inst + (r.install_cost_cents ?? 0) * r.quantity }), { eq: 0, inst: 0 })
    : null;

  return (
    <div className="space-y-8">
      {role === "staff" && (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant={adding === "manual" ? "primary" : "outline"} className="h-10" onClick={() => setAdding(adding === "manual" ? null : "manual")}>
            + Add equipment
          </Button>
          {products.length > 0 && (
            <Button variant={adding === "catalog" ? "primary" : "outline"} className="h-10" onClick={() => setAdding(adding === "catalog" ? null : "catalog")}>
              + From catalog
            </Button>
          )}
          {finance && live.length > 0 && (
            <form action={postCosts} className="ml-auto">
              <Button variant="outline" className="h-10" disabled={posting}>
                Post costs to financials
              </Button>
            </form>
          )}
        </div>
      )}
      {costState?.error && <Notice tone="error">{costState.error}</Notice>}
      {costState?.ok && <Notice>Posted {costState.id} cost line(s) as estimated. Review them in Financials.</Notice>}
      {totals && live.length > 0 && (
        <p className="text-[13.5px] text-white/55">
          Equipment {usd(totals.eq)} · Installation {usd(totals.inst)} <span className="text-white/35">(internal, from the costs entered here)</span>
        </p>
      )}

      {adding === "manual" && (
        <div className="rounded-2xl border border-line p-5">
          <EquipmentForm action={actions.save} finance={finance} contractors={contractors} categories={categories} onDone={() => setAdding(null)} />
        </div>
      )}
      {adding === "catalog" && (
        <div className="rounded-2xl border border-line p-5">
          <ActionForm action={actions.addFromCatalog} submit="Add to project" onDone={() => setAdding(null)}>
            <div className="grid gap-4 sm:grid-cols-[1fr_120px_1fr]">
              <label>
                <Label>Catalog product</Label>
                <select name="catalog_product_id" required className={inputCls}>
                  <option value="">Choose…</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.manufacturer ? ` · ${p.manufacturer}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <Label>Quantity</Label>
                <input name="quantity" type="number" min={1} max={999} defaultValue={1} className={inputCls} />
              </label>
              <label>
                <Label>Location</Label>
                <input name="location" maxLength={120} placeholder="e.g. Front door" className={inputCls} />
              </label>
            </div>
          </ActionForm>
        </div>
      )}

      {live.length === 0 ? (
        <div className="rounded-2xl border border-line px-6 py-14 text-center text-[14px] text-white/50">
          {role === "staff" ? "No equipment yet. Add what will be installed, or start from the catalog." : "No equipment has been recorded for this project yet."}
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {live.map((r) => {
            const warrantyOut = r.warranty_expires_on && r.warranty_expires_on < today;
            return (
              <li key={r.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[16px]">
                      {r.name}
                      {r.quantity > 1 && <span className="text-white/50"> × {r.quantity}</span>}
                    </p>
                    <p className="mt-0.5 text-[13px] text-white/55">
                      {[r.brand, r.model, r.location, r.service_category && categoryLabel(r.service_category, categories)].filter(Boolean).join(" · ") || "No details yet"}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-white/50">
                      {r.serial_number && <span>S/N {r.serial_number}</span>}
                      {r.installed_on && <span>Installed {day(r.installed_on)}{r.contractors?.business_name ? ` by ${r.contractors.business_name}` : ""}</span>}
                      {r.warranty_expires_on && (
                        <span className={warrantyOut ? "text-amber-200/80" : ""}>
                          Warranty {warrantyOut ? "ended" : "until"} {day(r.warranty_expires_on)}
                          {r.warranty_provider ? ` (${r.warranty_provider})` : ""}
                        </span>
                      )}
                      {r.protocols && r.protocols.length > 0 && <span>{r.protocols.map((p) => PROTOCOL_LABEL[p] ?? p).join(", ")}</span>}
                      {r.manual_url && (
                        <a href={r.manual_url} target="_blank" rel="noreferrer" className="text-white/75 underline underline-offset-2">
                          Manual
                        </a>
                      )}
                      {finance && (r.unit_cost_cents != null || r.install_cost_cents != null) && (
                        <span className="text-white/40">
                          Cost {usd(r.unit_cost_cents)} ea · install {usd(r.install_cost_cents)} ea
                        </span>
                      )}
                    </div>
                  </div>
                  <span className={`rounded-full border px-3 py-1 text-[12px] ${r.status === "installed" ? "border-white bg-white text-black" : "border-white/20 text-white/70"}`}>{EQUIPMENT_STATUS[r.status] ?? r.status}</span>
                </div>
                {r.maintenance && <p className="mt-3 text-[13.5px] text-white/65"><span className="text-white/45">Maintenance: </span>{r.maintenance}</p>}
                {r.install_instructions && role !== "customer" && (
                  <p className="mt-2 whitespace-pre-wrap rounded-xl border border-line px-3 py-2 text-[13px] text-white/70">
                    <span className="text-white/45">Installation: </span>
                    {r.install_instructions}
                  </p>
                )}
                {role === "staff" && (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-[13px] text-white/55 hover:text-white">Edit</summary>
                    <div className="mt-4">
                      <EquipmentForm r={r} action={actions.save} finance={finance} contractors={contractors} categories={categories} />
                    </div>
                  </details>
                )}
                {role === "contractor" && r.status !== "installed" && (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-[13px] text-white/70 hover:text-white">Record installation</summary>
                    <div className="mt-4 max-w-xl">
                      <ActionForm action={actions.recordInstall.bind(null, r.id)} submit="Mark installed">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label>
                            <Label>Installed on</Label>
                            <input type="date" name="installed_on" required defaultValue={today} className={`${inputCls} [color-scheme:dark]`} />
                          </label>
                          <label>
                            <Label hint="optional">Serial number</Label>
                            <input name="serial_number" maxLength={120} defaultValue={r.serial_number ?? ""} className={inputCls} />
                          </label>
                        </div>
                        <label className="block">
                          <Label hint="optional">Notes for the office</Label>
                          <textarea name="notes" rows={2} maxLength={1000} className={inputCls} />
                        </label>
                      </ActionForm>
                    </div>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-[12.5px] leading-relaxed text-white/40">
        Compatibility and protocol details are recorded from manufacturer information for planning. Device integrations are confirmed at installation.
        {role === "staff" ? " To take an item off the list, set its status to Removed." : ""}
      </p>
    </div>
  );
}

function EquipmentForm({
  r,
  action,
  finance,
  contractors,
  categories,
  onDone,
}: {
  r?: EquipmentRow;
  action: Act;
  finance: boolean;
  contractors: { id: string; business_name: string }[];
  categories: { key: string; label: string }[];
  onDone?: () => void;
}) {
  const dollars = (c: number | null | undefined) => (c == null ? "" : String(c / 100));
  return (
    <ActionForm action={action} submit={r ? "Save" : "Add equipment"} successText={r ? "Saved." : undefined} onDone={onDone}>
      {r && <input type="hidden" name="id" value={r.id} />}
      {r?.catalog_product_id && <input type="hidden" name="catalog_product_id" value={r.catalog_product_id} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="sm:col-span-2">
          <Label>What it is</Label>
          <input name="name" required maxLength={200} defaultValue={r?.name} placeholder="e.g. Smart thermostat" className={inputCls} />
        </label>
        <label>
          <Label>Status</Label>
          <select name="status" defaultValue={r?.status ?? "planned"} className={inputCls}>
            {Object.entries(EQUIPMENT_STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          <Label>Brand</Label>
          <input name="brand" maxLength={120} defaultValue={r?.brand ?? ""} className={inputCls} />
        </label>
        <label>
          <Label>Model</Label>
          <input name="model" maxLength={120} defaultValue={r?.model ?? ""} className={inputCls} />
        </label>
        <label>
          <Label>Serial number</Label>
          <input name="serial_number" maxLength={120} defaultValue={r?.serial_number ?? ""} className={inputCls} />
        </label>
        <label>
          <Label>Location</Label>
          <input name="location" maxLength={120} defaultValue={r?.location ?? ""} className={inputCls} />
        </label>
        <label>
          <Label>Quantity</Label>
          <input name="quantity" type="number" min={1} max={999} defaultValue={r?.quantity ?? 1} className={inputCls} />
        </label>
        <label>
          <Label>Service</Label>
          <select name="service_category" defaultValue={r?.service_category ?? ""} className={inputCls}>
            <option value="">—</option>
            {categories.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        {finance && (
          <>
            <label>
              <Label hint="$ each, internal">Unit cost</Label>
              <input name="unit_cost" inputMode="decimal" defaultValue={dollars(r?.unit_cost_cents)} className={inputCls} />
            </label>
            <label>
              <Label hint="$ each, internal">Installation cost</Label>
              <input name="install_cost" inputMode="decimal" defaultValue={dollars(r?.install_cost_cents)} className={inputCls} />
            </label>
          </>
        )}
        <label>
          <Label>Installed on</Label>
          <input type="date" name="installed_on" defaultValue={r?.installed_on ?? ""} className={`${inputCls} [color-scheme:dark]`} />
        </label>
        <label>
          <Label>Installed by</Label>
          <select name="installed_by" defaultValue={r?.installed_by ?? ""} className={inputCls}>
            <option value="">—</option>
            {contractors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.business_name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <Label>Warranty provider</Label>
          <input name="warranty_provider" maxLength={160} defaultValue={r?.warranty_provider ?? ""} className={inputCls} />
        </label>
        <label>
          <Label>Warranty expires</Label>
          <input type="date" name="warranty_expires_on" defaultValue={r?.warranty_expires_on ?? ""} className={`${inputCls} [color-scheme:dark]`} />
        </label>
        <label className="sm:col-span-2">
          <Label hint="https://">Manual link</Label>
          <input name="manual_url" maxLength={1000} defaultValue={r?.manual_url ?? ""} className={inputCls} />
        </label>
      </div>
      <fieldset>
        <Label>Connects with</Label>
        <div className="flex flex-wrap gap-1.5">
          {PROTOCOLS.map((p) => (
            <label key={p.k} className="cursor-pointer">
              <input type="checkbox" name="protocols" value={p.k} defaultChecked={r?.protocols?.includes(p.k)} className="peer sr-only" />
              <span className="inline-flex h-8 items-center rounded-full border border-white/15 px-3 text-[12.5px] text-white/70 peer-checked:border-white peer-checked:bg-white peer-checked:text-black">{p.l}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <Label hint="contractor sees this">Installation instructions</Label>
          <textarea name="install_instructions" rows={3} maxLength={4000} defaultValue={r?.install_instructions ?? ""} className={inputCls} />
        </label>
        <label>
          <Label hint="customer sees this">Maintenance</Label>
          <textarea name="maintenance" rows={3} maxLength={2000} defaultValue={r?.maintenance ?? ""} className={inputCls} />
        </label>
      </div>
      <label className="block">
        <Label hint="internal">Notes</Label>
        <textarea name="notes" rows={2} maxLength={2000} defaultValue={r?.notes ?? ""} className={inputCls} />
      </label>
    </ActionForm>
  );
}
