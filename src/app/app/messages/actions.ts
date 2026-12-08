"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";

export type SendState = { ok?: boolean; error?: string; at?: number } | undefined;

const Thread = z.object({
  projectId: z.string().uuid(),
  channel: z.enum(["customer", "contractor", "internal"]),
  contractorId: z.string().uuid().nullable(),
});

export async function sendMessage(thread: { projectId: string; channel: string; contractorId: string | null }, _: SendState, form: FormData): Promise<SendState> {
  const t = Thread.safeParse(thread);
  if (!t.success || (t.data.channel === "contractor") !== !!t.data.contractorId) return { error: "Unknown conversation." };
  let body = String(form.get("body") ?? "").trim();
  if (!body && String(form.get("attachments") ?? "").trim()) body = "(attachment)";
  if (!body) return { error: "Write a message first." };
  if (body.length > 8000) return { error: "That message is too long (8,000 characters max)." };
  const { supabase, user } = await getSessionProfile();
  if (!user) return { error: "Your session ended. Sign in again." };
  const prefix = t.data.channel === "internal" ? `${t.data.projectId}/docs/internal-msg/` : `${t.data.projectId}/msg/${user.id}/`;
  const attachments = String(form.get("attachments") ?? "")
    .split("\n")
    .map((x) => x.trim())
    .filter((x) => x.startsWith(prefix) && !x.includes(".."))
    .slice(0, 10);
  const { error } = await supabase.from("messages").insert({ project_id: t.data.projectId, channel: t.data.channel, contractor_id: t.data.contractorId, body, sender_id: user.id, attachment_paths: attachments });
  if (error) return { error: error.code === "42501" ? "You don't have access to this conversation." : "Couldn't send. Please try again." };
  await supabase.rpc("mark_thread_read", { pid: t.data.projectId, ch: t.data.channel, cid: t.data.contractorId });
  revalidatePath("/app", "layout");
  return { ok: true, at: Date.now() };
}
