import { z } from "zod";
import { NewChat } from "@/components/app/Chat";
import { getTrade } from "@/config/trades";
import { Upgrade } from "@/components/app/Upgrade";
import { blockedReason } from "@/lib/platform/blocked";
import { modelOptions } from "@/lib/platform/models";
import { db, must, requireAccount } from "@/lib/platform/db";

export const metadata = { title: "New chat" };

export default async function NewChatPage({ searchParams }: { searchParams: Promise<{ project?: string; ask?: string }> }) {
  const { account, role } = await requireAccount();
  const q = await searchParams;
  const id = z.uuid().safeParse(q.project).data;
  const project = id ? await must(db().from("projects").select("id, name").eq("account_id", account.id).eq("id", id).maybeSingle()) : null;
  return <NewChat key={q.ask} ask={typeof q.ask === "string" ? q.ask.slice(0, 2000) : ""} models={modelOptions(account.plan)} projectId={project?.id ?? null} project={project?.name} ideas={getTrade(account.trade)?.asks} use={account.use_case ?? "business"} blocked={await blockedReason(account)} upgrade={<Upgrade account={account} role={role} />} />;
}
