"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import type { PaintState } from "@/app/app/catalog/paints/actions";
import { isDark, paintTitle, type PaintColorRow } from "@/lib/design/paints";
import { Button, Notice, Spinner } from "@/components/ui/form";

type Actions = {
  save: (id: string | null, s: PaintState, f: FormData) => Promise<PaintState>;
  importRows: (s: PaintState, f: FormData) => Promise<PaintState>;
  setActive: (id: string, active: boolean) => Promise<PaintState>;
  remove: (id: string) => Promise<PaintState>;
};

const input = "h-10 w-full rounded-lg border border-white/15 bg-black px-3 text-[14px] outline-none focus:border-white/60";

function PaintForm({ paint, save, onDone }: { paint: PaintColorRow | null; save: Actions["save"]; onDone?: () => void }) {
  const [state, action, pending] = useActionState<PaintState, FormData>(async (s, f) => {
    const r = await save(paint?.id ?? null, s, f);
    if (r?.ok) onDone?.();
    return r;
  }, undefined);
  const [hex, setHex] = useState(paint?.hex ?? "");
  const valid = /^#?[0-9a-fA-F]{6}$/.test(hex);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-6">
      <input name="brand" defaultValue={paint?.brand ?? ""} placeholder="Brand" required className={`${input} sm:col-span-2`} />
      <input name="code" defaultValue={paint?.code ?? ""} placeholder="Code (e.g. SW 7008)" className={input} />
      <input name="name" defaultValue={paint?.name ?? ""} placeholder="Color name" required className={`${input} sm:col-span-2`} />
      <div className="flex items-center gap-2">
        <span className="h-10 w-10 shrink-0 rounded-lg border border-white/15" style={{ background: valid ? (hex.startsWith("#") ? hex : `#${hex}`) : "transparent" }} />
        <input name="hex" value={hex} onChange={(e) => setHex(e.target.value)} placeholder="#EDEAE0" required className={input} />
      </div>
      <input name="collection" defaultValue={paint?.collection ?? ""} placeholder="Collection (optional)" className={`${input} sm:col-span-2`} />
      <input name="lrv" defaultValue={paint?.lrv ?? ""} placeholder="LRV (optional)" inputMode="decimal" className={input} />
      <input name="source_url" defaultValue={paint?.source_url ?? ""} placeholder="Manufacturer page (https://…)" className={`${input} sm:col-span-3`} />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-6">
        <Button type="submit" disabled={pending}>
          {pending && <Spinner />}
          {paint ? "Save color" : "Add color"}
        </Button>
        {state?.error && <Notice tone="error">{state.error}</Notice>}
        {state?.ok && !paint && <Notice>Added.</Notice>}
      </div>
    </form>
  );
}

export function PaintLibrary({ paints, canEdit, actions }: { paints: PaintColorRow[]; canEdit: boolean; actions: Actions }) {
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [imp, importAction, importing] = useActionState<PaintState, FormData>(actions.importRows, undefined);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? paints.filter((p) => paintTitle(p).toLowerCase().includes(s) || p.hex.toLowerCase().includes(s)) : paints;
  }, [paints, q]);
  const run = (fn: () => Promise<PaintState>) => start(async () => setMsg((await fn())?.error ?? null));

  return (
    <div className="space-y-8">
      {canEdit && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-white/10 p-5 sm:p-7">
            <h2 className="text-[17px] font-medium">Add a color</h2>
            <div className="mt-4">
              <PaintForm paint={null} save={actions.save} />
            </div>
          </section>
          <section className="rounded-2xl border border-white/10 p-5 sm:p-7">
            <h2 className="text-[17px] font-medium">Paste many</h2>
            <p className="mt-1 text-[13px] text-white/45">One per line: Brand, Code, Name, Hex, Source link. Comma or tab separated, so you can paste from a spreadsheet.</p>
            <form action={importAction} className="mt-4 space-y-3">
              <textarea name="rows" rows={5} placeholder={"Brand, Code, Name, #HEX, https://manufacturer.example/color-page"} className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-[12.5px]" />
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={importing}>
                  {importing && <Spinner />}
                  Import
                </Button>
                {imp?.error && <Notice tone="error">{imp.error}</Notice>}
                {imp?.ok && <Notice>Imported {imp.added} colors.</Notice>}
              </div>
            </form>
          </section>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by brand, code, name or hex" className="h-10 min-w-[260px] flex-1 rounded-full border border-white/15 bg-black px-4 text-[14px] outline-none focus:border-white/50" />
        <p className="text-[13px] text-white/45">
          {paints.filter((p) => p.active).length} in the studio · {paints.length} total
        </p>
      </div>
      {msg && <Notice tone="error">{msg}</Notice>}

      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center">
          <p className="text-[15px]">No brand colors yet.</p>
          <p className="mt-2 text-[13px] text-white/45">Until you add some, the studio offers its generic palette. Start with the colors you recommend most.</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {list.map((p) => (
            <li key={p.id} className={`overflow-hidden rounded-2xl border border-white/10 ${p.active ? "" : "opacity-50"}`}>
              <div className={`flex h-28 items-end p-4 ${isDark(p.hex) ? "text-white" : "text-black"}`} style={{ background: p.hex }}>
                <span className="font-mono text-[11px] uppercase tracking-[0.1em]">{p.hex}</span>
              </div>
              <div className="p-4">
                <p className="text-[14.5px] font-medium">{p.name}</p>
                <p className="text-[12.5px] text-white/50">
                  {[p.brand, p.code].filter(Boolean).join(" · ")}
                  {p.lrv != null && ` · LRV ${p.lrv}`}
                </p>
                {p.source_url && (
                  <a href={p.source_url} target="_blank" rel="noreferrer noopener" className="mt-1 block truncate text-[12px] text-white/40 underline-offset-2 hover:underline">
                    Source
                  </a>
                )}
                {canEdit && (
                  <div className="mt-3 flex flex-wrap gap-3 text-[12.5px] text-white/60">
                    <button type="button" onClick={() => setEditing(editing === p.id ? null : p.id)} className="hover:text-white">
                      {editing === p.id ? "Close" : "Edit"}
                    </button>
                    <button type="button" disabled={busy} onClick={() => run(() => actions.setActive(p.id, !p.active))} className="hover:text-white">
                      {p.active ? "Hide from studio" : "Show in studio"}
                    </button>
                    <button type="button" disabled={busy} onClick={() => confirm(`Delete ${paintTitle(p)}? Saved designs keep the color.`) && run(() => actions.remove(p.id))} className="hover:text-red-300">
                      Delete
                    </button>
                  </div>
                )}
                {editing === p.id && (
                  <div className="mt-4 border-t border-white/10 pt-4">
                    <PaintForm paint={p} save={actions.save} onDone={() => setEditing(null)} />
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
