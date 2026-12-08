import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { ROOM_LABEL, STATUS_LABEL } from "@/lib/projects/types";
import { isFinanceRole, n, nOrNull, normalizeProfitability, type ContractorRow, type CostLine, type LedgerEntry, type ProjectFinancials } from "@/lib/finance/types";
import { FinancialsView } from "@/components/finance/FinancialsView";
import { addCost, addLedgerEntry, deleteCost, deleteLedgerEntry, saveDeal, setLedgerStatus, updateCost } from "./actions";

export const metadata = { title: "Financials" };

export default async function FinancialsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getSessionProfile();

  if (!isFinanceRole(profile?.role)) {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <p className="eyebrow">Project financials</p>
        <h1 className="display mt-4 text-[2.4rem]">Owner access only.</h1>
        <p className="mt-4 text-[15px] text-white/50">Prices, costs and margins are visible to the owner and administrators.</p>
        <Link href={`/app/projects/${id}`} className="mt-8 inline-block text-[14px] text-white/60 underline-offset-4 hover:text-white hover:underline">
          ← Back to project
        </Link>
      </div>
    );
  }

  const { data: project } = await supabase.from("projects").select("id, name, room_type, status, budget_min, budget_max").eq("id", id).maybeSingle();
  if (!project) notFound();

  const [fin, prof, costs, ledger, contractors, estimate] = await Promise.all([
    supabase.from("project_financials").select("*").eq("project_id", id).maybeSingle(),
    supabase.from("project_profitability").select("*").eq("project_id", id).maybeSingle(),
    supabase.from("project_costs").select("*").eq("project_id", id).order("created_at"),
    supabase.from("project_ledger").select("*").eq("project_id", id).order("created_at"),
    supabase.from("contractors").select("id, business_name, contact_name, email, phone, trades, is_general_contractor, status, notes, profile_id, created_at").order("business_name"),
    supabase.from("estimates").select("total_cents, created_at").eq("project_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);

  const loadError = [fin, prof, costs, ledger, contractors].find((r) => r.error)?.error?.message ?? null;

  const financials: ProjectFinancials = fin.data
    ? { ...(fin.data as ProjectFinancials), contract_price_cents: nOrNull(fin.data.contract_price_cents), fee_cents: nOrNull(fin.data.fee_cents), fee_pct: nOrNull(fin.data.fee_pct), contractor_price_cents: nOrNull(fin.data.contractor_price_cents) }
    : { project_id: id, delivery_model: "partner_gc_prime", prime_contractor_id: null, contract_price_cents: null, contract_signed_on: null, notes: null, updated_at: new Date().toISOString(), fee_cents: null, fee_pct: null, contractor_price_cents: null };

  return (
    <div className="mx-auto max-w-[1320px]">
      <Link href={`/app/projects/${id}`} className="text-[13px] text-white/45 hover:text-white">
        ← {project.name}
      </Link>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <span className="eyebrow">Project financials</span>
        <span className="rounded-full border border-line-strong px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-white/55">{STATUS_LABEL[project.status] ?? project.status}</span>
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/35">Owner &amp; admin only</span>
      </div>
      <h1 className="display mt-4 text-[clamp(2.2rem,4.6vw,3.6rem)]">{project.name}</h1>
      <p className="mt-3 text-[14px] text-white/45">{ROOM_LABEL[project.room_type]} · what it sells for, what it costs to deliver, and what's been paid.</p>

      {loadError && (
        <div className="mt-6 rounded-xl border border-red-400/40 px-4 py-3 text-[13px] text-red-200">
          Couldn't load all financial records: {loadError}. If this is a new install, run the 0002 migration.
        </div>
      )}

      <div className="mt-10">
        <FinancialsView
          projectId={id}
          financials={financials}
          profit={prof.data ? normalizeProfitability(prof.data) : null}
          costs={((costs.data ?? []) as CostLine[]).map((c) => ({ ...c, budget_cents: n(c.budget_cents), committed_cents: nOrNull(c.committed_cents) }))}
          ledger={((ledger.data ?? []) as LedgerEntry[]).map((l) => ({ ...l, amount_cents: n(l.amount_cents) }))}
          contractors={(contractors.data ?? []) as ContractorRow[]}
          estimateCents={estimate.data ? n(estimate.data.total_cents) : null}
          actions={{
            saveDeal: saveDeal.bind(null, id),
            addCost: addCost.bind(null, id),
            updateCost,
            deleteCost,
            addLedgerEntry: addLedgerEntry.bind(null, id),
            setLedgerStatus,
            deleteLedgerEntry,
          }}
        />
      </div>
    </div>
  );
}
