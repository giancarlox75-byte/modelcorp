import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { integrations } from "@/lib/config";
import { analyzeRoomPhoto } from "@/lib/ai/claude";
import { errorResponse, loadPhoto } from "@/lib/ai/route-helpers";
import { ANTHROPIC_MODEL } from "@/lib/config";
import { budgetLabel, MEASUREMENT_LABEL, ROOM_LABEL, feetInches } from "@/lib/projects/types";

export const runtime = "nodejs";
export const maxDuration = 300;

const Body = z.object({ photoId: z.string().uuid() });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = await params;
  if (!integrations.supabase()) return NextResponse.json({ error: "Supabase is not configured.", code: "not_configured" }, { status: 503 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "photoId is required" }, { status: 400 });

  const { data: project } = await supabase.from("projects").select("*").eq("id", projectId).single();
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const loaded = await loadPhoto(supabase, projectId, parsed.data.photoId);
  if (!loaded) return NextResponse.json({ error: "Photo not found" }, { status: 404 });

  const { data: measurements } = await supabase.from("measurements").select("label, value_m, source").eq("project_id", projectId);
  const known = (measurements ?? [])
    .filter((m) => m.source !== "ai_estimate")
    .map((m) => `${MEASUREMENT_LABEL[m.label] ?? m.label} ${feetInches(Number(m.value_m))} (${m.source})`)
    .join(", ");

  const { data: job, error: jobErr } = await supabase
    .from("room_analyses")
    .insert({ project_id: projectId, photo_id: loaded.photo.id, status: "running", provider: "anthropic", model: ANTHROPIC_MODEL })
    .select("id")
    .single();
  if (jobErr || !job) return NextResponse.json({ error: jobErr?.message ?? "Could not start analysis" }, { status: 500 });

  try {
    const { analysis, model, usage } = await analyzeRoomPhoto(
      { base64: loaded.buffer.toString("base64"), mediaType: loaded.mime },
      {
        roomType: ROOM_LABEL[project.room_type],
        budget: project.budget_min || project.budget_max ? budgetLabel(project.budget_min, project.budget_max) : null,
        description: project.description,
        knownDimensions: known || null,
      }
    );

    await supabase.from("room_analyses").update({ status: "succeeded", result: analysis, model }).eq("id", job.id);

    // Record AI dimension estimates only for measurements the user hasn't provided.
    const have = new Set((measurements ?? []).map((m) => m.label));
    const d = analysis.dimensions;
    const est = [
      { label: "room_width", v: d.width_m },
      { label: "room_depth", v: d.depth_m },
      { label: "ceiling_height", v: d.ceiling_height_m },
    ].filter((e) => e.v && !have.has(e.label));
    if (est.length && d.confidence > 0) {
      await supabase.from("measurements").insert(
        est.map((e) => ({
          project_id: projectId,
          label: e.label,
          value_m: e.v,
          source: "ai_estimate",
          confidence: Math.min(1, Math.max(0, d.confidence)),
          note: d.basis,
          recorded_by: user.id,
        }))
      );
    }

    await supabase.from("ai_usage").insert({
      user_id: user.id,
      project_id: projectId,
      provider: "anthropic",
      model,
      operation: "room_analysis",
      input_tokens: usage.input,
      output_tokens: usage.output,
      images: 1,
    });
    if (project.status === "draft") await supabase.from("projects").update({ status: "designing" }).eq("id", projectId);

    return NextResponse.json({ id: job.id, analysis });
  } catch (err) {
    await supabase
      .from("room_analyses")
      .update({ status: "failed", error: err instanceof Error ? err.message : String(err) })
      .eq("id", job.id);
    return errorResponse(err);
  }
}
