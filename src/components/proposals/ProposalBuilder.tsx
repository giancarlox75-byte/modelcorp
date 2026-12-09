"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ProposalDocument } from "./ProposalDocument";
import { ITEM_KINDS, PROPOSAL_STATUS, breakdown, partnerPerformedBy, partnerTerms, paymentAmounts, scopeFromEstimate, sectionFromPackage, sectionsFromEstimate, sectionsFromQuote, totalOf, usd, type ItemKind, type ProposalContent, type ProposalItem } from "@/lib/proposals/types";
import { TRADE_LABEL, type Trade } from "@/lib/finance/types";
import { site } from "@/lib/site";

const siteName = site.name;
import type { ProposalActionResult, ProposalDraft } from "@/app/app/projects/[id]/proposal/actions";

const input = "w-full rounded-xl border border-line-strong bg-transparent px-3.5 py-2.5 text-[15px] text-white placeholder:text-white/25 outline-none transition-colors focus:border-white";
const label = "font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45";

export interface EstimateForProposal {
  id: string;
  total_cents: number;
  created_at: string;
  lines: { category: string; label: string; basis?: string; amount: number }[];
  contingency: number;
}
export interface ProposalSummary {
  id: string;
  revision: number;
  status: string;
  total_cents: number | null;
  sent_at: string | null;
  signed_at: string | null;
  signer_name: string | null;
  declined_at: string | null;
  decline_reason: string | null;
  change_request?: string | null;
  change_requested_at?: string | null;
  viewed_at: string | null;
  public_token: string | null;
}

interface Props {
  projectId: string;
  project: { name: string; address: string | null };
  estimate: EstimateForProposal | null;
  initial: {
    id: string | null;
    revision: number;
    title: string;
    markup_pct: number;
    valid_until: string | null;
    estimate_id: string | null;
    content: ProposalContent;
    delivery_model: "partner_gc_prime" | "modelcorp_prime";
    contractor_id: string | null;
    quote_id: string | null;
    fee_pct: number;
    contractor_price_cents: number | null;
    contractor_approved: boolean;
  };
  quotes: { id: string; contractor_id: string; contractor: string; status: string; revision: number; total_cents: number; items: { description: string; trade?: string; amount_cents: number }[] }[];
  contractors: { id: string; name: string; verified: boolean }[];
  /** SmartLiving packages that can be added as a section. */
  packages?: { slug: string; name: string; inclusions: string[]; optional_upgrades: string[] }[];
  history: ProposalSummary[];
  siteUrl: string;
  customer: { name: string | null; email: string | null; phone: string | null };
  signed: boolean;
  actions: {
    save: (projectId: string, d: ProposalDraft) => Promise<ProposalActionResult>;
    send: (projectId: string, id: string) => Promise<ProposalActionResult>;
    discard: (projectId: string, id: string) => Promise<ProposalActionResult>;
  };
}

const dollars = (cents: number) => (cents / 100).toString();
const toCents = (s: string) => {
  const n = Number(s.replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
};

function Area({ value, onChange, rows = 5, placeholder }: { value: string; onChange: (v: string) => void; rows?: number; placeholder?: string }) {
  return <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows} placeholder={placeholder} className={`${input} mt-2 leading-relaxed`} />;
}

