import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { TRADE_LABEL, isFinanceRole, type ContractorRow, type Trade } from "@/lib/finance/types";
import { STATUS_LABEL } from "@/lib/projects/types";
import { INVOICE_STATUS, money, shortDate } from "@/lib/jobsite/types";
import { Card, CardHeader, Pill, Stat, StatGrid } from "@/components/app/ui";
import { ContractorForm } from "@/components/finance/ContractorsView";
import { CredentialsPanel, InvitePanel, StatusControls, type Credential } from "@/components/contractors/ContractorAdmin";
import { saveContractor } from "../actions";

export const metadata = { title: "Contractor" };

const STATUS_TONE: Record<string, "default" | "solid" | "warn" | "ok"> = { verified: "ok", pending: "solid", rejected: "warn", suspended: "warn" };

export default async function ContractorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");
  const role = profile?.role ?? "customer";
  if (!["owner", "admin", "consultant"].includes(role)) redirect("/app");
  const fin = isFinanceRole(role);

  const { data: c } = await supabase
    .from("contractors")
    .select("id, business_name, contact_name, email, phone, trades, is_general_contractor, status, profile_id, created_at, license_number, license_state, insurance_carrier, insurance_expires_on, address, service_areas, verified_at")
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();
  const contractor = c as ContractorRow & { service_areas: string[]; verified_at: string | null };

  const [{ data: credRows }, { data: note }, { data: assigns }, { data: tasks }, { data: invoices }, { data: quotes }, { data: invites }, { data: reports }] = await Promise.all([
    supabase.from("contractor_credentials").select("id, kind, number, issuer, expires_on, storage_path, reviewed, reviewed_at, review_note, created_at").eq("contractor_id", id).order("created_at", { ascending: false }),
    supabase.from("contractor_notes").select("body").eq("contractor_id", id).maybeSingle(),
    supabase.from("project_assignments").select("project_id, status, created_at, projects(name, status, completed_on)").eq("contractor_id", id).order("created_at", { ascending: false }),
    supabase.from("project_tasks").select("status, due_on, approved_at, review_note").eq("contractor_id", id),
    fin ? supabase.from("contractor_invoices").select("id, project_id, invoice_number, amount_cents, status, created_at, paid_on").eq("contractor_id", id).order("created_at", { ascending: false }).limit(50) : Promise.resolve({ data: [] }),
    supabase.from("quotes").select("status").eq("contractor_id", id),
    fin ? supabase.from("contractor_invites").select("id, email, expires_at, accepted_at").eq("contractor_id", id).order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
    supabase.from("daily_reports").select("id", { count: "exact", head: false }).eq("contractor_id", id).eq("status", "submitted"),
  ]);
  const creds = (credRows ?? []) as Credential[];
  const paths = creds.map((x) => x.storage_path).filter(Boolean) as string[];
  const { data: signed } = paths.length ? await supabase.storage.from("contractor-docs").createSignedUrls(paths, 3600) : { data: [] };
  const urls = Object.fromEntries((signed ?? []).filter((s) => s.signedUrl && s.path).map((s) => [s.path!, s.signedUrl as string]));

  const today = new Date().toISOString().slice(0, 10);
  const valid = (k: string) => creds.some((x) => x.kind === k && x.reviewed && x.storage_path && (!x.expires_on || x.expires_on >= today));
  const needsLicense = contractor.is_general_contractor || !!contractor.license_number?.trim() || contractor.trades.some((t) => ["general", "plumbing", "electrical", "hvac", "roofing"].includes(t));
  const checks = [{ l: "Insurance certificate uploaded, reviewed and current", ok: valid("insurance") }, ...(needsLicense ? [{ l: "License uploaded, reviewed and current", ok: valid("license") }] : [])];

  const projects = ((assigns ?? []) as unknown as { project_id: string; status: string; projects: { name: string; status: string; completed_on: string | null } | null }[]).filter((a) => a.status !== "declined");
  const active = projects.filter((a) => ["accepted", "active"].includes(a.status) && a.projects?.status !== "completed");
  const done = projects.filter((a) => a.status === "completed" || a.projects?.status === "completed");
  const t = (tasks ?? []) as { status: string; due_on: string | null; approved_at: string | null; review_note: string | null }[];
  const approved = t.filter((x) => x.status === "approved");
  const onTime = approved.filter((x) => x.due_on && x.approved_at && x.approved_at.slice(0, 10) <= x.due_on).length;
  const withDue = approved.filter((x) => x.due_on).length;
  const overdue = t.filter((x) => x.due_on && x.due_on < today && !["completed", "approved"].includes(x.status)).length;
  const q = (quotes ?? []) as { status: string }[];
  const inv = ((invoices ?? []) as { id: string; project_id: string; invoice_number: string | null; amount_cents: number; status: string; created_at: string; paid_on: string | null }[]).map((i) => ({ ...i, amount_cents: Number(i.amount_cents) }));
  const paid = inv.filter((i) => i.status === "paid").reduce((a, i) => a + i.amount_cents, 0);
  const owed = inv.filter((i) => i.status === "approved").reduce((a, i) => a + i.amount_cents, 0);
  const projectName = (pid: string) => projects.find((p) => p.project_id === pid)?.projects?.name ?? "Project";

  return (
    <div className="mx-auto max-w-[1200px]">
      <Link href="/app/contractors" className="text-[13px] text-white/45 hover:text-white">
        ← Contractors
      </Link>
      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={STATUS_TONE[contractor.status]}>{contractor.status}</Pill>
            {contractor.is_general_contractor && <Pill>General contractor</Pill>}
            {!contractor.profile_id && <Pill>No portal login</Pill>}
          </div>
          <h1 className="display mt-3 text-[clamp(2rem,4vw,3rem)]">{contractor.business_name}</h1>
          <p className="mt-2 text-[14px] text-white/55">{[contractor.contact_name, contractor.phone, contractor.email].filter(Boolean).join(" · ") || "No contact details"}</p>
          {contractor.address && <p className="text-[13.5px] text-white/45">{contractor.address}</p>}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {contractor.trades.map((x) => (
              <span key={x} className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[12px] text-white/70">
                {TRADE_LABEL[x as Trade] ?? x}
              </span>
            ))}
            {(contractor.service_areas ?? []).map((a) => (
              <span key={a} className="rounded-full border border-white/10 px-2.5 py-0.5 text-[12px] text-white/50">
                {a}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-8">
        <StatGrid>
          <Stat label="Active projects" value={active.length} note={`${done.length} completed`} />
          <Stat label="Tasks approved" value={approved.length} note={withDue ? `${Math.round((onTime / withDue) * 100)}% by the due date` : "no dated tasks yet"} />
          <Stat label="Overdue tasks" value={overdue} note={`${(reports ?? []).length} daily reports sent`} />
          <Stat label={fin ? "Paid to date" : "Bids won"} value={fin ? money(paid) : q.filter((x) => x.status === "accepted").length} note={fin ? `${money(owed)} approved, unpaid` : `${q.filter((x) => x.status !== "draft").length} submitted`} />
        </StatGrid>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <Card>
            <CardHeader label="Licenses, insurance and documents" />
            <CredentialsPanel contractorId={id} userId={user.id} creds={creds} urls={urls} canReview={fin} uploadFolder={`c/${id}`} />
          </Card>
          <Card>
            <CardHeader label="Projects" />
            {projects.length === 0 ? (
              <p className="text-[13.5px] text-white/45">Not on any projects yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {projects.map((p) => (
                  <li key={p.project_id} className="flex items-center justify-between gap-3 py-2.5">
                    <Link href={`/app/projects/${p.project_id}/jobsite`} className="text-[14px] hover:underline">
                      {p.projects?.name ?? "Project"}
                    </Link>
                    <span className="font-mono text-[11px] text-white/45">
                      {p.status} · {STATUS_LABEL[p.projects?.status ?? ""] ?? p.projects?.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {fin && (
            <Card>
              <CardHeader label="Payment history" />
              {inv.length === 0 ? (
                <p className="text-[13.5px] text-white/45">No invoices yet.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {inv.map((i) => (
                    <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                      <div>
                        <p className="text-[14px] tabular-nums">
                          {money(i.amount_cents)} {i.invoice_number && <span className="text-white/45">#{i.invoice_number}</span>}
                        </p>
                        <p className="font-mono text-[11px] text-white/40">
                          {projectName(i.project_id)} · {shortDate(i.created_at)}
                          {i.paid_on ? ` · paid ${shortDate(i.paid_on)}` : ""}
                        </p>
                      </div>
                      <Pill tone={i.status === "paid" ? "ok" : i.status === "submitted" ? "warn" : "default"}>{INVOICE_STATUS[i.status] ?? i.status}</Pill>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader label="Verification" right={contractor.verified_at ? `since ${shortDate(contractor.verified_at)}` : undefined} />
            {fin ? <StatusControls contractorId={id} status={contractor.status} checks={checks} /> : <p className="text-[13.5px] text-white/50">The owner or an admin verifies contractors.</p>}
          </Card>
          {fin && (
            <Card>
              <CardHeader label="Portal access" />
              <InvitePanel contractorId={id} invites={(invites ?? []) as { id: string; email: string | null; expires_at: string; accepted_at: string | null }[]} hasLogin={!!contractor.profile_id} />
            </Card>
          )}
          {fin && (
            <Card>
              <CardHeader label="Details and internal notes" />
              <ContractorForm id={id} initial={{ ...contractor, notes: (note as { body?: string } | null)?.body ?? null }} save={saveContractor} />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
