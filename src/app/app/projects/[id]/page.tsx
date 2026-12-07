import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { integrations } from "@/lib/config";
import { Workspace, type WSAnalysis, type WSPhoto, type WSRedesign } from "@/components/project/Workspace";
import { MeasurementsCard } from "@/components/project/MeasurementsCard";
import { ROOM_LABEL, STATUS_LABEL, budgetLabel, type MeasurementRow, type PhotoRow, type ProjectRow } from "@/lib/projects/types";
import type { RoomAnalysis } from "@/lib/ai/schemas";
import { DELIVERY, isFinanceRole, money, nOrNull, normalizeProfitability, pct } from "@/lib/finance/types";

export const metadata = { title: "Project" };

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getSessionProfile();
  const finance = isFinanceRole(profile?.role);

  const { data: project } = await supabase.from("projects").select("*").eq("id", id).single<ProjectRow>();
  if (!project) notFound();

  const [{ data: photoRows }, { data: analysisRows }, { data: redesignRows }, { data: measurementRows }, { data: versionRows }, { data: estimateRows }] = await Promise.all([
    supabase.from("photos").select("*").eq("project_id", id).order("created_at"),
    supabase.from("room_analyses").select("photo_id, status, result, error, created_at").eq("project_id", id).order("created_at", { ascending: false }),
    supabase.from("redesigns").select("*").eq("project_id", id).order("created_at", { ascending: false }),
    supabase.from("measurements").select("id, label, value_m, source, confidence").eq("project_id", id).order("created_at", { ascending: false }),
    supabase.from("design_versions").select("id, name, created_at").eq("project_id", id).order("created_at", { ascending: false }),
    supabase.from("estimates").select("total_cents, status, created_at").eq("project_id", id).order("created_at", { ascending: false }).limit(1),
  ]);
  const { data: profitRow } = finance ? await supabase.from("project_profitability").select("*").eq("project_id", id).maybeSingle() : { data: null };
  const profit = profitRow ? normalizeProfitability(profitRow) : null;
  const latestVersion = versionRows?.[0] ?? null;
  const latestEstimate = estimateRows?.[0] ?? null;

  // Sign all media in one round trip
  const paths = [
    ...((photoRows ?? []) as PhotoRow[]).map((p) => p.storage_path),
    ...(redesignRows ?? []).filter((r) => r.output_path).map((r) => r.output_path as string),
  ];
  const signed = new Map<string, string>();
  if (paths.length) {
    const { data } = await supabase.storage.from("project-media").createSignedUrls(paths, 3600);
    data?.forEach((s, i) => s.signedUrl && signed.set(paths[i], s.signedUrl));
  }

  const photos: WSPhoto[] = ((photoRows ?? []) as PhotoRow[])
    .filter((p) => (p.kind === "existing" || p.kind === "inspiration") && signed.has(p.storage_path))
    .map((p) => ({ id: p.id, kind: p.kind as "existing" | "inspiration", url: signed.get(p.storage_path)! }));

  // Latest analysis per photo
  const seen = new Set<string>();
  const analyses: WSAnalysis[] = [];
  for (const a of analysisRows ?? []) {
    if (a.status !== "succeeded" || seen.has(a.photo_id)) continue;
    seen.add(a.photo_id);
    analyses.push({ photoId: a.photo_id, status: a.status, result: a.result as RoomAnalysis, error: a.error });
  }

  const redesigns: WSRedesign[] = (redesignRows ?? []).map((r) => ({
    id: r.id,
    photoId: r.source_photo_id,
    prompt: r.prompt,
    masked: r.masked,
    status: r.status,
    url: r.output_path ? signed.get(r.output_path) ?? null : null,
    error: r.error,
    createdAt: r.created_at,
  }));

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
            />
          </div>
        </div>
        <aside className="space-y-4 lg:col-span-3">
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
          <div className="rounded-[20px] border border-line p-6">
            <p className="eyebrow mb-3">Budget</p>
            <p className="text-[18px] tracking-tight">{budgetLabel(project.budget_min, project.budget_max)}</p>
          </div>
          <MeasurementsCard projectId={project.id} rows={(measurementRows ?? []) as MeasurementRow[]} />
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
                {project.room_type === "bathroom"
                  ? "Lay out the room in 3D at its real dimensions. Quantities and a preliminary estimate update as you design."
                  : "The 3D studio supports bathrooms today. Other rooms are next."}
              </p>
            )}
            {latestEstimate && (
              <div className="mt-5 border-t border-line pt-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">Preliminary estimate</p>
                <p className="mt-1 text-[22px] tracking-tight tabular-nums">{(latestEstimate.total_cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })}</p>
                <p className="mt-1 text-[12px] text-white/40">Planning allowances. A contractor confirms the final price.</p>
              </div>
            )}
            {project.room_type === "bathroom" && (
              <Link href={`/app/projects/${project.id}/studio`} className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full bg-white text-[13.5px] font-medium text-black">
                {latestVersion ? "Open 3D studio" : "Start 3D design"} →
              </Link>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
