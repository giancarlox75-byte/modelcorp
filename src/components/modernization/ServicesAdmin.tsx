"use client";

import { useState } from "react";
import type { JobState } from "@/app/app/jobsite/actions";
import { ActionForm, Label, inputCls } from "@/components/jobsite/kit";
import { packageRange, type ServiceCategory, type SmartPackage } from "@/lib/modernization";

type Act = (s: JobState, f: FormData) => Promise<JobState>;
const dollars = (c: number | null) => (c == null ? "" : String(c / 100));

export function ServicesAdmin({
  categories,
  packages,
  canEdit,
  actions,
}: {
  categories: ServiceCategory[];
  packages: SmartPackage[];
  canEdit: boolean;
  actions: { saveCategory: Act; savePackage: Act };
}) {
  const [addCat, setAddCat] = useState(false);
  const [addPkg, setAddPkg] = useState(false);
  return (
    <div className="space-y-16">
      <section>
        <div className="flex items-end justify-between gap-4 border-b border-line pb-3">
          <h2 className="text-[20px] tracking-[-0.02em]">Service categories</h2>
          {canEdit && (
            <button onClick={() => setAddCat((v) => !v)} className="text-[13px] text-white/60 hover:text-white">
              {addCat ? "Cancel" : "+ Add category"}
            </button>
          )}
        </div>
        {addCat && (
          <div className="mt-4 rounded-2xl border border-line p-5">
            <CategoryForm action={actions.saveCategory} onDone={() => setAddCat(false)} />
          </div>
        )}
        <ul className="divide-y divide-line">
          {categories.map((c) => (
            <li key={c.key} className="py-4">
              {canEdit ? (
                <details>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
                    <span>
                      <span className="text-[15.5px]">{c.label}</span>
                      <span className="ml-3 font-mono text-[11px] text-white/40">{c.key}</span>
                      {!c.active && <span className="ml-3 text-[12px] text-amber-200/80">Hidden</span>}
                    </span>
                    <span className="text-[12px] text-white/45">Edit</span>
                  </summary>
                  <div className="mt-4">
                    <CategoryForm c={c} action={actions.saveCategory} />
                  </div>
                </details>
              ) : (
                <p>
                  <span className="text-[15.5px]">{c.label}</span>
                  {c.description && <span className="mt-1 block text-[13.5px] text-white/55">{c.description}</span>}
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <div className="flex items-end justify-between gap-4 border-b border-line pb-3">
          <h2 className="text-[20px] tracking-[-0.02em]">SmartLiving packages</h2>
          {canEdit && (
            <button onClick={() => setAddPkg((v) => !v)} className="text-[13px] text-white/60 hover:text-white">
              {addPkg ? "Cancel" : "+ Add package"}
            </button>
          )}
        </div>
        {addPkg && (
          <div className="mt-4 rounded-2xl border border-line p-5">
            <PackageForm action={actions.savePackage} onDone={() => setAddPkg(false)} />
          </div>
        )}
        <ul className="divide-y divide-line">
          {packages.map((p) => (
            <li key={p.id} className="py-4">
              <details>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
                  <span>
                    <span className="text-[15.5px]">{p.name}</span>
                    <span className="ml-3 tabular-nums text-[13px] text-white/55">{packageRange(p) ?? "No range"}</span>
                    {!p.available && <span className="ml-3 text-[12px] text-amber-200/80">Not on website</span>}
                  </span>
                  <span className="text-[12px] text-white/45">{canEdit ? "Edit" : "View"}</span>
                </summary>
                <div className="mt-4">
                  {canEdit ? (
                    <PackageForm p={p} action={actions.savePackage} />
                  ) : (
                    <ul className="list-disc space-y-1 pl-5 text-[14px] text-white/70">
                      {p.inclusions.map((x) => (
                        <li key={x}>{x}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </details>
            </li>
          ))}
          {packages.length === 0 && <li className="py-6 text-[14px] text-white/50">No packages yet. The website hides the packages section until one is available.</li>}
        </ul>
      </section>
    </div>
  );
}

function CategoryForm({ c, action, onDone }: { c?: ServiceCategory; action: Act; onDone?: () => void }) {
  return (
    <ActionForm action={action} submit={c ? "Save category" : "Add category"} successText={c ? "Saved." : undefined} onDone={onDone}>
      {c ? <input type="hidden" name="key" value={c.key} /> : <input type="hidden" name="new" value="1" />}
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_110px]">
        {!c && (
          <label>
            <Label hint="permanent, e.g. pools">Key</Label>
            <input name="key" required pattern="[a-z][a-z0-9_]{1,39}" className={inputCls} />
          </label>
        )}
        <label className={c ? "sm:col-span-2" : ""}>
          <Label>Name</Label>
          <input name="label" required maxLength={80} defaultValue={c?.label} className={inputCls} />
        </label>
        <label>
          <Label>Order</Label>
          <input name="sort" type="number" min={0} defaultValue={c?.sort ?? 100} className={inputCls} />
        </label>
      </div>
      <label className="block">
        <Label>Description</Label>
        <textarea name="description" rows={2} maxLength={600} defaultValue={c?.description ?? ""} className={inputCls} />
      </label>
      <label className="flex items-center gap-2 text-[14px] text-white/75">
        <input type="checkbox" name="active" defaultChecked={c?.active ?? true} className="h-4 w-4 accent-white" /> Active (offered on new leads and projects)
      </label>
    </ActionForm>
  );
}

function PackageForm({ p, action, onDone }: { p?: SmartPackage; action: Act; onDone?: () => void }) {
  return (
    <ActionForm action={action} submit={p ? "Save package" : "Add package"} successText={p ? "Saved. The website updates within a few minutes." : undefined} onDone={onDone}>
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <label>
          <Label>Name</Label>
          <input name="name" required maxLength={80} defaultValue={p?.name} className={inputCls} />
        </label>
        <label>
          <Label hint="used in links">Slug</Label>
          <input name="slug" required pattern="[a-z0-9-]{1,40}" defaultValue={p?.slug} className={inputCls} />
        </label>
        <label>
          <Label>Order</Label>
          <input name="sort" type="number" min={0} defaultValue={p?.sort ?? 100} className={inputCls} />
        </label>
      </div>
      <label className="block">
        <Label>Tagline</Label>
        <input name="tagline" maxLength={160} defaultValue={p?.tagline ?? ""} className={inputCls} />
      </label>
      <label className="block">
        <Label>Description</Label>
        <textarea name="description" rows={2} maxLength={1200} defaultValue={p?.description ?? ""} className={inputCls} />
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <label>
          <Label hint="$">Typical range, low</Label>
          <input name="price_min" inputMode="decimal" defaultValue={dollars(p?.price_min_cents ?? null)} className={inputCls} />
        </label>
        <label>
          <Label hint="$">Typical range, high</Label>
          <input name="price_max" inputMode="decimal" defaultValue={dollars(p?.price_max_cents ?? null)} className={inputCls} />
        </label>
        <label className="flex items-end gap-2 pb-3 text-[14px] text-white/75">
          <input type="checkbox" name="price_open_ended" defaultChecked={p?.price_open_ended ?? false} className="h-4 w-4 accent-white" /> Show “+” after the high end
        </label>
      </div>
      <label className="block">
        <Label hint="shown under the package">Price note</Label>
        <input name="price_note" maxLength={400} defaultValue={p?.price_note ?? ""} className={inputCls} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          <Label hint="one per line">What&apos;s included</Label>
          <textarea name="inclusions" rows={7} defaultValue={p?.inclusions.join("\n") ?? ""} className={inputCls} />
        </label>
        <label>
          <Label hint="one per line">Optional upgrades</Label>
          <textarea name="optional_upgrades" rows={7} defaultValue={p?.optional_upgrades.join("\n") ?? ""} className={inputCls} />
        </label>
      </div>
      <label className="block">
        <Label hint="optional, /path or https://">Image</Label>
        <input name="image_url" maxLength={1000} defaultValue={p?.image_url ?? ""} className={inputCls} />
      </label>
      <label className="flex items-center gap-2 text-[14px] text-white/75">
        <input type="checkbox" name="available" defaultChecked={p?.available ?? true} className="h-4 w-4 accent-white" /> Show on the website
      </label>
    </ActionForm>
  );
}
