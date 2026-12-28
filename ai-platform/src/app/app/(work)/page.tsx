import { z } from "zod";
import { NewChat } from "@/components/app/Chat";
import { blockedReason } from "@/lib/platform/blocked";
import { modelOptions } from "@/lib/platform/models";
import { db, must, requireAccount } from "@/lib/platform/db";

export const metadata = { title: "New chat" };

export default async function NewChatPage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const { account } = await requireAccount();
  const id = z.uuid().safeParse((await searchParams).project).data;
  const project = id ? await must(db().from("projects").select("id, name").eq("account_id", account.id).eq("id", id).maybeSingle()) : null;
  return <NewChat models={modelOptions(account.plan)} projectId={project?.id ?? null} project={project?.name} use={account.use_case ?? "business"} blocked={await blockedReason(account)} />;
}