export function ProposalBuilder({ projectId, project, estimate, initial, history, siteUrl, customer, signed, actions, quotes, contractors, packages = [] }: Props) {
  const router = useRouter();
  const [draftId, setDraftId] = useState(initial.id);
  const [title, setTitle] = useState(initial.title);
  const [markup, setMarkup] = useState(initial.markup_pct);
  const [delivery, setDelivery] = useState(initial.delivery_model);
  const partner = delivery === "partner_gc_prime";
  const [contractorId, setContractorId] = useState(initial.contractor_id);
  const [quoteId, setQuoteId] = useState(initial.quote_id);
  const [feePct, setFeePct] = useState(initial.fee_pct);
  const [contractorPrice, setContractorPrice] = useState<number | null>(initial.contractor_price_cents);
  const [approved, setApproved] = useState(initial.contractor_approved);
  const contractorName = contractors.find((k) => k.id === contractorId)?.name ?? null;
  const [validUntil, setValidUntil] = useState(initial.valid_until ?? "");
  const [c, setC] = useState<ProposalContent>(initial.content);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [sentToken, setSentToken] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState<string | null>(null);

  const total = totalOf(c);
  const pctSum = c.payments.reduce((a, m) => a + (Number(m.pct) || 0), 0);
  const amounts = useMemo(() => paymentAmounts(total, c.payments), [total, c.payments]);
  const cost = estimate?.total_cents ?? null;
  const margin = cost != null && total > 0 ? (total - cost) / total : null;

  const set = <K extends keyof ProposalContent>(k: K, v: ProposalContent[K]) => setC((p) => ({ ...p, [k]: v }));
  const setSection = (si: number, f: (s: ProposalContent["sections"][number]) => ProposalContent["sections"][number]) =>
    set("sections", c.sections.map((s, i) => (i === si ? f(s) : s)));

  const reprice = () => {
    if (!estimate) return;
    set("sections", sectionsFromEstimate(estimate.lines, estimate.contingency, markup));
    if (!c.scope.trim()) set("scope", scopeFromEstimate(estimate.lines));
  };

  const draft = (): ProposalDraft => ({
    title,
    estimate_id: estimate?.id ?? initial.estimate_id,
    markup_pct: markup,
    valid_until: validUntil || null,
    content: c,
    delivery_model: delivery,
    contractor_id: partner ? contractorId : null,
    quote_id: partner ? quoteId : null,
    fee_pct: partner ? feePct : null,
    contractor_price_cents: partner ? contractorPrice : null,
    contractor_approved: partner && approved,
  });
  const fee = partner && contractorPrice != null ? total - breakdown(c).tax - contractorPrice : null;

  // Partner: the customer price is the contractor's quote grossed up by Model Corp.'s fee.
  const priceFromQuote = (qid: string) => {
    const q = quotes.find((x) => x.id === qid);
    if (!q) return;
    setQuoteId(q.id);
    setContractorId(q.contractor_id);
    setContractorPrice(q.total_cents);
    setApproved(false);
    setC((p) => ({
      ...p,
      sections: sectionsFromQuote(q.items, feePct, (t) => TRADE_LABEL[t as Trade] ?? t),
      terms: partnerTerms(q.contractor, siteName),
      performed_by: partnerPerformedBy(q.contractor, siteName),
    }));
  };
  const chooseContractor = (id: string) => {
    setContractorId(id || null);
    setQuoteId(null);
    setApproved(false);
    const n = contractors.find((k) => k.id === id)?.name;
    if (n) setC((p) => ({ ...p, terms: partnerTerms(n, siteName), performed_by: partnerPerformedBy(n, siteName) }));
  };

  const save = (then?: (id: string) => Promise<void>) =>
    start(async () => {
      setMsg(null);
      const r = await actions.save(projectId, draft());
      if (!r.ok) return setMsg({ tone: "err", text: r.error });
      setDraftId(r.id);
      if (then) await then(r.id);
      else setMsg({ tone: "ok", text: "Draft saved." });
      router.refresh();
    });

  const send = () => {
    if (!confirm(`Send this proposal (${usd(total)}) to the customer? They'll be able to open, sign or decline it from the link.`)) return;
    save(async (id) => {
      const r = await actions.send(projectId, id);
      if (!r.ok) return setMsg({ tone: "err", text: r.error });
      setSentToken(r.token ?? null);
      setDraftId(null);
      setMsg({ tone: "ok", text: "Sent. Share the link below with the customer." });
    });
  };

  const discard = () => {
    if (!draftId || !confirm("Delete this unsent draft?")) return;
    start(async () => {
      const r = await actions.discard(projectId, draftId);
      if (!r.ok) return setMsg({ tone: "err", text: r.error });
      setDraftId(null);
      router.refresh();
      setMsg({ tone: "ok", text: "Draft deleted." });
    });
  };

  const linkFor = (t: string) => `${siteUrl}/p/${t}`;
  const copy = async (t: string) => {
    await navigator.clipboard.writeText(linkFor(t));
    setCopied(t);
    setTimeout(() => setCopied(null), 1800);
  };
  const shareText = (t: string) => `Hi${customer.name ? ` ${customer.name.split(" ")[0]}` : ""}, here is your proposal for ${project.name}. You can review and sign it here: ${linkFor(t)}`;

  const ShareRow = ({ t }: { t: string }) => (
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" onClick={() => copy(t)} className="inline-flex h-9 items-center rounded-full bg-white px-4 text-[12.5px] font-medium text-black">
        {copied === t ? "Copied ✓" : "Copy link"}
      </button>
      {customer.email && (
        <a href={`mailto:${customer.email}?subject=${encodeURIComponent(`Your proposal: ${project.name}`)}&body=${encodeURIComponent(shareText(t))}`} className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[12.5px] text-white/80 hover:border-white">
          Email
        </a>
      )}
      {customer.phone && (
        <a href={`sms:${customer.phone.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(shareText(t))}`} className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[12.5px] text-white/80 hover:border-white">
          Text
        </a>
      )}
      <a href={`/p/${t}`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[12.5px] text-white/80 hover:border-white">
        Open customer view ↗
      </a>
    </div>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="lg:col-span-8">
        {signed ? (
          <p className="rounded-2xl border border-line p-5 text-[14px] text-white/70">This project&apos;s proposal is signed. Changes after signing go through a change order. The signed proposal is in the history.</p>
        ) : (
          <>
            <div className="mb-6 flex items-center gap-2">
              {(["edit", "preview"] as const).map((v) => (
                <button key={v} type="button" onClick={() => setView(v)} className={`h-9 rounded-full px-4 text-[13px] ${view === v ? "bg-white text-black" : "border border-line-strong text-white/65 hover:text-white"}`}>
                  {v === "edit" ? "Edit" : "Customer preview"}
                </button>
              ))}
              <span className="ml-auto font-mono text-[11px] text-white/40">{draftId ? `Draft · rev. ${initial.revision}` : `New · rev. ${initial.revision}`}</span>
            </div>

            {view === "preview" ? (
              <ProposalDocument title={title} revision={initial.revision} content={partner && contractorName ? { ...c, contractor: c.contractor?.name === contractorName ? c.contractor : { name: contractorName } } : { ...c, contractor: null }} project={project} sentAt={new Date().toISOString()} validUntil={validUntil || null} />
            ) : (
              <div className="space-y-8">
                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="block sm:col-span-2">
                    <span className={label}>Title</span>
                    <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} className={`${input} mt-2`} />
                  </label>
                  <label className="block">
                    <span className={label}>Valid until</span>
                    <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className={`${input} mt-2 [color-scheme:dark]`} />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(["partner_gc_prime", "modelcorp_prime"] as const).map((m) => (
                    <button key={m} type="button" onClick={() => { setDelivery(m); setApproved(false); }} className={`h-9 rounded-full px-4 text-[12.5px] ${delivery === m ? "bg-white text-black" : "border border-line-strong text-white/60 hover:text-white"}`}>
                      {m === "partner_gc_prime" ? "Contractor holds the contract" : "Model Corp. holds the contract"}
                    </button>
                  ))}
                </div>
                {partner ? (
                  <div className="space-y-4 rounded-2xl border border-line bg-ink-2 p-5">
                    <p className="text-[13px] leading-relaxed text-white/55">The homeowner signs with the contractor and pays them. Price it from the contractor&apos;s quote plus your fee; the contractor nets exactly what they quoted.</p>
                    {quotes.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {quotes.map((q) => (
                          <button key={q.id} type="button" onClick={() => priceFromQuote(q.id)} className={`rounded-xl border px-3.5 py-2 text-left text-[12.5px] ${quoteId === q.id ? "border-white bg-white/[0.06]" : "border-line-strong hover:border-white/50"}`}>
                            <span className="block text-white">{q.contractor}</span>
                            <span className="text-white/50">
                              Quote rev. {q.revision} · {usd(q.total_cents)}
                              {q.status === "accepted" ? " · awarded" : ""}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {quotes.length === 0 && (
                      <p className="text-[13px] text-white/50">
                        No general contractor quote yet. <Link href={`/app/projects/${projectId}/bids`} className="underline underline-offset-2">Get a quote</Link> so the price is the contractor&apos;s real price, or choose the contractor and enter their price below.
                      </p>
                    )}
                    <div className="grid gap-4 sm:grid-cols-3">
                      <label className="block">
                        <span className={label}>Contractor (holds the agreement)</span>
                        <select value={contractorId ?? ""} onChange={(e) => chooseContractor(e.target.value)} className={`${input} mt-2 [color-scheme:dark]`}>
                          <option value="">Choose…</option>
                          {contractors.map((k) => (
                            <option key={k.id} value={k.id}>
                              {k.name}
                              {k.verified ? "" : " · not verified"}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className={label}>Contractor&apos;s price</span>
                        <div className="relative mt-2">
                          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35">$</span>
                          <input inputMode="decimal" key={`cp-${contractorPrice}`} defaultValue={contractorPrice != null ? dollars(contractorPrice) : ""} onBlur={(e) => { setContractorPrice(e.target.value.trim() ? toCents(e.target.value) : null); setApproved(false); }} className={`${input} pl-7 tabular-nums`} />
                        </div>
                      </label>
                      <label className="block">
                        <span className={label}>Your fee (% of customer price)</span>
                        <div className="mt-2 flex items-center gap-2">
                          <input type="number" min={0} max={50} step={0.5} value={feePct} onChange={(e) => setFeePct(Math.max(0, Math.min(50, Number(e.target.value) || 0)))} className={`${input} w-24`} />
                          <span className="text-white/50">%</span>
                          {quoteId && (
                            <button type="button" onClick={() => priceFromQuote(quoteId)} className="text-[12px] text-white/55 underline-offset-2 hover:text-white hover:underline">
                              Reprice
                            </button>
                          )}
                        </div>
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-x-8 gap-y-1 border-t border-line pt-4 text-[13px]">
                      <span className="text-white/55">
                        Customer pays <span className="tabular-nums text-white">{usd(total)}</span>
                      </span>
                      <span className="text-white/55">
                        Contractor nets <span className="tabular-nums text-white">{usd(contractorPrice)}</span>
                      </span>
                      <span className={fee != null && fee < 0 ? "text-red-300" : "text-white/55"}>
                        Model Corp. fee <span className="tabular-nums text-white">{fee == null ? "—" : usd(fee)}</span>
                        {fee != null && total > 0 && ` (${((fee / total) * 100).toFixed(1)}%)`} <span className="text-white/30">staff only</span>
                      </span>
                    </div>
                    <label className="flex items-start gap-3 text-[13.5px] text-white/75">
                      <input type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)} className="mt-1 accent-white" />
                      <span>{contractorName ?? "The contractor"} reviewed and approved this proposal: scope, price, payment schedule and terms. (Required to send. Any price change clears it.)</span>
                    </label>
                  </div>
                ) : (
                <div className="rounded-2xl border border-line bg-ink-2 p-5">
                    <div className="flex flex-wrap items-end gap-4">
                      <label className="block">
                        <span className={label}>Markup on estimate</span>
                        <div className="mt-2 flex items-center gap-2">
                          <input type="number" min={0} max={300} step={1} value={markup} onChange={(e) => setMarkup(Math.max(0, Math.min(300, Number(e.target.value) || 0)))} className={`${input} w-24`} />
                          <span className="text-white/50">%</span>
                        </div>
                      </label>
                      <button type="button" onClick={reprice} disabled={!estimate} className="h-11 rounded-full border border-line-strong px-5 text-[13px] text-white/80 hover:border-white disabled:opacity-40">
                        {c.sections.length ? "Reprice from estimate" : "Build price from estimate"}
                      </button>
                      <div className="ml-auto text-right text-[12.5px] text-white/50">
                        <p>Cost basis {cost != null ? usd(cost) : "—"} <span className="text-white/30">(staff only)</span></p>
                        <p className="mt-0.5">Margin {margin != null ? `${(margin * 100).toFixed(1)}%` : "—"}</p>
                      </div>
                    </div>
                    {!estimate && (
                      <p className="mt-3 text-[13px] text-white/50">
                        No saved estimate yet. <Link href={`/app/projects/${projectId}/studio`} className="underline underline-offset-2">Save one in the 3D studio</Link>, or enter prices by hand below.
                      </p>
                    )}
                    {c.sections.length > 0 && estimate && <p className="mt-3 text-[12px] text-white/40">Repricing replaces the price sections below with the estimate × markup. Hand edits to prices are lost.</p>}
                  </div>
                )}

                <label className="block">
                  <span className={label}>Introduction</span>
                  <Area value={c.intro} onChange={(v) => set("intro", v)} rows={3} />
                </label>

                <div>
                  <div className="flex items-center justify-between gap-4">
                    <span className={label}>Price · {usd(total)}</span>
                    <label className="flex items-center gap-2 text-[13px] text-white/60">
                      <input type="checkbox" checked={c.show_line_prices} onChange={(e) => set("show_line_prices", e.target.checked)} className="accent-white" />
                      Show line prices to customer
                    </label>
                  </div>
                  <div className="mt-3 space-y-4">
                    {c.sections.map((sec, si) => (
                      <div key={si} className="rounded-2xl border border-line p-4">
                        <div className="flex gap-2">
                          <input value={sec.title} onChange={(e) => setSection(si, (s) => ({ ...s, title: e.target.value }))} className={`${input} font-medium`} />
                          <label className="flex shrink-0 items-center gap-1.5 px-1 text-[12px] text-white/55" title="Sales tax applies to this section">
                            <input type="checkbox" checked={!!sec.taxable} onChange={(e) => setSection(si, (s) => ({ ...s, taxable: e.target.checked }))} className="accent-white" />
                            Taxable
                          </label>
                          <button type="button" onClick={() => set("sections", c.sections.filter((_, i) => i !== si))} className="shrink-0 rounded-xl border border-line-strong px-3 text-[12px] text-white/50 hover:text-white" aria-label="Remove section">
                            Remove
                          </button>
                        </div>
                        <div className="mt-3 space-y-2">
                          {sec.items.map((it, ii) => {
                            const upd = (patch: Partial<ProposalItem>) =>
                              setSection(si, (s) => ({
                                ...s,
                                items: s.items.map((x, j) => {
                                  if (j !== ii) return x;
                                  const n = { ...x, ...patch };
                                  if (n.qty != null && n.unit_cents != null) n.amount_cents = Math.round(n.qty * n.unit_cents);
                                  return n;
                                }),
                              }));
                            const computed = it.qty != null && it.unit_cents != null;
                            return (
                              <div key={ii} className={`rounded-xl ${it.optional ? "border border-dashed border-white/20 p-2" : ""}`}>
                                <div className="flex gap-2">
                                  <input value={it.label} onChange={(e) => upd({ label: e.target.value })} placeholder="Description" className={`${input} text-[14px]`} />
                                  <div className="relative w-36 shrink-0">
                                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35">$</span>
                                    <input
                                      inputMode="decimal"
                                      readOnly={computed}
                                      title={computed ? "Quantity × unit price" : undefined}
                                      defaultValue={dollars(it.amount_cents)}
                                      key={`${si}-${ii}-${it.amount_cents}`}
                                      onBlur={(e) => !computed && upd({ amount_cents: toCents(e.target.value) })}
                                      className={`${input} pl-7 text-right text-[14px] tabular-nums ${computed ? "text-white/60" : ""}`}
                                    />
                                  </div>
                                  <button type="button" onClick={() => setSection(si, (s) => ({ ...s, items: s.items.filter((_, j) => j !== ii) }))} className="shrink-0 px-2 text-white/35 hover:text-white" aria-label="Remove line">
                                    ×
                                  </button>
                                </div>
                                <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-1 text-[12px] text-white/55">
                                  <select value={it.kind ?? ""} onChange={(e) => upd({ kind: (e.target.value || undefined) as ItemKind | undefined })} aria-label="Line type" className="h-8 rounded-lg border border-white/10 bg-ink px-2 text-[12px] outline-none">
                                    <option value="">Type…</option>
                                    {Object.entries(ITEM_KINDS).map(([k, v]) => (
                                      <option key={k} value={k}>
                                        {v}
                                      </option>
                                    ))}
                                  </select>
                                  <input
                                    inputMode="decimal"
                                    aria-label="Quantity"
                                    placeholder="Qty"
                                    defaultValue={it.qty ?? ""}
                                    key={`q-${si}-${ii}-${it.qty ?? ""}`}
                                    onBlur={(e) => {
                                      const v = e.target.value.trim();
                                      const n = Number(v);
                                      upd({ qty: v === "" || !Number.isFinite(n) || n < 0 ? undefined : n });
                                    }}
                                    className="h-8 w-16 rounded-lg border border-white/10 bg-transparent px-2 text-right tabular-nums outline-none"
                                  />
                                  <span>×</span>
                                  <input
                                    inputMode="decimal"
                                    aria-label="Unit price"
                                    placeholder="Unit $"
                                    defaultValue={it.unit_cents != null ? dollars(it.unit_cents) : ""}
                                    key={`u-${si}-${ii}-${it.unit_cents ?? ""}`}
                                    onBlur={(e) => upd({ unit_cents: e.target.value.trim() === "" ? undefined : toCents(e.target.value) })}
                                    className="h-8 w-24 rounded-lg border border-white/10 bg-transparent px-2 text-right tabular-nums outline-none"
                                  />
                                  <label className="ml-auto flex items-center gap-1.5" title="Shown to the customer but not included in the total">
                                    <input type="checkbox" checked={!!it.optional} onChange={(e) => upd({ optional: e.target.checked || undefined })} className="accent-white" />
                                    Optional upgrade
                                  </label>
                                </div>
                              </div>
                            );
                          })}
                          <button type="button" onClick={() => setSection(si, (s) => ({ ...s, items: [...s.items, { label: "", amount_cents: 0 }] }))} className="text-[12.5px] text-white/55 hover:text-white">
                            + Add line
                          </button>
                        </div>
                      </div>
                    ))}
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => set("sections", [...c.sections, { title: "New section", items: [{ label: "", amount_cents: 0 }] }])} className="h-10 rounded-full border border-dashed border-line-strong px-4 text-[13px] text-white/60 hover:text-white">
                        + Add section
                      </button>
                      {packages.length > 0 && (
                        <select
                          value=""
                          onChange={(e) => {
                            const p = packages.find((x) => x.slug === e.target.value);
                            if (p) set("sections", [...c.sections, sectionFromPackage(p)]);
                          }}
                          aria-label="Add a SmartLiving package"
                          className="h-10 rounded-full border border-dashed border-line-strong bg-ink px-4 text-[13px] text-white/60 outline-none hover:text-white"
                        >
                          <option value="">+ Add a SmartLiving package…</option>
                          {packages.map((p) => (
                            <option key={p.slug} value={p.slug}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                    {packages.length > 0 && <p className="text-[12px] text-white/40">A package adds its inclusions as lines to price from your equipment and installation costs; its upgrades come in as optional lines.</p>}
                    <div className="grid gap-3 rounded-2xl border border-line p-4 sm:grid-cols-[1fr_9rem_7rem]">
                      <input value={c.discount_label ?? ""} onChange={(e) => set("discount_label", e.target.value)} placeholder="Discount reason (optional)" className={`${input} text-[14px]`} />
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35">−$</span>
                        <input inputMode="decimal" aria-label="Discount amount" defaultValue={c.discount_cents ? dollars(c.discount_cents) : ""} key={`disc-${c.discount_cents ?? 0}`} onBlur={(e) => set("discount_cents", toCents(e.target.value))} placeholder="0" className={`${input} pl-8 text-right text-[14px] tabular-nums`} />
                      </div>
                      <div className="relative">
                        <input inputMode="decimal" aria-label="Sales tax rate" defaultValue={c.tax_pct ? String(c.tax_pct) : ""} key={`tax-${c.tax_pct ?? 0}`} onBlur={(e) => set("tax_pct", Math.min(Math.max(Number(e.target.value.replace(/[^0-9.]/g, "")) || 0, 0), 25))} placeholder="0" className={`${input} pr-12 text-right text-[14px] tabular-nums`} />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-white/35">% tax</span>
                      </div>
                      <p className="text-[12px] text-white/40 sm:col-span-3">
                        {(() => {
                          const b = breakdown(c);
                          return `Subtotal ${usd(b.subtotal)}${b.discount ? ` · discount −${usd(b.discount)}` : ""}${b.tax ? ` · tax ${usd(b.tax)} on ${usd(b.taxable)}` : ""} · total ${usd(b.total)}. Tax applies only to sections marked taxable; use the rate the contractor collects where the work is done.`;
                        })()}
                      </p>
                    </div>
                  </div>
                </div>

                <label className="block">
                  <span className={label}>Scope of work · one item per line</span>
                  <Area value={c.scope} onChange={(v) => set("scope", v)} rows={8} placeholder="Remove existing vanity and tile…" />
                </label>
                <label className="block">
                  <span className={label}>Not included · one per line</span>
                  <Area value={c.exclusions} onChange={(v) => set("exclusions", v)} />
                </label>
                <label className="block">
                  <span className={label}>Assumptions · one per line</span>
                  <Area value={c.assumptions} onChange={(v) => set("assumptions", v)} />
                </label>

                <div>
                  <span className={label}>
                    Payment schedule · <span className={Math.abs(pctSum - 100) > 0.001 ? "text-red-300" : ""}>{pctSum}% of 100%</span>
                  </span>
                  <div className="mt-3 space-y-2">
                    {c.payments.map((m, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <input value={m.label} onChange={(e) => set("payments", c.payments.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} className={`${input} text-[14px]`} />
                        <input type="number" min={0} max={100} step={1} value={m.pct} onChange={(e) => set("payments", c.payments.map((x, j) => (j === i ? { ...x, pct: Math.max(0, Math.min(100, Number(e.target.value) || 0)) } : x)))} className={`${input} w-20 shrink-0 text-right text-[14px]`} />
                        <span className="w-24 shrink-0 text-right text-[13px] tabular-nums text-white/50">{usd(amounts[i])}</span>
                        <button type="button" onClick={() => set("payments", c.payments.filter((_, j) => j !== i))} className="shrink-0 px-2 text-white/35 hover:text-white" aria-label="Remove payment">
                          ×
                        </button>
                      </div>
                    ))}
                    <button type="button" onClick={() => set("payments", [...c.payments, { label: "Milestone", pct: 0 }])} className="text-[12.5px] text-white/55 hover:text-white">
                      + Add payment
                    </button>
                  </div>
                </div>

                <label className="block">
                  <span className={label}>Who does the work</span>
                  <Area value={c.performed_by} onChange={(v) => set("performed_by", v)} rows={2} />
                </label>
                <label className="block">
                  <span className={label}>Terms · one per line</span>
                  <Area value={c.terms} onChange={(v) => set("terms", v)} rows={6} />
                </label>
              </div>
            )}

            {msg && <p className={`mt-6 rounded-xl border px-4 py-3 text-[13.5px] ${msg.tone === "err" ? "border-red-400/40 text-red-200" : "border-line-strong text-white/80"}`}>{msg.text}</p>}
            {sentToken && (
              <div className="mt-4 rounded-2xl border border-white/30 p-5">
                <p className="text-[14px]">Proposal link</p>
                <p className="mt-1 break-all font-mono text-[12px] text-white/55">{linkFor(sentToken)}</p>
                <ShareRow t={sentToken} />
              </div>
            )}

            <div className="sticky bottom-0 mt-8 flex flex-wrap items-center gap-3 border-t border-line bg-ink/95 py-4 backdrop-blur">
              <button type="button" disabled={pending} onClick={() => save()} className="h-11 rounded-full border border-line-strong px-6 text-[13.5px] text-white hover:border-white disabled:opacity-40">
                Save draft
              </button>
              <button type="button" disabled={pending || total <= 0} onClick={send} className="h-11 rounded-full bg-white px-6 text-[13.5px] font-medium text-black disabled:opacity-40">
                {pending ? "Working…" : `Send to customer · ${usd(total)}`}
              </button>
              {draftId && (
                <button type="button" disabled={pending} onClick={discard} className="ml-auto text-[13px] text-white/45 hover:text-red-200">
                  Delete draft
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <aside className="space-y-4 lg:col-span-4">
        <div className="rounded-[20px] border border-line p-5">
          <p className="eyebrow">Customer</p>
          <p className="mt-3 text-[15px]">{customer.name ?? "No customer on file"}</p>
          <p className="mt-1 text-[13px] text-white/50">{[customer.email, customer.phone].filter(Boolean).join(" · ") || "Add contact details on the lead to email or text the link."}</p>
        </div>
        <div className="rounded-[20px] border border-line p-5">
          <p className="eyebrow">History</p>
          {history.length === 0 ? (
            <p className="mt-3 text-[13px] text-white/50">Nothing sent yet.</p>
          ) : (
            <ul className="mt-3 space-y-4">
              {history.map((h) => (
                <li key={h.id} className="border-t border-line pt-3 first:border-t-0 first:pt-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-[14px]">Rev. {h.revision}</p>
                    <span className={`font-mono text-[10.5px] uppercase tracking-[0.1em] ${PROPOSAL_STATUS[h.status]?.tone === "good" ? "text-emerald-300" : PROPOSAL_STATUS[h.status]?.tone === "bad" ? "text-red-300" : "text-white/50"}`}>{PROPOSAL_STATUS[h.status]?.l ?? h.status}</span>
                  </div>
                  <p className="mt-1 text-[13px] tabular-nums text-white/60">{usd(h.total_cents)}</p>
                  <p className="mt-1 text-[12px] text-white/40">
                    {h.sent_at && `Sent ${new Date(h.sent_at).toLocaleDateString()}`}
                    {h.viewed_at && ` · opened ${new Date(h.viewed_at).toLocaleDateString()}`}
                    {h.signed_at && ` · signed by ${h.signer_name} ${new Date(h.signed_at).toLocaleDateString()}`}
                    {h.declined_at && ` · declined ${new Date(h.declined_at).toLocaleDateString()}`}
                  </p>
                  {h.decline_reason && <p className="mt-1 text-[12.5px] text-white/60">“{h.decline_reason}”</p>}
                  {h.change_request && (
                    <p className="mt-2 rounded-xl border border-amber-200/30 bg-amber-200/[0.04] px-3 py-2 text-[12.5px] text-white/75">
                      <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-amber-100/80">Changes requested{h.change_requested_at ? ` · ${new Date(h.change_requested_at).toLocaleDateString()}` : ""}</span>
                      <br />“{h.change_request}”
                    </p>
                  )}
                  {h.public_token && h.status !== "draft" && <ShareRow t={h.public_token} />}
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
