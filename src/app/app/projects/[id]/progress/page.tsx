import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { signPaths } from "@/lib/jobsite/load";
import { Tabs } from "@/components/jobsite/kit";
import { Timeline, Updates } from "@/components/portal/Timeline";
import { DesignApprovals } from "@/components/portal/DesignApprovals";
import { Payments } from "@/components/portal/Payments";
import { Closeout } from "@/components/portal/Closeout";
import { Documents } from "@/components/portal/Documents";
import {
  DOC_COLUMNS,
  MILESTONE_COLUMNS,
  UPDATE_COLUMNS,
  WALK_COLUMNS,
  WARRANTY_COLUMNS,
  type CustomerPayments,
  type DesignApproval,
  type DesignVersion,
  type DocRow,
  type MilestoneRow,
  type Signoff,
  type UpdateRow,
  type WalkItem,
  type WarrantyRow,
} from "@/lib/portal/types";

export const metadata = { title: "Project progress" };

const TABS = ["timeline", "updates", "design", "payments", "closeout", "documents"] as const;
type Tab = (typeof TABS)[number];

export default async function ProgressPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab: rawTab } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");
  const role = profile?.role ?? "customer";
  if (role === "contractor") redirect(`/app/jobs/${id}`);
  const staff = ["owner", "admin", "consultant"].includes(role);

  const { data: project } = await supabase.from("projects").select("id, name, status, owner_id, approved_version_id").eq("id", id).maybeSingle();
  if (!project) notFound();
  const customer = !staff;
  const tab: Tab = (TABS as readonly string[]).includes(rawTab ?? "") ? (rawTab as Tab) : "timeline";

  // Counts for the tab badges, then the data for the open tab.
  const [{ data: versionRows }, { count: openWalk }, { count: openWarranty }] = await Promise.all([
    supabase.from("design_versions").select("id, name, created_at, approval_requested_at").eq("project_id", id).order("created_at", { ascending: false }),
    supabase.from("walkthrough_items").select("id", { count: "exact", head: true }).eq("project_id", id).eq("status", customer ? "fixed" : "open"),
    staff ? supabase.from("warranty_requests").select("id", { count: "exact", head: true }).eq("project_id", id).in("status", ["submitted", "reviewing"]) : Promise.resolve({ count: 0 }),
  ]);
  const versions = (versionRows ?? []) as DesignVersion[];
  const waitingDesigns = versions.filter((v) => v.approval_requested_at).length;
  const signer = profile?.full_name ?? "";

  let body: React.ReactNode = null;
  if (tab === "timeline") {
    const { data } = await supabase.from("project_milestones").select(MILESTONE_COLUMNS).eq("project_id", id).order("sort").order("planned_on", { nullsFirst: false });
    body = <Timeline projectId={id} staff={staff} milestones={(data ?? []) as MilestoneRow[]} />;
  } else if (tab === "updates") {
    const { data } = await supabase.from("project_updates").select(UPDATE_COLUMNS).eq("project_id", id).order("created_at", { ascending: false }).limit(100);
    const updates = (data ?? []) as UpdateRow[];
    const ids = [...new Set(updates.map((u) => u.author_id).filter(Boolean))] as string[];
    const [{ data: people }, urls] = await Promise.all([ids.length ? supabase.from("profiles").select("id, full_name").in("id", ids) : Promise.resolve({ data: [] }), signPaths(supabase, updates.flatMap((u) => u.photo_paths))]);
    const authors = Object.fromEntries(((people ?? []) as { id: string; full_name: string | null }[]).map((p) => [p.id, p.full_name ?? "Model Corp."]));
    body = <Updates projectId={id} userId={user.id} staff={staff} updates={updates} urls={urls} authors={authors} />;
  } else if (tab === "design") {
    const { data } = await supabase.from("design_approvals").select("id, version_id, decision, signer_name, note, decided_at").eq("project_id", id).order("decided_at", { ascending: false });
    body = <DesignApprovals projectId={id} staff={staff} customer={customer} versions={versions} approvals={(data ?? []) as DesignApproval[]} approvedId={project.approved_version_id} signerDefault={signer} />;
  } else if (tab === "payments") {
    const [{ data }, { data: cos }] = await Promise.all([supabase.rpc("customer_payments", { p_project: id }), supabase.rpc("customer_change_orders", { p_project: id })]);
    const raw = data as CustomerPayments | null;
    const pay = raw ? { ...raw, contract_cents: raw.contract_cents == null ? null : Number(raw.contract_cents), changes_cents: Number(raw.changes_cents ?? 0), payments: (raw.payments ?? []).map((p) => ({ ...p, amount_cents: Number(p.amount_cents) })) } : null;
    const orders = (cos ?? []) as { customer_status: string }[];
    const pending = orders.filter((o) => o.customer_status === "pending").length;
    body = (
      <>
        <Payments data={pay} staff={staff} />
        {orders.length > 0 && (
          <Link href={`/app/projects/${id}/changes`} className={`mt-8 flex items-center justify-between gap-4 rounded-2xl border p-4 hover:border-white/40 ${pending ? "border-white/40 bg-white/[0.04]" : "border-white/10"}`}>
            <span className="text-[14px]">{pending ? `${pending} change order${pending === 1 ? "" : "s"} waiting for your approval` : `${orders.length} change order${orders.length === 1 ? "" : "s"} on this project`}</span>
            <span className="text-[13px] text-white/60">Review →</span>
          </Link>
        )}
      </>
    );
  } else if (tab === "closeout") {
    const [{ data: items }, { data: so }, { data: wr }] = await Promise.all([
      supabase.from("walkthrough_items").select(WALK_COLUMNS).eq("project_id", id).order("created_at"),
      supabase.from("project_signoffs").select("signer_name, note, signed_at").eq("project_id", id).eq("kind", "walkthrough").maybeSingle(),
      supabase.from("warranty_requests").select(WARRANTY_COLUMNS).eq("project_id", id).order("created_at", { ascending: false }),
    ]);
    const walk = (items ?? []) as WalkItem[];
    const warranty = (wr ?? []) as WarrantyRow[];
    const urls = await signPaths(supabase, [...walk.flatMap((w) => w.photo_paths), ...warranty.flatMap((w) => w.photo_paths)]);
    body = <Closeout projectId={id} userId={user.id} staff={staff} customer={customer} projectStatus={project.status} items={walk} signoff={(so ?? null) as Signoff} warranty={warranty} urls={urls} signerDefault={signer} />;
  } else {
    const [{ data }, { data: prop }] = await Promise.all([
      supabase.from("documents").select(DOC_COLUMNS).eq("project_id", id).order("created_at", { ascending: false }),
      staff
        ? supabase.from("proposals").select("revision").eq("project_id", id).neq("status", "draft").limit(1).maybeSingle()
        : supabase.from("proposal_customer_view").select("public_token").eq("project_id", id).neq("status", "revised").order("revision", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const docs = (data ?? []) as DocRow[];
    const urls = await signPaths(supabase, docs.map((d) => d.storage_path));
    const token = (prop as { public_token?: string } | null)?.public_token;
    const proposalHref = staff ? (prop ? `/app/projects/${id}/proposal` : null) : token ? `/p/${token}` : null;
    body = <Documents projectId={id} userId={user.id} staff={staff} docs={docs} urls={urls} proposalHref={proposalHref} />;
  }

  return (
    <div className="mx-auto max-w-[1000px]">
      <Link href={`/app/projects/${id}`} className="text-[13px] text-white/45 hover:text-white">
        ← {project.name}
      </Link>
      <div className="mt-6">
        <p className="eyebrow">{staff ? "Homeowner portal" : "Your project"}</p>
        <h1 className="display mt-3 text-[clamp(2rem,4vw,3rem)]">{project.name}</h1>
        {staff && <p className="mt-2 text-[13.5px] text-white/45">What you post here, the homeowner sees. Hidden milestones and internal documents stay with staff.</p>}
      </div>
      <div className="mt-8">
        <Tabs
          current={tab}
          base={`/app/projects/${id}/progress?tab=`}
          tabs={[
            { k: "timeline", l: "Timeline" },
            { k: "updates", l: "Updates" },
            { k: "design", l: "Design", badge: customer ? waitingDesigns : 0 },
            { k: "payments", l: "Payments" },
            { k: "closeout", l: "Walkthrough & warranty", badge: (openWalk ?? 0) + (openWarranty ?? 0) },
            { k: "documents", l: "Documents" },
          ]}
        />
      </div>
      <div className="mt-8">{body}</div>
    </div>
  );
}
