import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { site } from "@/lib/site";
import { ROOM_LABEL } from "@/lib/projects/types";
import { defaultContent, sectionsFromEstimate, scopeFromEstimate, type ProposalContent } from "@/lib/proposals/types";
import { ProposalBuilder, type EstimateForProposal, type ProposalSummary } from "@/components/proposals/ProposalBuilder";
import { discardDraft, saveProposal, sendProposal } from "./actions";

export const metadata = { title: "Proposal" };

const DEFAULT_MARKUP = 25;

export default async function ProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getSessionProfile();
  if (!["owner", "admin", "consultant"].includes(profile?.role ?? "")) {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <h1 className="display text-[2.4rem]">Staff only.</h1>
        <p className="mt-4 text-white/50">Your proposals are under Proposals in the menu.</p>
      </div>
    );
  }

  const { data: project } = await supabase.from("projects").select("id, name, room_type, property_address, lead_id, owner_id").eq("id", id).single();
  if (!project) notFound();

  const [{ data: est }, { data: rows }, lead, owner, { data: setupData }, { data: quoteRows }, { data: gcs }] = await Promise.all([
    supabase.from("estimates").select("id, total_cents, created_at, line_items").eq("project_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase
      .from("proposals")
      .select("id, revision, status, title, total_cents, markup_pct, valid_until, estimate_id, content, sent_at, viewed_at, signed_at, signer_name, declined_at, decline_reason, change_request, change_requested_at, public_token, delivery_model, contractor_id, quote_id, fee_pct, contractor_price_cents, contractor_approved_at")
      .eq("project_id", id)
      .order("revision", { ascending: false }),
    project.lead_id ? supabase.from("leads").select("full_name, email, phone").eq("id", project.lead_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("profiles").select("full_name, phone").eq("id", project.owner_id).maybeSingle(),
    supabase.rpc("project_contract_setup", { pid: id }),
    supabase.from("quotes").select("id, contractor_id, status, revision, total_cents, line_items, submitted_at").eq("project_id", id).in("status", ["submitted", "accepted"]),
    supabase.from("contractors").select("id, business_name, status, license_number, is_general_contractor").eq("is_general_contractor", true).neq("status", "rejected").order("business_name"),
  ]);
  const setup = (setupData ?? { delivery_model: "partner_gc_prime", prime_contractor_id: null, default_fee_pct: 15 }) as { delivery_model: "partner_gc_prime" | "modelcorp_prime"; prime_contractor_id: string | null; default_fee_pct: number };
  const gcList = (gcs ?? []).map((g) => ({ id: g.id, name: g.business_name, verified: g.status === "verified" && !!g.license_number }));
  const gcName = new Map(gcList.map((g) => [g.id, g.name]));
  const quotes = (quoteRows ?? [])
    .filter((q) => gcName.has(q.contractor_id))
    .map((q) => ({ id: q.id, contractor_id: q.contractor_id, contractor: gcName.get(q.contractor_id)!, status: q.status, revision: q.revision, total_cents: Number(q.total_cents), items: (q.line_items ?? []) as { description: string; trade?: string; amount_cents: number }[] }));

  const li = (est?.line_items ?? {}) as { lines?: EstimateForProposal["lines"]; contingency?: number };
  const estimate: EstimateForProposal | null = est ? { id: est.id, total_cents: est.total_cents, created_at: est.created_at, lines: li.lines ?? [], contingency: li.contingency ?? 0 } : null;

  const proposals = rows ?? [];
  const latest = proposals[0];
  const draft = latest?.status === "draft" ? latest : null;
  const signed = proposals.some((p) => p.status === "approved");
  const room = ROOM_LABEL[project.room_type] ?? "Remodel";

  const performedBy = site.licenseLine ?? "Construction is performed by a licensed and insured contractor, named in writing before work begins. Model Corp. manages design, selections and scheduling.";
  const in30 = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);

  const partnerFrom = (p: { delivery_model: string | null; contractor_id: string | null; quote_id: string | null; fee_pct: number | null; contractor_price_cents: number | null } | null, keepApproval: boolean, approvedAt?: string | null) => ({
    delivery_model: (p?.delivery_model as "partner_gc_prime" | "modelcorp_prime" | null) ?? setup.delivery_model,
    contractor_id: p?.contractor_id ?? setup.prime_contractor_id ?? null,
    quote_id: p?.quote_id ?? null,
    fee_pct: p?.fee_pct != null ? Number(p.fee_pct) : Number(setup.default_fee_pct),
    contractor_price_cents: p?.contractor_price_cents != null ? Number(p.contractor_price_cents) : null,
    contractor_approved: keepApproval && !!approvedAt,
  });
  let initial;
  if (draft) {
    initial = { id: draft.id, revision: draft.revision, title: draft.title ?? `${room} remodel`, markup_pct: Number(draft.markup_pct ?? DEFAULT_MARKUP), valid_until: draft.valid_until, estimate_id: draft.estimate_id, content: draft.content as ProposalContent, ...partnerFrom(draft, true, draft.contractor_approved_at) };
  } else if (latest) {
    // A new revision starts from the last one sent.
    initial = { id: null, revision: latest.revision + 1, title: latest.title ?? `${room} remodel`, markup_pct: Number(latest.markup_pct ?? DEFAULT_MARKUP), valid_until: in30, estimate_id: estimate?.id ?? latest.estimate_id, content: latest.content as ProposalContent, ...partnerFrom(latest, false) };
  } else {
    const content = defaultContent(room, performedBy);
    if (estimate) {
      content.sections = sectionsFromEstimate(estimate.lines, estimate.contingency, DEFAULT_MARKUP);
      content.scope = scopeFromEstimate(estimate.lines);
    }
    initial = { id: null, revision: 1, title: `${room} remodel`, markup_pct: DEFAULT_MARKUP, valid_until: in30, estimate_id: estimate?.id ?? null, content, ...partnerFrom(null, false) };
  }

  const { data: pkgRows } = await supabase.from("smartliving_packages").select("slug, name, inclusions, optional_upgrades").order("sort");
  const packages = (pkgRows ?? []) as { slug: string; name: string; inclusions: string[]; optional_upgrades: string[] }[];
  const history: ProposalSummary[] = proposals.filter((p) => p.status !== "draft");
  const l = lead.data as { full_name: string | null; email: string | null; phone: string | null } | null;
  const o = owner.data as { full_name: string | null; phone: string | null } | null;

  return (
    <div className="mx-auto max-w-[1400px]">
      <Link href={`/app/projects/${id}`} className="text-[13px] text-white/45 hover:text-white">
        ← {project.name}
      </Link>
      <div className="mt-6">
        <p className="eyebrow">Proposal</p>
        <h1 className="display mt-4 text-[clamp(2.2rem,4.6vw,3.6rem)]">{project.name}</h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/50">
          Build the customer&apos;s price from the saved estimate, add SmartLiving packages, equipment, labor and optional upgrades, edit the scope and payment schedule, then send a private link they can sign on any device.
        </p>
      </div>
      <div className="mt-10">
        <ProposalBuilder
          projectId={id}
          project={{ name: project.name, address: project.property_address }}
          estimate={estimate}
          initial={initial}
          history={history}
          siteUrl={site.url}
          customer={{ name: l?.full_name ?? o?.full_name ?? null, email: l?.email ?? null, phone: l?.phone ?? o?.phone ?? null }}
          signed={signed}
          quotes={quotes}
          contractors={gcList}
          packages={packages}
          actions={{ save: saveProposal, send: sendProposal, discard: discardDraft }}
        />
      </div>
    </div>
  );
}
