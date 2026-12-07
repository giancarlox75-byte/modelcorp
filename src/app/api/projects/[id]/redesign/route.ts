import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { createClient } from "@/lib/supabase/server";
import { integrations } from "@/lib/config";
import { getImageEditor, preservationPrompt } from "@/lib/ai/image";
import { errorResponse, loadPhoto } from "@/lib/ai/route-helpers";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_PROMPT = 1500;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = await params;
  if (!integrations.supabase()) return NextResponse.json({ error: "Supabase is not configured.", code: "not_configured" }, { status: 503 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Expected multipart form data" }, { status: 400 });
  const photoId = String(form.get("photoId") ?? "");
  const prompt = String(form.get("prompt") ?? "").trim();
  const parentRedesignId = form.get("parentRedesignId") ? String(form.get("parentRedesignId")) : null;
  const mask = form.get("mask");
  if (!photoId || !prompt) return NextResponse.json({ error: "photoId and prompt are required" }, { status: 400 });
  if (prompt.length > MAX_PROMPT) return NextResponse.json({ error: `Keep the instruction under ${MAX_PROMPT} characters.` }, { status: 400 });

  // Fail fast with a clear message if no provider is configured.
  let editor;
  try {
    editor = getImageEditor();
  } catch (err) {
    return errorResponse(err);
  }

  const loaded = await loadPhoto(supabase, projectId, photoId);
  if (!loaded) return NextResponse.json({ error: "Photo not found" }, { status: 404 });

  // Iterative edit: start from a previous redesign's output instead of the original.
  let sourceBuffer = loaded.buffer;
  let sourceMime: string = loaded.mime;
  if (parentRedesignId) {
    const { data: parent } = await supabase.from("redesigns").select("output_path").eq("id", parentRedesignId).eq("project_id", projectId).single();
    if (!parent?.output_path) return NextResponse.json({ error: "Previous design not found" }, { status: 404 });
    const { data: blob } = await supabase.storage.from("project-media").download(parent.output_path);
    if (!blob) return NextResponse.json({ error: "Previous design image missing" }, { status: 404 });
    sourceBuffer = Buffer.from(await blob.arrayBuffer());
    sourceMime = "image/png";
  }

  const maskBuffer = mask instanceof Blob && mask.size > 0 ? Buffer.from(await mask.arrayBuffer()) : undefined;

  const { data: job, error: jobErr } = await supabase
    .from("redesigns")
    .insert({
      project_id: projectId,
      source_photo_id: photoId,
      parent_redesign_id: parentRedesignId,
      prompt,
      masked: Boolean(maskBuffer),
      status: "running",
      provider: editor.name,
      model: editor.model,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (jobErr || !job) return NextResponse.json({ error: jobErr?.message ?? "Could not start redesign" }, { status: 500 });

  try {
    const result = await editor.edit({
      image: sourceBuffer,
      imageMime: sourceMime,
      mask: maskBuffer,
      prompt: preservationPrompt(prompt, Boolean(maskBuffer)),
    });
    const path = `${projectId}/redesigns/${randomUUID()}.png`;
    const { error: upErr } = await supabase.storage.from("project-media").upload(path, result.image, { contentType: result.mime });
    if (upErr) throw new Error(`Saving the image failed: ${upErr.message}`);

    await supabase.from("redesigns").update({ status: "succeeded", output_path: path }).eq("id", job.id);
    await supabase.from("ai_usage").insert({ user_id: user.id, project_id: projectId, provider: result.provider, model: result.model, operation: "redesign", images: 1 });
    const { data: signed } = await supabase.storage.from("project-media").createSignedUrl(path, 3600);
    return NextResponse.json({ id: job.id, url: signed?.signedUrl, prompt });
  } catch (err) {
    await supabase
      .from("redesigns")
      .update({ status: "failed", error: err instanceof Error ? err.message : String(err) })
      .eq("id", job.id);
    return errorResponse(err);
  }
}
