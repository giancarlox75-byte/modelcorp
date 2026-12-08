import Link from "next/link";
import { getSessionProfile } from "@/lib/supabase/server";
import { PageHeader, relTime } from "@/components/app/ui";
import { ROOM_LABEL } from "@/lib/projects/types";
import { ASSIGNMENT_STATUS, QUOTE_STATUS } from "@/lib/bids/types";
import { money } from "@/lib/finance/types";

export const metadata = { title: "Bids" };

interface Row {
  assignment_id: string;
  project_id: string;
  project_name: string;
  room_type: string;
  status: string;
  bid_due_on: string | null;
  invited_at: string;
  quote_status: string | null;
  quote_total_cents: number | null;
  quote_submitted_at: string | null;
  contractor_name?: string;
}

const due = (d: string | null) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : null);

export default async function BidsPage() {
  const { supabase, profile } = await getSessionProfile();
  const role = profile?.role ?? "";
  const staff = ["owner", "admin", "consultant"].includes(role);
  if (!staff && role !== "contractor") {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <h1 className="display text-[2.4rem]">For contractors.</h1>
      </div>
    );
  }

  let rows: Row[] = [];
  let error: string | null = null;
  if (staff) {
    const { data, error: e } = await supabase
      .from("project_assignments")
      .select("id, project_id, status, bid_due_on, created_at, contractor_id, projects(name, room_type), contractors(business_name)")
      .order("created_at", { ascending: false })
      .limit(300);
    error = e?.message ?? null;
    const { data: quotes } = await supabase.from("quotes").select("project_id, contractor_id, status, total_cents, submitted_at");
    const qmap = new Map((quotes ?? []).map((q) => [`${q.project_id}:${q.contractor_id}`, q]));
    const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);
    rows = (data ?? []).map((a) => {
      const p = one(a.projects as { name: string; room_type: string } | { name: string; room_type: string }[] | null);
      const c = one(a.contractors as { business_name: string } | { business_name: string }[] | null);
      const q = qmap.get(`${a.project_id}:${a.contractor_id}`);
      return {
        assignment_id: a.id,
        project_id: a.project_id,
        project_name: p?.name ?? "Project",
        room_type: p?.room_type ?? "",
        status: a.status,
        bid_due_on: a.bid_due_on,
        invited_at: a.created_at,
        quote_status: q?.status ?? null,
        quote_total_cents: q?.total_cents ?? null,
        quote_submitted_at: q?.submitted_at ?? null,
        contractor_name: c?.business_name,
      };
    });
  } else {
    const { data, error: e } = await supabase.rpc("my_bid_requests");
    error = e?.message ?? null;
    rows = (data ?? []) as Row[];
  }

  const open = rows.filter((r) => r.status === "invited" || r.status === "accepted");
  const jobs = rows.filter((r) => r.status === "active" || r.status === "completed");
  const closed = rows.filter((r) => r.status === "declined");

  const Section = ({ title, list, empty }: { title: string; list: Row[]; empty: string }) => (
    <section className="mt-10">
      <p className="eyebrow">{title}</p>
      <div className="mt-4 overflow-hidden rounded-[22px] border border-line">
        {list.length === 0 ? (
          <p className="p-8 text-center text-[14px] text-white/45">{empty}</p>
        ) : (
          <ul className="divide-y divide-line">
            {list.map((r) => (
              <li key={r.assignment_id}>
                <Link href={staff ? `/app/projects/${r.project_id}/bids` : `/app/bids/${r.assignment_id}`} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-white/[0.03]">
                  <div className="min-w-0">
                    <p className="text-[15px]">
                      {r.project_name}
                      {staff && r.contractor_name && <span className="text-white/45"> · {r.contractor_name}</span>}
                    </p>
                    <p className="mt-1 text-[12.5px] text-white/45">
                      {ROOM_LABEL[r.room_type] ?? r.room_type} · invited {relTime(r.invited_at)}
                      {r.bid_due_on && (r.status === "invited" || r.status === "accepted") && ` · due ${due(r.bid_due_on)}`}
                      {r.quote_submitted_at && ` · quoted ${relTime(r.quote_submitted_at)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    {r.quote_total_cents != null && <span className="text-[15px] tabular-nums">{money(r.quote_total_cents)}</span>}
                    <span className="rounded-full border border-line-strong px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-white/60">
                      {r.quote_status && r.status !== "active" ? QUOTE_STATUS[r.quote_status] : ASSIGNMENT_STATUS[r.status] ?? r.status}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader
        eyebrow={staff ? "Contractors" : "Your work"}
        title={staff ? "Bids" : "Bids and jobs"}
        sub={staff ? "Every bid request out to contractors, across projects. Invite contractors from a project's Bids page." : "Projects the Model Corp. team invited you to price, and jobs you've been awarded."}
      />
      {error && <p className="mt-6 rounded-xl border border-red-400/40 px-4 py-3 text-[13px] text-red-200">Couldn&apos;t load bids: {error}. If this is a new install, run migration 0010.</p>}
      <Section title="Open bid requests" list={open} empty={staff ? "No open bid requests." : "No open bid requests right now. You'll see them here when the team invites you."} />
      <Section title={staff ? "Awarded" : "Your jobs"} list={jobs} empty="Nothing awarded yet." />
      {closed.length > 0 && <Section title="Declined" list={closed} empty="" />}
    </div>
  );
}
