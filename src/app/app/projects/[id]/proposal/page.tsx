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

  const [{ data: est }, { data: rows }, lead, owner] = await Promise.all([
    supabase.from("estimates").select("id, total_cents, created_at, line_items").eq("project_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase
      .from("proposals")
      .select("id, revision, status, title, total_cents, markup_pct, valid_until, estimate_id, content, sent_at, viewed_at, signed_at, signer_name, declined_at, decline_reason, public_token")
      .eq("project_id", id)
      .order("revision", { ascending: false }),
    project.lead_id ? supabase.from("leads").select("full_name, email, phone").eq("id", project.lead_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("profiles").select("full_name, phone").eq("id", project.owner_id).maybeSingle(),
  ]);

  const li = (est?.line_items ?? {}) as { lines?: EstimateForProposal["lines"]; contingency?: number };
  const estimate: EstimateForProposal | null = est ? { id: est.id, total_cents: est.total_cents, created_at: est.created_at, lines: li.lines ?? [], contingency: li.contingency ?? 0 } : null;

  const proposals = rows ?? [];
  const latest = proposals[0];
  const draft = latest?.status === "draft" ? latest : null;
  const signed = proposals.some((p) => p.status === "approved");
  const room = ROOM_LABEL[project.room_type] ?? "Remodel";

  const performedBy = site.licenseLine ?? "Construction is performed by a licensed and insured contractor, named in writing before work begins. Model Corp. manages design, selections and scheduling.";
  const in30 = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);

  let initial;
  if (draft) {
    initial = { id: draft.id, revision: draft.revision, title: draft.title ?? `${room} remodel`, markup_pct: Number(draft.markup_pct ?? DEFAULT_MARKUP), valid_until: draft.valid_until, estimate_id: draft.estimate_id, content: draft.content as ProposalContent };
  } else if (latest) {
    // A new revision starts from the last one sent.
    initial = { id: null, revision: latest.revision + 1, title: latest.title ?? `${room} remodel`, markup_pct: Number(latest.markup_pct ?? DEFAULT_MARKUP), valid_until: in30, estimate_id: estimate?.id ?? latest.estimate_id, content: latest.content as ProposalContent };
  } else {
    const content = defaultContent(room, performedBy);
    if (estimate) {
      content.sections = sectionsFromEstimate(estimate.lines, estimate.contingency, DEFAULT_MARKUP);
      content.scope = scopeFromEstimate(estimate.lines);
    }
    initial = { id: null, revision: 1, title: `${room} remodel`, markup_pct: DEFAULT_MARKUP, valid_until: in30, estimate_id: estimate?.id ?? null, content };
  }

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
          Build the customer&apos;s price from the saved estimate, edit the scope and payment schedule, then send a private link they can sign on any device.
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
          actions={{ save: saveProposal, send: sendProposal, discard: discardDraft }}
        />
      </div>
    </div>
  );
}
