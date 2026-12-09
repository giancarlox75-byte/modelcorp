"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { CATEGORY_LABEL as SERVICE_LABEL, ECOSYSTEMS, PROTOCOLS } from "@/lib/modernization";
import {
  CATEGORIES,
  CATEGORY_LABEL,
  FINISH_OPTIONS,
  PRICE_SOURCES,
  SOURCE_LABEL,
  STALE_DAYS,
  STUDIO_KINDS,
  SURFACES,
  UNITS,
  UNIT_LABEL,
  checkedLabel,
  dimsLabel,
  inches,
  isStale,
  priceAgeDays,
  priceLabel,
  type CatalogCategory,
  type ProductRow,
  type SupplierRow,
} from "@/lib/catalog/types";

type State = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | undefined;
type Save = (id: string | null, prev: State, form: FormData) => Promise<State>;
export interface CatalogActions {
  saveProduct: Save;
  saveSupplier: Save;
  setProductActive: (id: string, active: boolean) => Promise<State>;
}

/** 16px so iPad Safari doesn't zoom into fields. */
const inputCls = "w-full rounded-xl border border-line-strong bg-transparent px-3.5 py-2.5 text-[16px] text-white placeholder:text-white/25 outline-none transition-colors focus:border-white";

function F({ label, error, hint, children, className = "" }: { label: string; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.12em] text-white/45">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-[12px] text-red-300">{error}</span> : hint ? <span className="mt-1 block text-[12px] text-white/35">{hint}</span> : null}
    </label>
  );
}

const studioLinkLabel = (p: Pick<ProductRow, "studio_kind" | "surface_material">) =>
  p.studio_kind ? STUDIO_KINDS.find((k) => k.k === p.studio_kind)?.l : p.surface_material ? SURFACES.find((s) => s.k === p.surface_material)?.l : null;

export function CatalogView({ products, suppliers, canEdit, now, actions }: { products: ProductRow[]; suppliers: SupplierRow[]; canEdit: boolean; now: number; actions: CatalogActions }) {
  const [tab, setTab] = useState<"products" | "suppliers">("products");
  return (
    <div className="space-y-6">
      <div className="flex gap-1.5">
        {(
          [
            ["products", `Products · ${products.filter((p) => p.active).length}`],
            ["suppliers", `Suppliers · ${suppliers.length}`],
          ] as const
        ).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`h-10 rounded-full px-5 text-[14px] ${tab === k ? "bg-white text-black" : "border border-line-strong text-white/70 hover:border-white/60"}`}>
            {l}
          </button>
        ))}
      </div>
      {tab === "products" ? <Products products={products} suppliers={suppliers} canEdit={canEdit} now={now} actions={actions} /> : <Suppliers suppliers={suppliers} products={products} canEdit={canEdit} save={actions.saveSupplier} />}
    </div>
  );
}

/* ─── Products ─────────────────────────────────────────────────────────── */

