import Link from "next/link";
import { getSessionProfile } from "@/lib/supabase/server";
import { PageHeader, relTime } from "@/components/app/ui";
import { PROPOSAL_STATUS, usd } from "@/lib/proposals/types";

export const metadata = { title: "Proposals" };

interface Row {
  id: string;
  project_id: string;
  revision: number;
  status: string;
  title: string | null;
  total_cents: number | null;
  sent_at: string | null;
  viewed_at: string | null;
  signed_at: string | null;
  declined_at: string | null;
  public_token: string | null;
  created_at: string;
}

const COLS = "id, project_id, revision, status, title, total_cents, sent_at, viewed_at, signed_at, declined_at, public_token, created_at";
const TABS = [
  { k: "open", l: "Awaiting decision", s: ["sent", "viewed"] },
  { k: "draft", l: "Drafts", s: ["draft"] },
  { k: "approved", l: "Signed", s: ["approved"] },
  { k: "declined", l: "Declined", s: ["declined"] },
  { k: "all", l: "All", s: [] as string[] },
];

function Badge({ status }: { status: string }) {
  const s = PROPOSAL_STATUS[status];
  const tone = s?.tone === "good" ? "border-emerald-400/40 text-emerald-200" : s?.tone === "bad" ? "border-red-400/40 text-red-200" : s?.tone === "live" ? "border-white/40 text-white" : "border-line-strong text-white/45";
  return <span className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${tone}`}>{s?.l ?? status}</span>;
}

export default async function ProposalsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "open" } = await searchParams;
  const { supabase, profile } = await getSessionProfile();
  const role = profile?.role ?? "";
  const staff = ["owner", "admin", "consultant"].includes(role);
  if (role === "contractor") {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <h1 className="display text-[2.4rem]">Not available.</h1>
        <p className="mt-4 text-white/50">Customer proposals are handled by the Model Corp. team.</p>
      </div>
    );
  }

  const { data, error } = staff
    ? await supabase.from("proposals").select(COLS).order("created_at", { ascending: false }).limit(300)
    : await supabase.from("proposal_customer_view").select(COLS).order("created_at", { ascending: false }).limit(100);
  const all = (data ?? []) as Row[];
  // Customers see only the newest version per project, unless they look at history.
  const ids = [...new Set(all.map((r) => r.project_id))];
  const { data: projects } = ids.length ? await supabase.from("projects").select("id, name").in("id", ids) : { data: [] };
  const name = new Map((projects ?? []).map((p) => [p.id, p.name as string]));

  if (!staff) {
    const latest = all.filter((r) => r.status !== "revised");
    return (
      <div className="mx-auto max-w-[1000px]">
        <PageHeader eyebrow="Your remodel" title="Proposals" sub="Proposals we've sent you. Open one to review the price and scope, then sign or ask for changes." />
        <div className="mt-10 space-y-3">
          {latest.length === 0 ? (
            <p className="rounded-2xl border border-line p-8 text-center text-[14px] text-white/50">No proposals yet. After your design is ready, your proposal will appear here.</p>
          ) : (
            latest.map((r) => (
              <Link key={r.id} href={r.public_token ? `/p/${r.public_token}` : "#"} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-ink-2 p-5 hover:border-white/40">
                <div className="min-w-0">
                  <p className="text-[16px]">{r.title ?? "Proposal"}</p>
                  <p className="mt-1 text-[13px] text-white/50">
                    {name.get(r.project_id) ?? "Project"} · rev. {r.revision} · {r.sent_at ? `sent ${relTime(r.sent_at)}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-[17px] tabular-nums">{usd(r.total_cents)}</span>
                  <Badge status={r.status} />
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    );
  }

  const t = TABS.find((x) => x.k === tab) ?? TABS[0];
  const rows = t.s.length ? all.filter((r) => t.s.includes(r.status)) : all;
  const openTotal = all.filter((r) => r.status === "sent" || r.status === "viewed").reduce((a, r) => a + (r.total_cents ?? 0), 0);
  const signedTotal = all.filter((r) => r.status === "approved").reduce((a, r) => a + (r.total_cents ?? 0), 0);
  const decided = all.filter((r) => r.status === "approved" || r.status === "declined").length;
  const winRate = decided ? Math.round((all.filter((r) => r.status === "approved").length / decided) * 100) : null;

  return (
    <div className="mx-auto max-w-[1320px]">
      <PageHeader eyebrow="Sales" title="Proposals" sub="Every proposal sent, opened, signed or declined. Build a new one from a project's saved estimate." />
      {error && <p className="mt-6 rounded-xl border border-red-400/40 px-4 py-3 text-[13px] text-red-200">Couldn&apos;t load proposals: {error.message}. If this is a new install, run migration 0008.</p>}
      <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-[22px] border border-line bg-line sm:grid-cols-3">
        {[
          { l: "Out for signature", v: usd(openTotal), n: `${all.filter((r) => r.status === "sent" || r.status === "viewed").length} proposals` },
          { l: "Signed", v: usd(signedTotal), n: `${all.filter((r) => r.status === "approved").length} proposals` },
          { l: "Win rate", v: winRate == null ? "—" : `${winRate}%`, n: "signed of decided" },
        ].map((s) => (
          <div key={s.l} className="bg-ink-2 px-6 py-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">{s.l}</p>
            <p className="mt-3 text-[30px] leading-none tracking-[-0.035em] tabular-nums">{s.v}</p>
            <p className="mt-2.5 text-[12px] text-white/40">{s.n}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 flex flex-wrap gap-2">
        {TABS.map((x) => (
          <Link key={x.k} href={`/app/proposals?tab=${x.k}`} className={`h-9 rounded-full px-4 text-[13px] leading-9 ${x.k === t.k ? "bg-white text-black" : "border border-line-strong text-white/60 hover:text-white"}`}>
            {x.l}
          </Link>
        ))}
      </div>
      <div className="mt-6 overflow-hidden rounded-[22px] border border-line">
        {rows.length === 0 ? (
          <p className="p-10 text-center text-[14px] text-white/50">Nothing here. Open a project with a saved estimate and choose “Build proposal”.</p>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id}>
                <Link href={`/app/projects/${r.project_id}/proposal`} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-white/[0.03]">
                  <div className="min-w-0">
                    <p className="text-[15px]">{name.get(r.project_id) ?? "Project"}</p>
                    <p className="mt-1 text-[12.5px] text-white/45">
                      {r.title ?? "Proposal"} · rev. {r.revision}
                      {r.sent_at && ` · sent ${relTime(r.sent_at)}`}
                      {r.viewed_at && ` · opened ${relTime(r.viewed_at)}`}
                      {r.signed_at && ` · signed ${relTime(r.signed_at)}`}
                      {r.declined_at && ` · declined ${relTime(r.declined_at)}`}
                      {r.status === "draft" && ` · started ${relTime(r.created_at)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-[16px] tabular-nums">{usd(r.total_cents)}</span>
                    <Badge status={r.status} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
