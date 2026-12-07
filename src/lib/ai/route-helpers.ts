import "server-only";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AIRequestError, NotConfiguredError } from "./errors";

export function errorResponse(err: unknown) {
  if (err instanceof NotConfiguredError) {
    return NextResponse.json({ error: err.message, code: "not_configured", service: err.service, envVars: err.envVars }, { status: 503 });
  }
  if (err instanceof AIRequestError) {
    return NextResponse.json({ error: err.message, code: "ai_error" }, { status: err.status });
  }
  console.error(err);
  return NextResponse.json({ error: "Something went wrong.", code: "internal" }, { status: 500 });
}

const SUPPORTED = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export type SupportedMime = (typeof SUPPORTED)[number];

/** Downloads a project photo the current user can access (RLS enforced). */
export async function loadPhoto(supabase: SupabaseClient, projectId: string, photoId: string) {
  const { data: photo, error } = await supabase
    .from("photos")
    .select("id, storage_path, project_id")
    .eq("id", photoId)
    .eq("project_id", projectId)
    .single();
  if (error || !photo) return null;
  const { data: blob, error: dlErr } = await supabase.storage.from("project-media").download(photo.storage_path);
  if (dlErr || !blob) return null;
  const buffer = Buffer.from(await blob.arrayBuffer());
  const mime = (SUPPORTED as readonly string[]).includes(blob.type) ? (blob.type as SupportedMime) : sniffMime(buffer);
  return { photo, buffer, mime };
}

function sniffMime(b: Buffer): SupportedMime {
  if (b[0] === 0x89 && b[1] === 0x50) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57) return "image/webp";
  if (b[0] === 0x47 && b[1] === 0x49) return "image/gif";
  return "image/jpeg";
}
