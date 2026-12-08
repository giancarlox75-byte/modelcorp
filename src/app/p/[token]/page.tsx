import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { site, telHref } from "@/lib/site";
import { ProposalDocument } from "@/components/proposals/ProposalDocument";
import { PrintButton, SignPanel } from "@/components/proposals/SignPanel";
import { totalOf, usd, type ProposalContent } from "@/lib/proposals/types";
import { declineProposal, requestProposalChanges, signProposal } from "./actions";

// A private link: never indexed, never cached.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your proposal", robots: { index: false, follow: false } };

interface PublicProposal {
  revision: number;
  status: string;
  title: string | null;
  valid_until: string | null;
  content: ProposalContent;
  sent_at: string | null;
  signed_at: string | null;
  signer_name: string | null;
  signature: string | null;
  declined_at: string | null;
  superseded: boolean;
  change_request?: string | null;
  change_requested_at?: string | null;
  project: { name: string; room_type: string | null; address: string | null };
}

export default async function PublicProposalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("proposal_by_token", { p_token: token });
  if (!data) notFound();
  const p = data as PublicProposal;
  const expired = !!p.valid_until && p.valid_until < new Date().toISOString().slice(0, 10);
  const open = (p.status === "sent" || p.status === "viewed") && !p.superseded && !expired;
  const contact = [site.phone && <a key="p" href={telHref(site.phone)} className="underline underline-offset-2">{site.phone}</a>, site.email && <a key="e" href={`mailto:${site.email}`} className="underline underline-offset-2">{site.email}</a>].filter(Boolean);

  let banner: string | null = null;
  const k = p.content.contractor?.name ?? null;
  if (p.status === "approved") banner = k ? `Signed. Thank you! ${k} will contact you about the deposit, and we'll schedule the site verification.` : "Signed. Thank you! We'll be in touch to collect the deposit and schedule the site verification.";
  else if (p.status === "declined") banner = "You declined this proposal. If you'd like a revised version, just let us know.";
  else if (p.status === "revised" || p.superseded) banner = "A newer version of this proposal has been sent. Please use the latest link we sent you.";
  else if (p.change_requested_at && open) banner = "You asked for changes. We're preparing a revised proposal; you can still sign this version if you prefer.";
  else if (expired) banner = "This proposal has expired. Contact us and we'll send an updated one.";

  return (
    <main className="min-h-screen bg-ink px-4 py-8 sm:py-12 print:bg-white print:p-0">
      <div className="mx-auto mb-6 flex max-w-[860px] flex-wrap items-center justify-between gap-4 print:hidden">
        <Link href="/" className="text-[18px] font-semibold tracking-[-0.03em] text-white">
          {site.name}
        </Link>
        <PrintButton />
      </div>
      {banner && <p className="mx-auto mb-6 max-w-[860px] rounded-xl border border-white/20 px-5 py-4 text-[14px] text-white/85 print:hidden">{banner}</p>}
      <ProposalDocument
        title={p.title ?? "Proposal"}
        revision={p.revision}
        content={p.content}
        project={{ name: p.project.name, address: p.project.address }}
        sentAt={p.sent_at}
        validUntil={p.valid_until}
        signed={p.signed_at && p.signer_name ? { name: p.signer_name, at: p.signed_at, signature: p.signature } : null}
        declinedAt={p.declined_at}
      />
      {open && <SignPanel sign={signProposal.bind(null, token)} decline={declineProposal.bind(null, token)} changes={requestProposalChanges.bind(null, token)} total={usd(totalOf(p.content))} contractor={k} requested={p.change_request ?? null} />}
      {contact.length > 0 && (
        <p className="mx-auto mt-8 max-w-[860px] text-center text-[13px] text-white/50 print:hidden">
          Questions? {contact.reduce<ReactNode[]>((a, c, i) => (i ? [...a, " · ", c] : [c]), [])}
        </p>
      )}
    </main>
  );
}
