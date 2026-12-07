import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { WSAnalysis, WSPhoto, WSRedesign } from "@/components/project/Workspace";
import type { RoomAnalysis } from "@/lib/ai/schemas";
import type { MeasurementRow, PhotoRow } from "@/lib/projects/types";

type DB = Awaited<ReturnType<typeof createClient>>;

/** Photos (signed), latest analysis per photo, redesigns and measurements for a project. */
export async function loadWorkspace(supabase: DB, projectId: string) {
  const [{ data: photoRows }, { data: analysisRows }, { data: redesignRows }, { data: measurementRows }] = await Promise.all([
    supabase.from("photos").select("*").eq("project_id", projectId).order("created_at"),
    supabase.from("room_analyses").select("photo_id, status, result, error, created_at").eq("project_id", projectId).order("created_at", { ascending: false }),
    supabase.from("redesigns").select("*").eq("project_id", projectId).order("created_at", { ascending: false }),
    supabase.from("measurements").select("id, label, value_m, source, confidence").eq("project_id", projectId).order("created_at", { ascending: false }),
  ]);

  const paths = [...((photoRows ?? []) as PhotoRow[]).map((p) => p.storage_path), ...(redesignRows ?? []).filter((r) => r.output_path).map((r) => r.output_path as string)];
  const signed = new Map<string, string>();
  if (paths.length) {
    const { data } = await supabase.storage.from("project-media").createSignedUrls(paths, 3600);
    data?.forEach((s, i) => s.signedUrl && signed.set(paths[i], s.signedUrl));
  }

  const photos: WSPhoto[] = ((photoRows ?? []) as PhotoRow[])
    .filter((p) => (p.kind === "existing" || p.kind === "inspiration") && signed.has(p.storage_path))
    .map((p) => ({ id: p.id, kind: p.kind as "existing" | "inspiration", url: signed.get(p.storage_path)! }));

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

  return { photos, analyses, redesigns, measurements: (measurementRows ?? []) as MeasurementRow[] };
}
