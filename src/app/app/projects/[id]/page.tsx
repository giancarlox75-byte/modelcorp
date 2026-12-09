import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { integrations } from "@/lib/config";
import { Workspace } from "@/components/project/Workspace";
import { loadWorkspace } from "@/lib/projects/workspace";
import { briefIsEmpty, briefSummary, conceptPrompts, readBrief } from "@/lib/consult/brief";
import { MeasurementsCard } from "@/components/project/MeasurementsCard";
import { ProjectDetailsForm } from "@/components/project/ProjectDetailsForm";
import { ProjectBrief } from "@/components/project/ProjectBrief";
import { ROOM_LABEL, STATUS_LABEL, budgetLabel, type ProjectRow } from "@/lib/projects/types";
import { PROPOSAL_STATUS, usd } from "@/lib/proposals/types";
import { threadHref } from "@/lib/messages";
import { DELIVERY, isFinanceRole, money, nOrNull, normalizeProfitability, pct } from "@/lib/finance/types";

export const metadata = { title: "Project" };

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getSessionProfile();
  const finance = isFinanceRole(profile?.role);

  const { data: project } = await supabase.from("projects").select("*").eq("id", id).single<ProjectRow>();
  if (!project) notFound();

  const [{ photos, analyses, redesigns, measurements }, { data: versionRows }, { data: estimateRows }] = await Promise.all([
    loadWorkspace(supabase, id),
    supabase.from("design_versions").select("id, name, created_at, approval_requested_at").eq("project_id", id).order("created_at", { ascending: false }),
    supabase.from("estimates").select("total_cents, status, created_at").eq("project_id", id).order("created_at", { ascending: false }).limit(1),
  ]);
  const staff = ["owner", "admin", "consultant"].includes(profile?.role ?? "");
  const { data: proposalRow } = staff
    ? await supabase.from("proposals").select("revision, status, total_cents, public_token").eq("project_id", id).order("revision", { ascending: false }).limit(1).maybeSingle()
    : profile?.role === "contractor"
      ? { data: null }
      : await supabase.from("proposal_customer_view").select("revision, status, total_cents, public_token").eq("project_id", id).neq("status", "revised").order("revision", { ascending: false }).limit(1).maybeSingle();
  const { data: assigned } = staff
    ? await supabase.from("project_assignments").select("contractor_id, status, contractors(business_name, profile_id)").eq("project_id", id).neq("status", "declined")
    : { data: [] };
  const { data: profitRow } = finance ? await supabase.from("project_profitability").select("*").eq("project_id", id).maybeSingle() : { data: null };
  const profit = profitRow ? normalizeProfitability(profitRow) : null;
  const [{ data: taskRows }, { data: openCOs }, { data: custCOs }] = await Promise.all([
    staff ? supabase.from("project_tasks").select("status, due_on").eq("project_id", id) : Promise.resolve({ data: [] }),
    staff ? supabase.from("change_orders").select("id").eq("project_id", id).in("status", ["submitted", "under_review"]) : Promise.resolve({ data: [] }),
    !staff && profile?.role !== "contractor" ? supabase.rpc("customer_change_orders", { p_project: id }) : Promise.resolve({ data: [] }),
  ]);
  const [{ data: teamRows }, { data: msRows }] = await Promise.all([
    staff ? supabase.from("profiles").select("id, full_name").in("role", ["owner", "admin", "consultant"]).order("full_name") : Promise.resolve({ data: [] }),
    supabase.from("project_milestones").select("status").eq("project_id", id),
  ]);
  const { data: catRows } = staff ? await supabase.from("service_categories").select("key, label").eq("active", true).order("sort") : { data: [] };
  const { data: equipRows } = await supabase.rpc("project_equipment_list", { p_project: id });
  const equipment = (equipRows ?? []) as { status: string }[];
  const { data: assessRows } = staff ? await supabase.from("home_assessments").select("id, status").eq("project_id", id).order("created_at", { ascending: false }).limit(1) : { data: [] };
  const assessment = (assessRows ?? [])[0] as { id: string; status: string } | undefined;
  const team = (teamRows ?? []) as { id: string; full_name: string | null }[];
  const ms = (msRows ?? []) as { status: string }[];
  const progress = ms.length ? Math.round((ms.filter((m) => m.status === "done").length / ms.length) * 100) : null;
  const pd = project as ProjectRow & { manager_id: string | null; start_on: string | null; target_end_on: string | null; completed_on: string | null };
  const today = new Date().toISOString().slice(0, 10);
  const tasks = (taskRows ?? []) as { status: string; due_on: string | null }[];
  const openTasks = tasks.filter((t) => t.status !== "approved").length;
  const needsReview = tasks.filter((t) => ["completed", "awaiting_inspection", "blocked"].includes(t.status)).length;
  const overdueTasks = tasks.filter((t) => t.due_on && t.due_on < today && !["completed", "approved"].includes(t.status)).length;
  const customerCOs = (custCOs ?? []) as { customer_status: string }[];
  const pendingCOs = customerCOs.filter((c) => c.customer_status === "pending").length;
  const brief = readBrief((project as ProjectRow & { brief?: unknown }).brief);
  const latestVersion = versionRows?.[0] ?? null;
  const waitingDesigns = ((versionRows ?? []) as { approval_requested_at?: string | null }[]).filter((v) => v.approval_requested_at).length;
  const latestEstimate = estimateRows?.[0] ?? null;

  return (
    <div className="mx-auto max-w-[1400px]">
      <Link href="/app/projects" className="text-[13px] text-white/45 hover:text-white">
        ← Projects
      </Link>
      <div className="mt-6 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-9">
          <div className="flex flex-wrap items-center gap-3">
            <span className="eyebrow">{ROOM_LABEL[project.room_type]}</span>
            <span className="rounded-full border border-line-strong px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-white/55">{STATUS_LABEL[project.status] ?? project.status}</span>
          </div>
          <h1 className="display mt-4 text-[clamp(2.2rem,4.6vw,3.75rem)]">{project.name}</h1>
          {project.description && <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-white/55">{project.description}</p>}
          <div className="mt-12">
            <Workspace
              projectId={project.id}
              photos={photos}
              analyses={analyses}
              redesigns={redesigns}
              ai={{ analysis: integrations.anthropic(), redesign: integrations.imageProvider() }}
              suggestions={conceptPrompts(brief, ROOM_LABEL[project.room_type].toLowerCase())}
            />
          </div>
        </div>
        <aside className="space-y-4 lg:col-span-3">
          {staff && (
            <div className="rounded-[20px] border border-line p-6">
              <p className="eyebrow mb-4">Project details</p>
              <ProjectDetailsForm p={pd} team={team} managerName={team.find((t) => t.id === pd.manager_id)?.full_name ?? null} progress={progress} categories={(catRows ?? []) as { key: string; label: string }[]} />
            </div>
          )}
          {staff && (
            <div className="rounded-[20px] border border-line p-6">
              <p className="eyebrow mb-4">AI project brief</p>
              <ProjectBrief projectId={project.id} />
            </div>
          )}
          {finance && (
            <Link href={`/app/projects/${project.id}/financials`} className="group block rounded-[20px] border border-line p-6 transition-colors hover:border-white/40">
              <div className="flex items-baseline justify-between">
                <p className="eyebrow">Financials</p>
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/35">Owner only</span>
              </div>
              {profit?.contract_price_cents != null ? (
                <>
                  <p className="mt-3 text-[22px] tracking-tight tabular-nums">{money(profit.contract_price_cents)}</p>
                  <p className={`mt-1 text-[13px] ${nOrNull(profit.gross_profit_cents) != null && profit.gross_profit_cents! < 0 ? "text-red-300" : "text-white/50"}`}>
                    {money(profit.gross_profit_cents)} gross profit · {pct(profit.gross_margin)}
                  </p>
                </>
              ) : (
                <p className="mt-3 text-[14px] leading-relaxed text-white/50">No contract price yet. Record the price, costs and payments.</p>
              )}
              <p className="mt-3 font-mono text-[10.5px] text-white/40">{profit ? DELIVERY[profit.delivery_model].short : ""}</p>
              <p className="mt-4 text-[13px] text-white/60 group-hover:text-white">Open financials →</p>
            </Link>
          )}
          {(staff || proposalRow) && (
            <div className="rounded-[20px] border border-line p-6">
              <div className="flex items-baseline justify-between">
                <p className="eyebrow">Proposal</p>
                {proposalRow && <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/45">{PROPOSAL_STATUS[proposalRow.status]?.l ?? proposalRow.status} · rev. {proposalRow.revision}</span>}
              </div>
              {proposalRow ? (
                <p className="mt-3 text-[22px] tracking-tight tabular-nums">{usd(proposalRow.total_cents)}</p>
              ) : (
                <p className="mt-3 text-[14px] leading-relaxed text-white/50">{latestEstimate ? "Turn the saved estimate into a priced proposal the customer can sign online." : "Save an estimate in the 3D studio first, or price the proposal by hand."}</p>
              )}
              {staff ? (
                <Link href={`/app/projects/${project.id}/proposal`} className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-full border border-line-strong text-[13.5px] hover:border-white">
                  {proposalRow ? (proposalRow.status === "draft" ? "Continue draft" : "Open proposal") : "Build proposal"} →
                </Link>
              ) : (
                proposalRow?.public_token && (
                  <Link href={`/p/${proposalRow.public_token}`} className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-full bg-white text-[13.5px] font-medium text-black">
                    {proposalRow.status === "approved" ? "View signed proposal" : "Review and sign"} →
                  </Link>
                )
              )}
            </div>
          )}
          {staff && (
            <Link href={`/app/projects/${project.id}/jobsite`} className="group block rounded-[20px] border border-line p-6 transition-colors hover:border-white/40">
              <p className="eyebrow">Jobsite</p>
              <p className="mt-3 text-[14px] leading-relaxed text-white/50">
                {tasks.length ? `${openTasks} open task${openTasks === 1 ? "" : "s"}` : "Tasks, daily reports, change orders and contractor invoices."}
                {needsReview > 0 && <span className="text-amber-200"> · {needsReview} need attention</span>}
                {overdueTasks > 0 && <span className="text-amber-200"> · {overdueTasks} overdue</span>}
                {(openCOs ?? []).length > 0 && <span className="text-amber-200"> · {(openCOs ?? []).length} change order{(openCOs ?? []).length === 1 ? "" : "s"} to decide</span>}
              </p>
              <p className="mt-4 text-[13px] text-white/60 group-hover:text-white">Open jobsite →</p>
            </Link>
          )}
          {staff && (
            <Link href={assessment ? `/app/assessments/${assessment.id}` : `/app/assessments/new?project=${project.id}`} className="group block rounded-[20px] border border-line p-6 transition-colors hover:border-white/40">
              <p className="eyebrow">Home Intelligence Assessment</p>
              <p className="mt-3 text-[14px] leading-relaxed text-white/55">{assessment ? `Assessment: ${assessment.status}.` : "Review the whole home and send prioritized recommendations with cost ranges."}</p>
              <p className="mt-4 text-[13px] text-white/60 group-hover:text-white">{assessment ? "Open →" : "Start an assessment →"}</p>
            </Link>
          )}
          {(staff || equipment.length > 0) && (
            <Link href={`/app/projects/${project.id}/equipment`} className="group block rounded-[20px] border border-line p-6 transition-colors hover:border-white/40">
              <p className="eyebrow">Equipment & smart home</p>
              <p className="mt-3 text-[14px] leading-relaxed text-white/55">
                {equipment.length
                  ? `${equipment.filter((e) => e.status === "installed").length} of ${equipment.filter((e) => e.status !== "removed").length} installed. Models, warranties and manuals.`
                  : "Equipment, installation status, warranties and manuals for this home."}
              </p>
              <p className="mt-4 text-[13px] text-white/60 group-hover:text-white">Open →</p>
            </Link>
          )}
          {profile?.role !== "contractor" && (
            <Link href={`/app/projects/${project.id}/progress`} className={`group block rounded-[20px] border p-6 transition-colors hover:border-white/40 ${!staff && waitingDesigns ? "border-white/40 bg-white/[0.04]" : "border-line"}`}>
              <p className="eyebrow">{staff ? "Homeowner portal" : "Progress"}</p>
              <p className="mt-3 text-[14px] leading-relaxed text-white/55">
                {!staff && waitingDesigns ? `A design is waiting for your approval.` : staff ? "Timeline, updates, design approvals, payments, walkthrough, warranty and documents." : "Timeline, updates, payments, documents, walkthrough and warranty."}
              </p>
              <p className="mt-4 text-[13px] text-white/60 group-hover:text-white">Open →</p>
            </Link>
          )}
          {customerCOs.length > 0 && (
            <Link href={`/app/projects/${project.id}/changes`} className={`group block rounded-[20px] border p-6 transition-colors hover:border-white/40 ${pendingCOs ? "border-white/40 bg-white/[0.04]" : "border-line"}`}>
              <p className="eyebrow">Change orders</p>
              <p className="mt-3 text-[14px] leading-relaxed text-white/60">{pendingCOs ? `${pendingCOs} waiting for your approval.` : `${customerCOs.length} change order${customerCOs.length === 1 ? "" : "s"} on file.`}</p>
              <p className="mt-4 text-[13px] text-white/60 group-hover:text-white">Review →</p>
            </Link>
          )}
          {staff && (
            <Link href={`/app/projects/${project.id}/bids`} className="group block rounded-[20px] border border-line p-6 transition-colors hover:border-white/40">
              <p className="eyebrow">Contractor bids</p>
              <p className="mt-3 text-[14px] leading-relaxed text-white/50">
                {(assigned ?? []).length ? `${(assigned ?? []).length} contractor${(assigned ?? []).length === 1 ? "" : "s"} on this project.` : "Invite contractors to price the work and compare quotes."}
              </p>
              <p className="mt-4 text-[13px] text-white/60 group-hover:text-white">Open bids →</p>
            </Link>
          )}
          {profile?.role !== "contractor" && (
            <div className="rounded-[20px] border border-line p-6">
              <p className="eyebrow">Messages</p>
              <p className="mt-3 text-[14px] leading-relaxed text-white/50">{staff ? "Talk with the homeowner, or privately with a contractor on this project." : "Questions about your project? Message the Model Corp. team."}</p>
              <div className="mt-5 flex flex-col gap-2">
                <Link href={threadHref(project.id)} className="inline-flex h-11 w-full items-center justify-center rounded-full border border-line-strong text-[13.5px] hover:border-white">
                  {staff ? "Message homeowner" : "Message the team"} →
                </Link>
                {(assigned ?? []).map((a) => {
                  const c = (Array.isArray(a.contractors) ? a.contractors[0] : a.contractors) as { business_name: string; profile_id: string | null } | null;
                  return (
                    <Link key={a.contractor_id} href={threadHref(project.id, a.contractor_id)} className="inline-flex h-11 w-full items-center justify-center rounded-full border border-line-strong px-4 text-[13.5px] hover:border-white">
                      <span className="truncate">Message {c?.business_name ?? "contractor"}</span>
                      {!c?.profile_id && <span className="ml-2 font-mono text-[10px] text-white/35">no login</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
          <div className="rounded-[20px] border border-line p-6">
            <p className="eyebrow mb-3">Budget</p>
            <p className="text-[18px] tracking-tight">{budgetLabel(project.budget_min, project.budget_max)}</p>
            {brief && !briefIsEmpty(brief) && (
              <div className="mt-5 border-t border-line pt-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">Design brief</p>
                <p className="mt-2 text-[14px] leading-relaxed text-white/75">{briefSummary(brief)}</p>
                {brief.keep && <p className="mt-2 text-[13px] text-white/50">Keep: {brief.keep}</p>}
                {brief.notes && <p className="mt-2 whitespace-pre-wrap text-[13px] text-white/50">{brief.notes}</p>}
              </div>
            )}
          </div>
          <MeasurementsCard projectId={project.id} rows={measurements} />
          <div className="rounded-[20px] border border-line bg-ink-2 p-6">
            <p className="eyebrow mb-3">3D design</p>
            {latestVersion ? (
              <>
                <p className="text-[18px] tracking-tight">{latestVersion.name}</p>
                <p className="mt-1 text-[13px] text-white/45">
                  {versionRows!.length} version{versionRows!.length === 1 ? "" : "s"} saved
                </p>
              </>
            ) : (
              <p className="text-[14px] leading-relaxed text-white/50">
                Lay out the room in 3D at its real dimensions. Quantities and a preliminary estimate update as you design.
              </p>
            )}
            {latestEstimate && (
              <div className="mt-5 border-t border-line pt-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">Preliminary estimate</p>
                <p className="mt-1 text-[22px] tracking-tight tabular-nums">{(latestEstimate.total_cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })}</p>
                <p className="mt-1 text-[12px] text-white/40">Planning allowances. A contractor confirms the final price.</p>
              </div>
            )}
            <Link href={`/app/projects/${project.id}/studio`} className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full bg-white text-[13.5px] font-medium text-black">
              {latestVersion ? "Open 3D studio" : "Start 3D design"} →
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