function Products({ products, suppliers, canEdit, now, actions }: { products: ProductRow[]; suppliers: SupplierRow[]; canEdit: boolean; now: number; actions: CatalogActions }) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [cat, setCat] = useState<CatalogCategory | "all" | "stale" | "archived">("all");
  const [q, setQ] = useState("");
  const supplierName = useMemo(() => new Map(suppliers.map((s) => [s.id, s.name])), [suppliers]);

  const active = products.filter((p) => p.active);
  const stale = active.filter((p) => p.price_cents != null && isStale(p.price_checked_at, now));
  const unpriced = active.filter((p) => p.price_cents == null).length;
  const linked = active.filter((p) => p.studio_kind || p.surface_material).length;
  const list = products.filter((p) => {
    if (cat === "archived") {
      if (p.active) return false;
    } else if (!p.active) return false;
    if (cat === "stale" && !(p.price_cents != null && isStale(p.price_checked_at, now))) return false;
    if (cat !== "all" && cat !== "stale" && cat !== "archived" && p.category !== cat) return false;
    if (q && !`${p.name} ${p.manufacturer ?? ""} ${p.sku ?? ""} ${p.supplier_id ? supplierName.get(p.supplier_id) ?? "" : ""}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });
  const usedCats = CATEGORIES.filter((c) => active.some((p) => p.category === c));

  return (
    <div className="space-y-4">
      {active.length > 0 && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Active products" value={active.length} />
          <Stat label="Linked to 3D studio" value={linked} note="used in estimates" />
          <Stat label="No price yet" value={unpriced} />
          <Stat label={`Price over ${STALE_DAYS} days old`} value={stale.length} warn={stale.length > 0} onClick={stale.length ? () => setCat("stale") : undefined} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, brand, SKU, supplier" className={`${inputCls} max-w-xs`} />
        {(["all", ...usedCats, ...(stale.length ? (["stale"] as const) : []), ...(products.some((p) => !p.active) ? (["archived"] as const) : [])] as const).map((c) => (
          <button key={c} onClick={() => setCat(c)} className={`rounded-full border px-3.5 py-1.5 text-[12.5px] ${cat === c ? "border-white bg-white text-black" : "border-line-strong text-white/65 hover:border-white/60"}`}>
            {c === "all" ? "All" : c === "stale" ? "Needs re-check" : c === "archived" ? "Archived" : CATEGORY_LABEL[c]}
          </button>
        ))}
        {canEdit && editing !== "new" && (
          <button onClick={() => setEditing("new")} className="ml-auto inline-flex h-10 items-center rounded-full bg-white px-5 text-[13.5px] font-medium text-black">
            + Add product
          </button>
        )}
      </div>

      {editing === "new" && (
        <div className="rounded-[22px] border border-line-strong bg-ink-2 p-5 md:p-6">
          <ProductForm id={null} suppliers={suppliers} save={actions.saveProduct} onDone={() => setEditing(null)} />
        </div>
      )}

      {products.length === 0 && editing !== "new" ? (
        <div className="rounded-2xl border border-dashed border-line-strong px-6 py-12 text-center">
          <p className="text-[16px] tracking-tight">No products yet</p>
          <p className="mx-auto mt-2 max-w-lg text-[13px] leading-relaxed text-white/45">
            Add the vanities, tubs, toilets, tile and fixtures you actually sell, with the price from your supplier and the date you checked it. Link each one to a 3D studio fixture or finish so consultants can choose it in the design and the estimate uses its real price.
            {canEdit ? "" : " Only the owner or an administrator can add products."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[22px] border border-line bg-ink-2">
          <ul className="divide-y divide-line">
            {list.map((p) =>
              editing === p.id ? (
                <li key={p.id} className="p-5 md:p-6">
                  <ProductForm id={p.id} initial={p} suppliers={suppliers} save={actions.saveProduct} onDone={() => setEditing(null)} setActive={actions.setProductActive} />
                </li>
              ) : (
                <li key={p.id}>
                  <ProductRowView p={p} supplier={p.supplier_id ? supplierName.get(p.supplier_id) ?? null : null} now={now} canEdit={canEdit} onEdit={() => setEditing(p.id)} />
                </li>
              ),
            )}
            {list.length === 0 && <li className="px-6 py-8 text-center text-[13px] text-white/40">No products match.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, note, warn, onClick }: { label: string; value: number; note?: string; warn?: boolean; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className={`rounded-[18px] border px-4 py-3.5 text-left ${warn ? "border-amber-300/30" : "border-line"} ${onClick ? "hover:border-white/40" : ""}`}>
      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/45">{label}</p>
      <p className={`mt-1.5 text-[24px] tracking-tight tabular-nums ${warn ? "text-amber-200" : ""}`}>{value}</p>
      {note && <p className="text-[11.5px] text-white/35">{note}</p>}
    </Tag>
  );
}

function ProductRowView({ p, supplier, now, canEdit, onEdit }: { p: ProductRow; supplier: string | null; now: number; canEdit: boolean; onEdit: () => void }) {
  const price = priceLabel(p);
  const age = priceAgeDays(p.price_checked_at, now);
  const stale = price && isStale(p.price_checked_at, now);
  const link = studioLinkLabel(p);
  return (
    <button disabled={!canEdit} onClick={onEdit} className="grid w-full gap-3 px-5 py-4 text-left transition-colors enabled:hover:bg-white/[0.03] md:grid-cols-[56px_1.6fr_1fr_1fr] md:items-center md:px-6">
      <div className="hidden h-14 w-14 overflow-hidden rounded-xl bg-white/[0.04] md:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.image_url ? <img src={p.image_url} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" /> : null}
      </div>
      <div className="min-w-0">
        <p className="truncate text-[15px] tracking-tight">{p.name}</p>
        <p className="mt-0.5 truncate text-[12.5px] text-white/45">{[p.manufacturer, p.sku && `SKU ${p.sku}`, supplier && `from ${supplier}`].filter(Boolean).join(" · ") || CATEGORY_LABEL[p.category]}</p>
        {p.surface_material ? (
          p.width_m ? <p className="mt-0.5 font-mono text-[10.5px] text-white/35">{inches(p.width_m)} tile</p> : null
        ) : (
          dimsLabel(p) && <p className="mt-0.5 font-mono text-[10.5px] text-white/35">{dimsLabel(p)}</p>
        )}
      </div>
      <div className="min-w-0">
        {link ? (
          <span className="rounded-full border border-white/40 px-2.5 py-0.5 text-[11.5px]">3D · {link}</span>
        ) : (
          <span className="text-[12px] text-white/30">Not in 3D studio</span>
        )}
      </div>
      <div className="min-w-0 md:text-right">
        {price ? (
          <>
            <p className="text-[15px] tabular-nums">{price}</p>
            <p className={`font-mono text-[10.5px] ${stale ? "text-amber-200" : "text-white/40"}`}>
              checked {checkedLabel(p.price_checked_at)}
              {stale ? ` · ${age} days, re-check` : ""}
            </p>
          </>
        ) : (
          <p className="text-[12.5px] text-white/35">No price yet</p>
        )}
      </div>
    </button>
  );
}

function ProductForm({
  id,
  initial,
  suppliers,
  save,
  onDone,
  setActive,
}: {
  id: string | null;
  initial?: ProductRow;
  suppliers: SupplierRow[];
  save: Save;
  onDone: () => void;
  setActive?: CatalogActions["setProductActive"];
}) {
  const [state, action, pending] = useActionState(save.bind(null, id), undefined);
  const [archiving, startArchive] = useTransition();
  const [archiveErr, setArchiveErr] = useState<string | null>(null);
  const fe = state?.fieldErrors ?? {};
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    if (state?.ok) doneRef.current();
  }, [state]);

  const toIn = (m: number | null | undefined) => (m == null ? "" : String(Math.round((m / 0.0254) * 10) / 10));
  const [price, setPrice] = useState(initial?.price_cents != null ? String(initial.price_cents / 100) : "");
  const [unit, setUnit] = useState<string>(initial?.price_unit ?? "");
  const [link, setLink] = useState(initial?.studio_kind ? `kind:${initial.studio_kind}` : initial?.surface_material ? `surface:${initial.surface_material}` : "");
  const priceChanged = price !== (initial?.price_cents != null ? String(initial.price_cents / 100) : "");
  const today = new Date().toISOString().slice(0, 10);
  const surface = link.startsWith("surface:");

  return (
    <form action={action} className="space-y-5">
      <p className="text-[15px] tracking-tight">{id ? `Edit ${initial?.name}` : "New product"}</p>
      <div className="grid gap-3 md:grid-cols-6">
        <F label="Product name" error={fe.name} className="md:col-span-3">
          <input name="name" defaultValue={initial?.name ?? ""} className={inputCls} maxLength={200} required placeholder="As the supplier lists it" />
        </F>
        <F label="Brand / manufacturer" error={fe.manufacturer} className="md:col-span-2">
          <input name="manufacturer" defaultValue={initial?.manufacturer ?? ""} className={inputCls} maxLength={120} />
        </F>
        <F label="SKU / model #" error={fe.sku}>
          <input name="sku" defaultValue={initial?.sku ?? ""} className={inputCls} maxLength={80} />
        </F>
        <F label="Category" error={fe.category} className="md:col-span-2">
          <select name="category" defaultValue={initial?.category ?? "fixture"} className={inputCls}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c} className="bg-ink">
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </select>
        </F>
        <F label="Supplier" error={fe.supplier_id} className="md:col-span-2" hint={suppliers.length ? undefined : "Add suppliers in the Suppliers tab"}>
          <select name="supplier_id" defaultValue={initial?.supplier_id ?? ""} className={inputCls}>
            <option value="" className="bg-ink">
              Not set
            </option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id} className="bg-ink">
                {s.name}
                {s.active ? "" : " (inactive)"}
              </option>
            ))}
          </select>
        </F>
        <F label="Finish" error={fe.finish_key} className="md:col-span-2">
          <select name="finish_key" defaultValue={initial?.finish_key ?? ""} className={inputCls}>
            <option value="" className="bg-ink">
              Not applicable
            </option>
            {FINISH_OPTIONS.map((f) => (
              <option key={f.k} value={f.k} className="bg-ink">
                {f.l}
              </option>
            ))}
          </select>
        </F>
      </div>

      <div className="rounded-[18px] border border-line p-4">
        <p className="mb-3 text-[14px]">3D studio</p>
        <div className="grid gap-3 md:grid-cols-6">
          <F label="Stands in for" error={fe.studio_link} className="md:col-span-3" hint="Consultants can choose this product for that fixture or finish in the 3D studio.">
            <select name="studio_link" value={link} onChange={(e) => setLink(e.target.value)} className={inputCls}>
              <option value="" className="bg-ink">
                Not in the 3D studio
              </option>
              <optgroup label="Fixtures">
                {STUDIO_KINDS.map((k) => (
                  <option key={k.k} value={`kind:${k.k}`} className="bg-ink">
                    {k.l}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Floor and wall finishes">
                {SURFACES.map((s) => (
                  <option key={s.k} value={`surface:${s.k}`} className="bg-ink">
                    {s.l}
                  </option>
                ))}
              </optgroup>
            </select>
          </F>
          {surface ? (
            <F label="Tile size (inches)" error={fe.width_in} className="md:col-span-3" hint="Optional. Square tiles: the studio uses this as the tile size.">
              <input name="width_in" inputMode="decimal" defaultValue={toIn(initial?.width_m)} className={inputCls} placeholder="e.g. 24" />
            </F>
          ) : (
            <>
              <F label="Width (in)" error={fe.width_in}>
                <input name="width_in" inputMode="decimal" defaultValue={toIn(initial?.width_m)} className={inputCls} />
              </F>
              <F label="Depth (in)" error={fe.depth_in}>
                <input name="depth_in" inputMode="decimal" defaultValue={toIn(initial?.depth_m)} className={inputCls} />
              </F>
              <F label="Height (in)" error={fe.height_in}>
                <input name="height_in" inputMode="decimal" defaultValue={toIn(initial?.height_m)} className={inputCls} />
              </F>
            </>
          )}
        </div>
      </div>

      <div className="rounded-[18px] border border-line p-4">
        <p className="mb-1 text-[14px]">Price</p>
        <p className="mb-3 text-[12.5px] text-white/40">Enter the price from the supplier, with where it came from. It&apos;s shown with the date it was checked, and flagged after {STALE_DAYS} days.</p>
        <div className="grid gap-3 md:grid-cols-6">
          <F label="Price ($)" error={fe.price} className="md:col-span-2">
            <input name="price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} placeholder="Leave blank if unknown" />
          </F>
          <F label="Unit" error={fe.price_unit} className="md:col-span-2">
            <select name="price_unit" value={unit} onChange={(e) => setUnit(e.target.value)} className={inputCls}>
              <option value="" className="bg-ink">
                —
              </option>
              {UNITS.filter((u) => !surface || u !== "each").map((u) => (
                <option key={u} value={u} className="bg-ink">
                  {UNIT_LABEL[u]}
                </option>
              ))}
            </select>
          </F>
          <F label="Sq ft per box" error={fe.coverage_sqft} className="md:col-span-2" hint={unit === "box" ? "Needed for box prices" : "Optional"}>
            <input name="coverage_sqft" inputMode="decimal" defaultValue={initial?.coverage_sqft ?? ""} className={inputCls} />
          </F>
          <F label="Price source" error={fe.price_source} className="md:col-span-2">
            <select name="price_source" defaultValue={initial?.price_source ?? ""} className={inputCls}>
              <option value="" className="bg-ink">
                —
              </option>
              {PRICE_SOURCES.map((s) => (
                <option key={s} value={s} className="bg-ink">
                  {SOURCE_LABEL[s]}
                </option>
              ))}
            </select>
          </F>
          <F label="Checked on" error={fe.price_checked_on} className="md:col-span-2" hint={priceChanged ? "Defaults to today" : undefined}>
            <input
              key={priceChanged ? "changed" : "same"}
              name="price_checked_on"
              type="date"
              max={today}
              defaultValue={priceChanged ? today : initial?.price_checked_at?.slice(0, 10) ?? ""}
              className={`${inputCls} [color-scheme:dark]`}
            />
          </F>
          <F label="Lead time (days)" error={fe.lead_time_days} className="md:col-span-2">
            <input name="lead_time_days" inputMode="numeric" defaultValue={initial?.lead_time_days ?? ""} className={inputCls} />
          </F>
        </div>
      </div>

      <details className="rounded-xl border border-white/10 px-4 py-3" open={!!(initial?.service_category || initial?.protocols?.length || initial?.warranty_months != null)}>
        <summary className="cursor-pointer text-[13.5px] text-white/75">Equipment, compatibility &amp; warranty</summary>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <F label="Service" error={fe.service_category}>
            <select name="service_category" defaultValue={initial?.service_category ?? ""} className={inputCls}>
              <option value="">—</option>
              {Object.entries(SERVICE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </F>
          <F label="Installation needs a licensed trade" error={fe.licensed_trade}>
            <select name="licensed_trade" defaultValue={initial?.licensed_trade ?? ""} className={inputCls}>
              <option value="">No / not determined</option>
              <option value="electrical">Electrical</option>
              <option value="plumbing">Plumbing</option>
              <option value="hvac">HVAC</option>
              <option value="solar_battery">Solar &amp; battery</option>
              <option value="low_voltage">Low-voltage</option>
              <option value="roofing">Roofing</option>
            </select>
          </F>
          <F label="Typical installation cost ($ each, internal)" error={fe.install_cost}>
            <input name="install_cost" inputMode="decimal" defaultValue={initial?.install_cost_cents != null ? initial.install_cost_cents / 100 : ""} className={inputCls} />
          </F>
          <F label="Manufacturer warranty (months)" error={fe.warranty_months}>
            <input name="warranty_months" inputMode="numeric" defaultValue={initial?.warranty_months ?? ""} className={inputCls} />
          </F>
          <F label="Manual link" error={fe.manual_url} className="md:col-span-2">
            <input name="manual_url" type="url" defaultValue={initial?.manual_url ?? ""} className={inputCls} placeholder="https://" />
          </F>
          <div className="md:col-span-2">
            <p className="mb-1.5 text-[12.5px] text-white/55">Protocols (from the manufacturer&apos;s specifications)</p>
            <Chips name="protocols" options={PROTOCOLS.map((p) => ({ k: p.k, l: p.l }))} values={initial?.protocols ?? []} />
          </div>
          <div className="md:col-span-2">
            <p className="mb-1.5 text-[12.5px] text-white/55">Platforms the manufacturer lists as supported</p>
            <Chips name="ecosystems" options={ECOSYSTEMS.map((e) => ({ k: e.k, l: e.l }))} values={initial?.ecosystems ?? []} />
          </div>
          <F label="Compatibility notes" error={fe.compatibility_notes} className="md:col-span-2">
            <textarea name="compatibility_notes" defaultValue={initial?.compatibility_notes ?? ""} rows={2} maxLength={1000} className={`${inputCls} resize-y`} placeholder="e.g. Needs a neutral wire. Requires the manufacturer's hub for Alexa." />
          </F>
        </div>
      </details>

      <div className="grid gap-3 md:grid-cols-2">
        <F label="Product page link" error={fe.product_url}>
          <input name="product_url" type="url" defaultValue={initial?.product_url ?? ""} className={inputCls} placeholder="https://" />
        </F>
        <F label="Image link" error={fe.image_url}>
          <input name="image_url" type="url" defaultValue={initial?.image_url ?? ""} className={inputCls} placeholder="https://" />
        </F>
        <F label="Description" error={fe.description} className="md:col-span-2">
          <textarea name="description" defaultValue={initial?.description ?? ""} rows={2} className={`${inputCls} resize-y`} maxLength={2000} />
        </F>
      </div>
      <input type="hidden" name="active" value={initial?.active === false ? "" : "on"} />

      {(state?.error || archiveErr) && <p className="rounded-xl border border-red-400/40 px-4 py-2.5 text-[13px] text-red-200">{state?.error ?? archiveErr}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="inline-flex h-11 items-center rounded-full bg-white px-6 text-[14px] font-medium text-black disabled:opacity-50">
          {pending ? "Saving…" : id ? "Save changes" : "Add product"}
        </button>
        <button type="button" onClick={onDone} className="h-11 rounded-full px-4 text-[14px] text-white/60 hover:text-white">
          Cancel
        </button>
        {id && setActive && (
          <button
            type="button"
            disabled={archiving}
            onClick={() =>
              startArchive(async () => {
                const r = await setActive(id, !initial?.active);
                if (r?.error) setArchiveErr(r.error);
                else onDone();
              })
            }
            className="ml-auto h-11 rounded-full px-4 text-[13px] text-white/50 hover:text-white"
          >
            {initial?.active ? "Archive product" : "Restore product"}
          </button>
        )}
      </div>
    </form>
  );
}

/* ─── Suppliers ────────────────────────────────────────────────────────── */

function Suppliers({ suppliers, products, canEdit, save }: { suppliers: SupplierRow[]; products: ProductRow[]; canEdit: boolean; save: Save }) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const count = (id: string) => products.filter((p) => p.supplier_id === id && p.active).length;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-white/45">Where Model Corp. buys. Internal: homeowners never see suppliers.</p>
        {canEdit && editing !== "new" && (
          <button onClick={() => setEditing("new")} className="inline-flex h-10 shrink-0 items-center rounded-full bg-white px-5 text-[13.5px] font-medium text-black">
            + Add supplier
          </button>
        )}
      </div>
      {editing === "new" && (
        <div className="rounded-[22px] border border-line-strong bg-ink-2 p-5 md:p-6">
          <SupplierForm id={null} save={save} onDone={() => setEditing(null)} />
        </div>
      )}
      {suppliers.length === 0 && editing !== "new" ? (
        <div className="rounded-2xl border border-dashed border-line-strong px-6 py-12 text-center">
          <p className="text-[16px] tracking-tight">No suppliers yet</p>
          <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-white/45">Add the showrooms, distributors and stores you buy from, with your account number and rep.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[22px] border border-line bg-ink-2">
          <ul className="divide-y divide-line">
            {suppliers.map((s) =>
              editing === s.id ? (
                <li key={s.id} className="p-5 md:p-6">
                  <SupplierForm id={s.id} initial={s} save={save} onDone={() => setEditing(null)} />
                </li>
              ) : (
                <li key={s.id}>
                  <button disabled={!canEdit} onClick={() => setEditing(s.id)} className="grid w-full gap-2 px-5 py-4 text-left transition-colors enabled:hover:bg-white/[0.03] md:grid-cols-[1.4fr_1.2fr_auto] md:items-center md:px-6">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] tracking-tight">
                        {s.name}
                        {!s.active && <span className="ml-2 text-[12px] text-white/35">inactive</span>}
                      </p>
                      <p className="truncate text-[12.5px] text-white/45">{[s.contact_name, s.account_number && `Acct ${s.account_number}`].filter(Boolean).join(" · ") || s.website || "No details"}</p>
                    </div>
                    <div className="min-w-0 text-[12.5px] text-white/55">
                      {s.phone && <p className="truncate">{s.phone}</p>}
                      {s.email && <p className="truncate">{s.email}</p>}
                    </div>
                    <span className="font-mono text-[11px] text-white/40">
                      {count(s.id)} product{count(s.id) === 1 ? "" : "s"}
                    </span>
                  </button>
                </li>
              ),
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

function SupplierForm({ id, initial, save, onDone }: { id: string | null; initial?: SupplierRow; save: Save; onDone: () => void }) {
  const [state, action, pending] = useActionState(save.bind(null, id), undefined);
  const fe = state?.fieldErrors ?? {};
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    if (state?.ok) doneRef.current();
  }, [state]);
  return (
    <form action={action} className="space-y-4">
      <p className="text-[15px] tracking-tight">{id ? `Edit ${initial?.name}` : "New supplier"}</p>
      <div className="grid gap-3 md:grid-cols-2">
        <F label="Supplier name" error={fe.name}>
          <input name="name" defaultValue={initial?.name ?? ""} className={inputCls} maxLength={160} required />
        </F>
        <F label="Website" error={fe.website}>
          <input name="website" type="url" defaultValue={initial?.website ?? ""} className={inputCls} placeholder="https://" />
        </F>
        <F label="Rep / contact" error={fe.contact_name}>
          <input name="contact_name" defaultValue={initial?.contact_name ?? ""} className={inputCls} maxLength={120} />
        </F>
        <F label="Account number" error={fe.account_number}>
          <input name="account_number" defaultValue={initial?.account_number ?? ""} className={inputCls} maxLength={80} />
        </F>
        <F label="Phone" error={fe.phone}>
          <input name="phone" type="tel" defaultValue={initial?.phone ?? ""} className={inputCls} maxLength={40} />
        </F>
        <F label="Email" error={fe.email}>
          <input name="email" type="email" defaultValue={initial?.email ?? ""} className={inputCls} maxLength={200} />
        </F>
        <F label="Notes" error={fe.notes} className="md:col-span-2">
          <textarea name="notes" defaultValue={initial?.notes ?? ""} rows={2} className={`${inputCls} resize-y`} maxLength={4000} />
        </F>
      </div>
      <label className="flex items-center gap-2.5 text-[14px] text-white/75">
        <input type="checkbox" name="active" defaultChecked={initial?.active ?? true} className="h-4 w-4 accent-white" /> Active supplier
      </label>
      {state?.error && <p className="rounded-xl border border-red-400/40 px-4 py-2.5 text-[13px] text-red-200">{state.error}</p>}
      <div className="flex items-center gap-3">
        <button disabled={pending} className="inline-flex h-11 items-center rounded-full bg-white px-6 text-[14px] font-medium text-black disabled:opacity-50">
          {pending ? "Saving…" : id ? "Save changes" : "Add supplier"}
        </button>
        <button type="button" onClick={onDone} className="h-11 rounded-full px-4 text-[14px] text-white/60 hover:text-white">
          Cancel
        </button>
      </div>
    </form>
  );
}

function Chips({ name, options, values }: { name: string; options: { k: string; l: string }[]; values: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <label key={o.k} className="cursor-pointer">
          <input type="checkbox" name={name} value={o.k} defaultChecked={values.includes(o.k)} className="peer sr-only" />
          <span className="inline-flex h-8 items-center rounded-full border border-white/15 px-3 text-[12.5px] text-white/70 peer-checked:border-white peer-checked:bg-white peer-checked:text-black">{o.l}</span>
        </label>
      ))}
    </div>
  );
}
