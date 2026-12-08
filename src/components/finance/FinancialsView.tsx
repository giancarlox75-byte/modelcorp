"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import {
  CATEGORIES,
  CATEGORY_LABEL,
  COST_STATUS,
  COST_STATUSES,
  DELIVERY,
  IN_KINDS,
  LEDGER_KIND,
  METHODS,
  METHOD_LABEL,
  OUT_KINDS,
  centsToInput,
  money,
  pct,
  type ContractorRow,
  type CostLine,
  type DeliveryModel,
  type LedgerDirection,
  type LedgerEntry,
  type Profitability,
  type ProjectFinancials,
} from "@/lib/finance/types";

type State = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | undefined;
type FormAction = (prev: State, form: FormData) => Promise<State>;

export interface FinancialsActions {
  saveDeal: FormAction;
  addCost: FormAction;
  updateCost: (projectId: string, costId: string, prev: State, form: FormData) => Promise<State>;
  deleteCost: (projectId: string, costId: string) => Promise<State>;
  addLedgerEntry: FormAction;
  setLedgerStatus: (projectId: string, entryId: string, status: "completed" | "cancelled" | "scheduled", date?: string) => Promise<State>;
  deleteLedgerEntry: (projectId: string, entryId: string) => Promise<State>;
}

/* ─── small form primitives (denser than the auth forms) ─── */

const inputCls = "w-full rounded-xl border border-line-strong bg-transparent px-3.5 py-2.5 text-[14px] text-white placeholder:text-white/25 outline-none transition-colors focus:border-white";

function F({ label, error, children, className = "" }: { label: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.12em] text-white/45">{label}</span>
      {children}
      {error && <span className="mt-1 block text-[12px] text-red-300">{error}</span>}
    </label>
  );
}

function Sel(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputCls} appearance-none bg-ink-2 pr-8 ${props.className ?? ""}`} />;
}

function Money(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[14px] text-white/35">$</span>
      <input inputMode="decimal" autoComplete="off" placeholder="0" {...props} className={`${inputCls} pl-7 tabular-nums`} />
    </div>
  );
}

function Submit({ pending, children, variant = "primary" }: { pending: boolean; children: ReactNode; variant?: "primary" | "outline" }) {
  return (
    <button
      disabled={pending}
      className={`inline-flex h-10 items-center justify-center rounded-full px-5 text-[13.5px] font-medium transition-opacity disabled:opacity-50 ${variant === "primary" ? "bg-white text-black" : "border border-line-strong text-white hover:border-white"}`}
    >
      {pending ? "Saving…" : children}
    </button>
  );
}

function FormError({ state }: { state: State }) {
  if (!state?.error) return null;
  return <p className="rounded-xl border border-red-400/40 px-3.5 py-2.5 text-[13px] text-red-200">{state.error}</p>;
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-[22px] border border-line bg-ink-2 ${className}`}>{children}</section>;
}

