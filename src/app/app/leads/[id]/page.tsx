import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { CRM_KIND, LEAD_STATUS_LABEL } from "@/lib/leads/status";
import { ROOM_LABEL, STATUS_LABEL } from "@/lib/projects/types";
import { Card, CardHeader, Pill } from "@/components/app/ui";
import { ContactForm, DeleteInteraction, LogInteraction, StatusForm, type Lead } from "@/components/leads/CustomerProfile";

export const metadata = { title: "Customer" };

type Item = { at: string; kind: string; title: string; body?: string | null; by?: string | null; href?: string; id?: string; follow?: string | null };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");
  if (!["owner", "admin", "consultant"].includes(profile?.role ?? "")) redirect("/app");

  const { data: lead } = await supabase
    .from("leads")
    .select("id, full_name, email, phone, address_line1, city, region, postal_code, status, notes, assigned_to, source, customer_id, created_at, room_type, timeline, budget_range, message, utm_campaign")
    .eq("id", id)
    .maybeSingle();
  if (!lead) notFound();
  const l = lead as Lead & { source: string | null; customer_id: string | null; created_at: string; room_type: string | null; timeline: string | null; budget_range: string | null; message: string | null; utm_campaign: string | null };

  const [{ data: notes }, { data: appts }, { data: projByLead }, { data: projByOwner }, { data: team }] = await Promise.all([
    supabase.from("crm_interactions").select("id, kind, direction, summary, occurred_at, follow_up_on, created_by").eq("lead_id", id).order("occurred_at", { ascending: false }).limit(200),
    supabase.from("appointments").select("id, kind, status, starts_at, outcome").eq("lead_id", id).order("starts_at", { ascending: false }),
    supabase.from("projects").select("id, name, room_type, status, created_at, property_address").eq("lead_id", id),
    l.customer_id ? supabase.from("projects").select("id, name, room_type, status, created_at, property_address").eq("owner_id", l.customer_id) : Promise.resolve({ data: [] }),
    supabase.from("profiles").select("id, full_name").in("role", ["owner", "admin", "consultant"]).order("full_name"),
  ]);
  const projects = [...new Map([...(projByLead ?? []), ...(projByOwner ?? [])].map((p) => [p.id, p])).values()] as { id: string; name: string; room_type: string; status: string; created_at: string; property_address: string | null }[];
  const people = new Map(((team ?? []) as { id: string; full_name: string | null }[]).map((t) => [t.id, t.full_name ?? "Team"]));

  // Messages on their projects count toward the communication history.
  const pids = projects.map((p) => p.id);
  const { data: msgs } = pids.length ? await supabase.from("messages").select("id, project_id, body, created_at, sender_id").in("project_id", pids).order("created_at", { ascending: false }).limit(30) : { data: [] };

  const items: Item[] = [
    { at: l.created_at, kind: "Created", title: `Lead added${l.source ? ` · ${l.source}` : ""}${l.utm_campaign ? ` · ${l.utm_campaign}` : ""}`, body: l.message },
    ...((notes ?? []) as { id: string; kind: string; direction: string | null; summary: string; occurred_at: string; follow_up_on: string | null; created_by: string | null }[]).map((n) => ({
      id: n.id,
      at: n.occurred_at,
      kind: CRM_KIND[n.kind] ?? n.kind,
      title: n.direction === "inbound" ? "From customer" : n.direction === "outbound" ? "To customer" : "",
      body: n.summary,
      by: n.created_by ? people.get(n.created_by) : null,
      follow: n.follow_up_on,
    })),
    ...((appts ?? []) as { id: string; kind: string; status: string; starts_at: string; outcome: string | null }[]).map((a) => ({ at: a.starts_at, kind: "Appointment", title: `${a.kind.replace("_", " ")} · ${a.status.replace("_", " ")}`, body: a.outcome, href: `/app/consult/${a.id}` })),
    ...projects.map((p) => ({ at: p.created_at, kind: "Project", title: `${p.name} started`, href: `/app/projects/${p.id}` })),
    ...((msgs ?? []) as { id: string; project_id: string; body: string; created_at: string; sender_id: string | null }[]).map((m) => ({
      at: m.created_at,
      kind: "Message",
      title: m.sender_id === l.customer_id ? "From customer" : people.get(m.sender_id ?? "") ? `From ${people.get(m.sender_id ?? "")}` : "Project message",
      body: m.body?.slice(0, 280),
      href: `/app/messages?p=${m.project_id}`,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const followUps = items.filter((i) => i.follow && i.follow >= new Date().toISOString().slice(0, 10));

  return (
    <div className="mx-auto max-w-[1200px]">
      <Link href="/app/leads" className="text-[13px] text-white/45 hover:text-white">
        ← Leads and customers
      </Link>
      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Pill tone={l.status === "won" ? "ok" : l.status === "lost" ? "default" : "solid"}>{LEAD_STATUS_LABEL[l.status] ?? l.status}</Pill>
          <h1 className="display mt-3 text-[clamp(2rem,4vw,3rem)]">{l.full_name}</h1>
          <p className="mt-2 text-[14px] text-white/60">
            {l.phone && (
              <a href={`tel:${l.phone}`} className="hover:underline">
                {l.phone}
              </a>
            )}
            {l.phone && l.email && " · "}
            {l.email && (
              <a href={`mailto:${l.email}`} className="hover:underline">
                {l.email}
              </a>
            )}
          </p>
          <p className="text-[13.5px] text-white/45">{[l.address_line1, l.city, [l.region, l.postal_code].filter(Boolean).join(" ")].filter(Boolean).join(", ") || "No property address"}</p>
          {(l.room_type || l.timeline || l.budget_range) && <p className="mt-1 font-mono text-[11px] text-white/40">{[l.room_type, l.timeline && `timeline ${l.timeline}`, l.budget_range && `budget ${l.budget_range}`].filter(Boolean).join(" · ")}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/app/consult" className="inline-flex h-10 items-center rounded-full bg-white px-4 text-[13px] font-medium text-black">
            Consultations
          </Link>
        </div>
      </div>

      <div className="mt-8 grid items-start gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <Card>
            <CardHeader label="Log an interaction" />
            <LogInteraction leadId={l.id} />
          </Card>
          <Card>
            <CardHeader label={`History · ${items.length}`} right={followUps.length ? `${followUps.length} follow-up${followUps.length === 1 ? "" : "s"} planned` : undefined} />
            <ol className="relative space-y-4 border-l border-white/10 pl-5">
              {items.map((i, k) => (
                <li key={k} className="relative">
                  <span className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full bg-white/50" />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13.5px]">
                      <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-white/45">{i.kind}</span> {i.href ? <Link href={i.href} className="hover:underline">{i.title}</Link> : i.title}
                    </p>
                    <span className="font-mono text-[11px] text-white/35">{new Date(i.at).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                  </div>
                  {i.body && <p className="mt-1 whitespace-pre-wrap text-[13.5px] text-white/70">{i.body}</p>}
                  <div className="mt-1 flex gap-3 text-[12px] text-white/40">
                    {i.by && <span>{i.by}</span>}
                    {i.follow && <span className="text-amber-200/80">Follow up {new Date(i.follow + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>}
                    {i.id && <DeleteInteraction leadId={l.id} id={i.id} />}
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader label="Pipeline" />
            <StatusForm lead={l} team={(team ?? []) as { id: string; full_name: string | null }[]} />
          </Card>
          <Card>
            <CardHeader label="Projects" />
            {projects.length === 0 ? (
              <p className="text-[13.5px] text-white/45">No projects yet. Start one from a consultation.</p>
            ) : (
              <ul className="divide-y divide-line">
                {projects.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                    <Link href={`/app/projects/${p.id}`} className="text-[14px] hover:underline">
                      {p.name}
                    </Link>
                    <span className="font-mono text-[11px] text-white/45">
                      {ROOM_LABEL[p.room_type] ?? p.room_type} · {STATUS_LABEL[p.status] ?? p.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {projects.length > 0 && <p className="mt-3 text-[12.5px] text-white/40">Documents for each project are under its portal → Documents.</p>}
          </Card>
          <Card>
            <CardHeader label="Contact and property" />
            <ContactForm lead={l} />
          </Card>
        </div>
      </div>
    </div>
  );
}
