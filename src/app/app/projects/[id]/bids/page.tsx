import Link from "next/link";
import { CATEGORY_TRADES } from "@/lib/modernization";
import { notFound } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { BidsBoard, type BidRow } from "@/components/bids/BidsBoard";
import { bidScopeFromEstimate } from "@/lib/bids/types";
import { awardQuote, declineQuote, inviteToBid, recordQuote, removeInvite, updateBidRequest } from "@/app/app/bids/actions";

export const metadata = { title: "Bids" };

export default async function ProjectBidsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getSessionProfile();
  if (!["owner", "admin", "consultant"].includes(profile?.role ?? "")) notFound();

  const { data: project } = await supabase.from("projects").select("id, name").eq("id", id).single();
  if (!project) notFound();

  const [{ data: assignments, error }, { data: quotes }, { data: contractors }, { data: est }, { data: proposal }] = await Promise.all([
    supabase.from("project_assignments").select("id, contractor_id, status, scope, bid_due_on, created_at, responded_at").eq("project_id", id).order("created_at"),
    supabase.from("quotes").select("id, contractor_id, status, revision, line_items, total_cents, notes, exclusions, valid_until, start_available_on, duration_days, measurements_verified, submitted_at, entered_by").eq("project_id", id),
    supabase.from("contractors").select("id, business_name, status, profile_id, is_general_contractor, trades").neq("status", "rejected").order("business_name"),
    supabase.from("estimates").select("total_cents, line_items").eq("project_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("proposals").select("total_cents, status").eq("project_id", id).in("status", ["sent", "viewed", "approved"]).order("revision", { ascending: false }).limit(1).maybeSingle(),
  ]);

  const cmap = new Map((contractors ?? []).map((c) => [c.id, c]));
  const qmap = new Map((quotes ?? []).map((q) => [q.contractor_id, q]));
  const rows: BidRow[] = (assignments ?? []).map((a) => {
    const c = cmap.get(a.contractor_id);
    return { ...a, contractor: { name: c?.business_name ?? "Contractor", hasLogin: !!c?.profile_id, gc: !!c?.is_general_contractor }, quote: (qmap.get(a.contractor_id) as BidRow["quote"]) ?? null };
  });
  const li = (est?.line_items ?? {}) as { lines?: { label: string; basis?: string; amount: number }[] };
  const defaultScope = bidScopeFromEstimate(li.lines ?? []);
  const invited = new Set(rows.map((r) => r.contractor_id));
  const { data: projCats } = await supabase.from("projects").select("service_categories").eq("id", id).maybeSingle();
  const suggested = [...new Set(((projCats?.service_categories ?? []) as string[]).flatMap((k) => CATEGORY_TRADES[k] ?? []))];
  const available = (contractors ?? []).filter((c) => !invited.has(c.id) || rows.find((r) => r.contractor_id === c.id)?.status === "declined");

  return (
    <div className="mx-auto max-w-[1320px]">
      <Link href={`/app/projects/${id}`} className="text-[13px] text-white/45 hover:text-white">
        ← {project.name}
      </Link>
      <div className="mt-6">
        <p className="eyebrow">Contractor bids</p>
        <h1 className="display mt-4 text-[clamp(2.2rem,4.6vw,3.6rem)]">{project.name}</h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/50">
          Invite contractors to price the work, compare quotes against your estimate, and award the job. When a partner general contractor holds the contract, their awarded quote becomes the price you build the proposal from (plus your fee). A trade contractor you hire directly is booked as a cost.
        </p>
      </div>
      {error && <p className="mt-6 rounded-xl border border-red-400/40 px-4 py-3 text-[13px] text-red-200">Couldn&apos;t load bids: {error.message}. If this is a new install, run migration 0010.</p>}
      <div className="mt-10">
        <BidsBoard
          projectId={id}
          rows={rows}
          contractors={available.map((c) => ({ id: c.id, name: c.business_name, hasLogin: !!c.profile_id, verified: c.status === "verified", gc: !!c.is_general_contractor, trades: (c.trades ?? []) as string[] }))}
          suggestedTrades={suggested}
          defaultScope={defaultScope}
          costEstimate={est?.total_cents ?? null}
          customerPrice={proposal?.total_cents ?? null}
          customerPriceSigned={proposal?.status === "approved"}
          actions={{
            invite: inviteToBid.bind(null, id),
            update: updateBidRequest.bind(null, id),
            record: recordQuote.bind(null, id),
            award: awardQuote.bind(null, id),
            decline: declineQuote.bind(null, id),
            remove: removeInvite.bind(null, id),
          }}
        />
      </div>
    </div>
  );
}