function CardHead({ label, right, sub }: { label: string; right?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 md:px-6 md:pt-6">
      <div>
        <p className="eyebrow">{label}</p>
        {sub && <p className="mt-2 max-w-lg text-[13px] leading-relaxed text-white/45">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

const fmtDate = (d: string | null) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—");
const today = () => new Date().toISOString().slice(0, 10);

/* ─── view ─── */

export function FinancialsView({
  projectId,
  financials,
  profit,
  costs,
  ledger,
  contractors,
  estimateCents,
  actions,
}: {
  projectId: string;
  financials: ProjectFinancials;
  profit: Profitability | null;
  costs: CostLine[];
  ledger: LedgerEntry[];
  contractors: ContractorRow[];
  estimateCents: number | null;
  actions: FinancialsActions;
}) {
  const p = profit;
  const price = financials.contract_price_cents;
  const margin = p?.gross_margin ?? null;
  const contractorName = useMemo(() => new Map(contractors.map((c) => [c.id, c.business_name])), [contractors]);

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[22px] border border-line bg-line lg:grid-cols-4">
        {financials.delivery_model === "partner_gc_prime" ? (
          <Stat
            label="Your fee"
            value={money(financials.fee_cents)}
            note={`${money(price)} contract${financials.prime_contractor_id ? ` with ${contractorName.get(financials.prime_contractor_id) ?? "the contractor"}` : ""}${financials.contract_signed_on ? ` · signed ${fmtDate(financials.contract_signed_on)}` : ""}`}
          />
        ) : (
          <Stat label="Contract price" value={money(price)} note={financials.contract_signed_on ? `Signed ${fmtDate(financials.contract_signed_on)}` : price == null ? "Not set yet" : "Not signed yet"} />
        )}
        <Stat label={financials.delivery_model === "partner_gc_prime" ? "Your own costs" : "Projected cost"} value={money(p?.projected_cost_cents ?? 0)} note={`${p?.cost_lines ?? 0} cost line${p?.cost_lines === 1 ? "" : "s"} · ${money(p?.committed_cost_cents ?? 0)} committed`} />
        <Stat
          label="Gross profit"
          value={p?.gross_profit_cents == null ? "—" : money(p.gross_profit_cents)}
          note={margin == null ? (financials.delivery_model === "partner_gc_prime" ? "Set the fee to see profit" : "Set a contract price to see profit") : `${pct(margin)} gross margin`}
          tone={p?.gross_profit_cents != null && p.gross_profit_cents < 0 ? "bad" : undefined}
        />
        <Stat label={financials.delivery_model === "partner_gc_prime" ? "Fee still owed to you" : "Customer balance"} value={money(p?.customer_balance_cents ?? null)} note={`${money(p?.received_cents ?? 0)} received · ${money(p?.scheduled_in_cents ?? 0)} scheduled`} />
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-2 px-1 font-mono text-[11px] text-white/45">
        <span>Paid to contractors &amp; vendors {money(p?.paid_out_cents ?? 0)}</span>
        <span>Still owed on commitments {money(p?.owed_to_vendors_cents ?? 0)}</span>
        {estimateCents != null && <span>Studio planning estimate {money(estimateCents)} (allowances, not a quote)</span>}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-12">
        <div className="min-w-0 space-y-4 lg:col-span-8">
          <CostsCard projectId={projectId} costs={costs} contractors={contractors} contractorName={contractorName} actions={actions} price={price} />
          <LedgerCard projectId={projectId} ledger={ledger} costs={costs} contractorName={contractorName} actions={actions} />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <DealCard financials={financials} contractors={contractors} action={actions.saveDeal} />
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, note, tone }: { label: string; value: ReactNode; note?: ReactNode; tone?: "bad" }) {
  return (
    <div className="bg-ink-2 px-5 py-5 md:px-6 md:py-6">
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">{label}</p>
      <p className={`mt-3 text-[30px] leading-none tracking-[-0.035em] tabular-nums md:text-[34px] ${tone === "bad" ? "text-red-300" : ""}`}>{value}</p>
      {note && <p className="mt-2.5 text-[12px] text-white/40">{note}</p>}
    </div>
  );
}

/* ─── Deal ─── */

function DealCard({ financials, contractors, action }: { financials: ProjectFinancials; contractors: ContractorRow[]; action: FormAction }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [model, setModel] = useState<DeliveryModel>(financials.delivery_model);
  const gcs = contractors.filter((c) => c.is_general_contractor && c.status !== "rejected" && c.status !== "suspended");
  const fe = state?.fieldErrors ?? {};

  return (
    <Card>
      <CardHead label="Contract & delivery" />
      <form action={formAction} className="space-y-5 px-5 pb-6 pt-5 md:px-6">
        <fieldset>
          <legend className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-white/45">Who holds the construction contract</legend>
          <div className="space-y-2">
            {(Object.keys(DELIVERY) as DeliveryModel[]).map((k) => (
              <label key={k} className={`block cursor-pointer rounded-2xl border px-4 py-3.5 transition-colors ${model === k ? "border-white bg-white/[0.04]" : "border-line-strong hover:border-white/50"}`}>
                <span className="flex items-center gap-2.5">
                  <input type="radio" name="delivery_model" value={k} checked={model === k} onChange={() => setModel(k)} className="accent-white" />
                  <span className="text-[14px]">{DELIVERY[k].l}</span>
                </span>
                <span className="mt-1.5 block pl-6 text-[12px] leading-relaxed text-white/45">{DELIVERY[k].detail}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {model === "partner_gc_prime" ? (
          <F label="Partner general contractor" error={fe.prime_contractor_id}>
            <Sel name="prime_contractor_id" defaultValue={financials.prime_contractor_id ?? ""}>
              <option value="">Not chosen yet</option>
              {gcs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.business_name}
                  {c.status === "verified" ? "" : " (credentials not verified)"}
                </option>
              ))}
            </Sel>
            <span className="mt-1.5 block text-[12px] text-white/40">
              {gcs.length === 0 ? "No general contractors yet. " : ""}
              <Link href="/app/contractors" className="underline underline-offset-4 hover:text-white">
                Manage contractors
              </Link>
            </span>
          </F>
        ) : (
          <p className="rounded-xl border border-amber-300/25 px-3.5 py-2.5 text-[12px] leading-relaxed text-amber-100/85">
            Confirm Model Corp. holds the required contractor license and insurance for this job's location before signing as prime.
          </p>
        )}

        <F label={model === "partner_gc_prime" ? "Contract price (what the homeowner pays the contractor)" : "Contract price (what the customer pays)"} error={fe.contract_price}>
          <Money name="contract_price" defaultValue={centsToInput(financials.contract_price_cents)} />
        </F>
        {model === "partner_gc_prime" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <F label="Contractor's price (their quote)" error={fe.contractor_price}>
              <Money name="contractor_price" defaultValue={centsToInput(financials.contractor_price_cents)} />
            </F>
            <F label="Your fee (paid by the contractor)" error={fe.fee}>
              <Money name="fee" defaultValue={centsToInput(financials.fee_cents)} />
            </F>
          </div>
        )}
        <F label="Contract signed on" error={fe.contract_signed_on}>
          <input type="date" name="contract_signed_on" defaultValue={financials.contract_signed_on ?? ""} className={inputCls} />
        </F>
        <F label="Notes" error={fe.notes}>
          <textarea name="notes" defaultValue={financials.notes ?? ""} rows={3} className={`${inputCls} resize-y`} placeholder="Payment terms, scope agreements…" />
        </F>
        <FormError state={state} />
        <div className="flex items-center gap-3">
          <Submit pending={pending}>Save</Submit>
          {state?.ok && !pending && <span className="text-[12.5px] text-emerald-200/80">Saved</span>}
        </div>
      </form>
    </Card>
  );
}

/* ─── Costs ─── */

function CostsCard({
  projectId,
  costs,
  contractors,
  contractorName,
  actions,
  price,
}: {
  projectId: string;
  costs: CostLine[];
  contractors: ContractorRow[];
  contractorName: Map<string, string>;
  actions: FinancialsActions;
  price: number | null;
}) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const groups = CATEGORIES.map((cat) => ({ cat, rows: costs.filter((c) => c.category === cat) })).filter((g) => g.rows.length);
  const projected = (c: CostLine) => (c.status === "void" ? 0 : c.committed_cents ?? c.budget_cents);
  const total = costs.reduce((a, c) => a + projected(c), 0);

  return (
    <Card>
      <CardHead
        label="Costs to deliver"
        sub="What this renovation costs Model Corp.: contractor and sub bids, materials, fixtures, disposal, permits, overhead. Committed amounts replace budgets once agreed."
        right={
          !adding && (
            <button onClick={() => { setAdding(true); setEditing(null); }} className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[13px] hover:border-white">
              + Add cost
            </button>
          )
        }
      />
      {adding && (
        <div className="mx-5 mt-5 rounded-2xl border border-line-strong p-4 md:mx-6">
          <CostForm action={actions.addCost} contractors={contractors} onDone={() => setAdding(false)} onCancel={() => setAdding(false)} submitLabel="Add cost" />
        </div>
      )}
      {costs.length === 0 && !adding ? (
        <div className="px-5 pb-6 pt-5 md:px-6">
          <div className="rounded-2xl border border-dashed border-line-strong px-6 py-8 text-center">
            <p className="text-[15px] tracking-tight">No costs recorded</p>
            <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-white/45">Add the general contractor's price, subcontractor bids and material costs as they come in to see this project's margin.</p>
          </div>
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead>
              <tr className="border-y border-line font-mono text-[10px] uppercase tracking-[0.12em] text-white/35">
                <th className="px-5 py-2.5 font-normal md:px-6">Item</th>
                <th className="py-2.5 pl-4 font-normal">Contractor / vendor</th>
                <th className="py-2.5 pl-4 text-right font-normal">Budget</th>
                <th className="py-2.5 pl-4 text-right font-normal">Committed</th>
                <th className="px-5 py-2.5 text-right font-normal md:px-6">Status</th>
              </tr>
            </thead>
            {groups.map((g) => (
              <tbody key={g.cat} className="divide-y divide-line border-b border-line">
                <tr className="bg-white/[0.02]">
                  <td colSpan={4} className="px-5 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-white/50 md:px-6">
                    {CATEGORY_LABEL[g.cat]}
                  </td>
                  <td className="px-5 py-2 text-right font-mono text-[11px] tabular-nums text-white/50 md:px-6">{money(g.rows.reduce((a, c) => a + projected(c), 0))}</td>
                </tr>
                {g.rows.map((c) =>
                  editing === c.id ? (
                    <tr key={c.id}>
                      <td colSpan={5} className="px-5 py-4 md:px-6">
                        <CostForm
                          action={actions.updateCost.bind(null, projectId, c.id)}
                          contractors={contractors}
                          initial={c}
                          onDone={() => setEditing(null)}
                          onCancel={() => setEditing(null)}
                          onDelete={() => actions.deleteCost(projectId, c.id)}
                          submitLabel="Save changes"
                        />
                      </td>
                    </tr>
                  ) : (
                    <tr key={c.id} onClick={() => { setEditing(c.id); setAdding(false); }} className={`cursor-pointer transition-colors hover:bg-white/[0.03] ${c.status === "void" ? "text-white/30 line-through" : ""}`}>
                      <td className="px-5 py-3 md:px-6">
                        {c.description}
                        {c.invoice_number && <span className="ml-2 font-mono text-[10.5px] text-white/35">inv {c.invoice_number}</span>}
                      </td>
                      <td className="py-3 pl-4 text-white/55">{c.contractor_id ? contractorName.get(c.contractor_id) ?? "Removed contractor" : c.vendor_name ?? "—"}</td>
                      <td className="py-3 pl-4 text-right tabular-nums text-white/55">{money(c.budget_cents)}</td>
                      <td className="py-3 pl-4 text-right tabular-nums">{money(c.committed_cents)}</td>
                      <td className="px-5 py-3 text-right md:px-6">
                        <StatusPill status={c.status} />
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            ))}
            <tfoot>
              <tr>
                <td colSpan={4} className="px-5 py-3.5 text-[13px] text-white/60 md:px-6">
                  Projected cost
                  {price != null && price > 0 && <span className="ml-2 font-mono text-[11px] text-white/35">{pct(total / price)} of contract price</span>}
                </td>
                <td className="px-5 py-3.5 text-right text-[15px] tabular-nums md:px-6">{money(total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </Card>
  );
}

function StatusPill({ status }: { status: CostLine["status"] }) {
  const tone = status === "paid" ? "border-emerald-300/25 text-emerald-200" : status === "invoiced" ? "border-amber-300/30 text-amber-200" : status === "committed" ? "border-white/60 text-white" : "border-line-strong text-white/50";
  return <span className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] no-underline ${tone}`}>{COST_STATUS[status].l}</span>;
}

function CostForm({
  action,
  contractors,
  initial,
  onDone,
  onCancel,
  onDelete,
  submitLabel,
}: {
  action: FormAction;
  contractors: ContractorRow[];
  initial?: CostLine;
  onDone: () => void;
  onCancel: () => void;
  onDelete?: () => Promise<State>;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [delState, setDelState] = useState<State>();
  const [deleting, startDelete] = useTransition();
  const [contractorId, setContractorId] = useState(initial?.contractor_id ?? "");
  const [status, setStatus] = useState(initial?.status ?? "estimated");
  const fe = state?.fieldErrors ?? {};
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    if (state?.ok) doneRef.current();
  }, [state]);

  return (
    <form action={formAction} className="space-y-4" onClick={(e) => e.stopPropagation()}>
      <div className="grid gap-3 md:grid-cols-[180px_1fr]">
        <F label="Category" error={fe.category}>
          <Sel name="category" defaultValue={initial?.category ?? "general_contractor"}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </Sel>
        </F>
        <F label="Description" error={fe.description}>
          <input name="description" defaultValue={initial?.description ?? ""} placeholder="e.g. Bathroom remodel labor per bid" className={inputCls} maxLength={300} />
        </F>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <F label="Contractor" error={fe.contractor_id}>
          <Sel name="contractor_id" value={contractorId} onChange={(e) => setContractorId(e.target.value)}>
            <option value="">None / other vendor</option>
            {contractors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.business_name}
              </option>
            ))}
          </Sel>
        </F>
        {!contractorId && (
          <F label="Vendor or supplier" error={fe.vendor_name}>
            <input name="vendor_name" defaultValue={initial?.vendor_name ?? ""} placeholder="e.g. tile supplier" className={inputCls} maxLength={160} />
          </F>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <F label="Budget" error={fe.budget}>
          <Money name="budget" defaultValue={centsToInput(initial?.budget_cents)} />
        </F>
        <F label="Committed" error={fe.committed}>
          <Money name="committed" defaultValue={centsToInput(initial?.committed_cents)} placeholder={status === "estimated" ? "once agreed" : "agreed amount"} />
        </F>
        <F label="Status" error={fe.status}>
          <Sel name="status" value={status} onChange={(e) => setStatus(e.target.value as CostLine["status"])}>
            {COST_STATUSES.map((s) => (
              <option key={s} value={s}>
                {COST_STATUS[s].l}
              </option>
            ))}
          </Sel>
        </F>
        <F label="Invoice #" error={fe.invoice_number}>
          <input name="invoice_number" defaultValue={initial?.invoice_number ?? ""} className={inputCls} maxLength={80} />
        </F>
      </div>
      <div className="grid gap-3 md:grid-cols-[180px_1fr]">
        <F label="Invoice due" error={fe.invoice_due_on}>
          <input type="date" name="invoice_due_on" defaultValue={initial?.invoice_due_on ?? ""} className={inputCls} />
        </F>
        <F label="Notes" error={fe.notes}>
          <input name="notes" defaultValue={initial?.notes ?? ""} className={inputCls} maxLength={2000} />
        </F>
      </div>
      <p className="text-[12px] text-white/35">{COST_STATUS[status].detail}.</p>
      <FormError state={state ?? delState} />
      <div className="flex flex-wrap items-center gap-2">
        <Submit pending={pending}>{submitLabel}</Submit>
        <button type="button" onClick={onCancel} className="h-10 px-4 text-[13.5px] text-white/55 hover:text-white">
          Cancel
        </button>
        {onDelete && (
          <button
            type="button"
            disabled={deleting}
            onClick={() => {
              if (!window.confirm("Delete this cost line?")) return;
              startDelete(async () => {
                const r = await onDelete();
                if (r?.error) setDelState(r);
              });
            }}
            className="ml-auto h-10 px-4 text-[13px] text-red-300/80 hover:text-red-200 disabled:opacity-50"
          >
            {deleting ? "Deleting…" : "Delete"}
          </button>
        )}
      </div>
    </form>
  );
}

/* ─── Ledger ─── */

function LedgerCard({
  projectId,
  ledger,
  costs,
  contractorName,
  actions,
}: {
  projectId: string;
  ledger: LedgerEntry[];
  costs: CostLine[];
  contractorName: Map<string, string>;
  actions: FinancialsActions;
}) {
  const [adding, setAdding] = useState<LedgerDirection | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const costName = new Map(costs.map((c) => [c.id, c.description]));

  const run = (fn: () => Promise<State>) =>
    start(async () => {
      setErr(null);
      const r = await fn();
      if (r?.error) setErr(r.error);
    });

  const section = (dir: LedgerDirection) => {
    const rows = ledger.filter((l) => l.direction === dir).sort((a, b) => (a.completed_on ?? a.due_on ?? a.created_at).localeCompare(b.completed_on ?? b.due_on ?? b.created_at));
    const done = rows.filter((r) => r.status === "completed").reduce((a, r) => a + r.amount_cents, 0);
    const sched = rows.filter((r) => r.status === "scheduled").reduce((a, r) => a + r.amount_cents, 0);
    return (
      <div className="px-5 pb-5 md:px-6">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3 border-b border-line pb-2">
          <p className="text-[14px]">{dir === "in" ? "From the customer" : "To contractors & vendors"}</p>
          <p className="font-mono text-[11px] text-white/45">
            {money(done)} {dir === "in" ? "received" : "paid"} · {money(sched)} scheduled
          </p>
        </div>
        {rows.length === 0 ? (
          <p className="py-3 text-[13px] text-white/35">{dir === "in" ? "No customer payments scheduled. Add the deposit and payment schedule from the signed agreement." : "No payments out yet."}</p>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 py-3 ${r.status === "cancelled" ? "opacity-40" : ""}`}>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px]">
                    {LEDGER_KIND[r.kind].l}
                    {r.cost_id && <span className="text-white/45"> · {costName.get(r.cost_id) ?? "cost line"}</span>}
                    {!r.cost_id && r.contractor_id && <span className="text-white/45"> · {contractorName.get(r.contractor_id)}</span>}
                  </p>
                  <p className="mt-0.5 font-mono text-[10.5px] text-white/40">
                    {r.status === "completed" ? `Paid ${fmtDate(r.completed_on)}` : r.status === "cancelled" ? "Cancelled" : r.due_on ? `Due ${fmtDate(r.due_on)}` : "Scheduled, no date"}
                    {r.method && ` · ${METHOD_LABEL[r.method as keyof typeof METHOD_LABEL] ?? r.method}`}
                    {r.reference && ` · ${r.reference}`}
                  </p>
                </div>
                <p className="text-[15px] tabular-nums">{money(r.amount_cents, { cents: r.amount_cents % 100 !== 0 })}</p>
                <div className="flex gap-1">
                  {r.status === "scheduled" && (
                    <>
                      <button disabled={pending} onClick={() => run(() => actions.setLedgerStatus(projectId, r.id, "completed", today()))} className="rounded-full border border-line-strong px-3 py-1 text-[12px] hover:border-white disabled:opacity-50">
                        Mark {dir === "in" ? "received" : "paid"}
                      </button>
                      <button disabled={pending} onClick={() => window.confirm("Delete this scheduled payment?") && run(() => actions.deleteLedgerEntry(projectId, r.id))} className="rounded-full px-3 py-1 text-[12px] text-white/45 hover:text-red-200 disabled:opacity-50">
                        Delete
                      </button>
                    </>
                  )}
                  {r.status === "completed" && (
                    <button disabled={pending} onClick={() => window.confirm("Cancel this recorded payment? It stays in the history as cancelled.") && run(() => actions.setLedgerStatus(projectId, r.id, "cancelled"))} className="rounded-full px-3 py-1 text-[12px] text-white/40 hover:text-white disabled:opacity-50">
                      Cancel
                    </button>
                  )}
                  {r.status === "cancelled" && (
                    <button disabled={pending} onClick={() => run(() => actions.setLedgerStatus(projectId, r.id, "scheduled"))} className="rounded-full px-3 py-1 text-[12px] text-white/40 hover:text-white disabled:opacity-50">
                      Restore
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  return (
    <Card>
      <CardHead
        label="Payments"
        sub="Money received from the homeowner and paid out to the people building it."
        right={
          !adding && (
            <div className="flex gap-2">
              <button onClick={() => setAdding("in")} className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[13px] hover:border-white">
                + Money in
              </button>
              <button onClick={() => setAdding("out")} className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[13px] hover:border-white">
                + Money out
              </button>
            </div>
          )
        }
      />
      {adding && (
        <div className="mx-5 mt-5 rounded-2xl border border-line-strong p-4 md:mx-6">
          <LedgerForm key={adding} direction={adding} costs={costs} action={actions.addLedgerEntry} onDone={() => setAdding(null)} />
        </div>
      )}
      {err && <p className="mx-5 mt-4 rounded-xl border border-red-400/40 px-3.5 py-2.5 text-[13px] text-red-200 md:mx-6">{err}</p>}
      <div className="mt-5 space-y-2">
        {section("in")}
        {section("out")}
      </div>
    </Card>
  );
}

function LedgerForm({ direction, costs, action, onDone }: { direction: LedgerDirection; costs: CostLine[]; action: FormAction; onDone: () => void }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [status, setStatus] = useState<"scheduled" | "completed">(direction === "in" ? "scheduled" : "completed");
  const kinds = direction === "in" ? IN_KINDS : OUT_KINDS;
  const fe = state?.fieldErrors ?? {};
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    if (state?.ok) doneRef.current();
  }, [state]);
  const payable = costs.filter((c) => c.status !== "void" && c.status !== "estimated");

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="direction" value={direction} />
      <p className="text-[14px]">{direction === "in" ? "Payment from the customer" : "Payment to a contractor or vendor"}</p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <F label="Type" error={fe.kind}>
          <Sel name="kind" defaultValue={kinds[0]}>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {LEDGER_KIND[k].l}
              </option>
            ))}
          </Sel>
        </F>
        <F label="Amount" error={fe.amount}>
          <Money name="amount" />
        </F>
        <F label="Status" error={fe.status}>
          <Sel name="status" value={status} onChange={(e) => setStatus(e.target.value as "scheduled" | "completed")}>
            <option value="scheduled">Scheduled</option>
            <option value="completed">{direction === "in" ? "Received" : "Paid"}</option>
          </Sel>
        </F>
        {status === "scheduled" ? (
          <F label="Due" error={fe.due_on}>
            <input type="date" name="due_on" className={inputCls} />
          </F>
        ) : (
          <F label={direction === "in" ? "Received on" : "Paid on"} error={fe.completed_on}>
            <input type="date" name="completed_on" defaultValue={today()} className={inputCls} />
          </F>
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {direction === "out" && (
          <F label="For cost line" error={fe.cost_id}>
            <Sel name="cost_id" defaultValue="">
              <option value="">Not linked</option>
              {payable.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.description} · {money(c.committed_cents)}
                </option>
              ))}
            </Sel>
          </F>
        )}
        <F label="Method" error={fe.method}>
          <Sel name="method" defaultValue="">
            <option value="">—</option>
            {METHODS.map((m) => (
              <option key={m} value={m}>
                {METHOD_LABEL[m]}
              </option>
            ))}
          </Sel>
        </F>
        <F label="Reference" error={fe.reference}>
          <input name="reference" placeholder="Check #, transfer id" className={inputCls} maxLength={120} />
        </F>
      </div>
      <F label="Notes" error={fe.notes}>
        <input name="notes" className={inputCls} maxLength={2000} />
      </F>
      <FormError state={state} />
      <div className="flex items-center gap-2">
        <Submit pending={pending}>Add payment</Submit>
        <button type="button" onClick={onDone} className="h-10 px-4 text-[13.5px] text-white/55 hover:text-white">
          Cancel
        </button>
      </div>
    </form>
  );
}
