import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { Chat } from "@/components/app/Chat";
import { Confirm } from "@/components/app/Forms";
import { Upgrade } from "@/components/app/Upgrade";
import { getPlan } from "@/config/plans";
import { deleteChat } from "@/lib/platform/actions";
import { blockedReason } from "@/lib/platform/blocked";
import { db, must, requireAccount } from "@/lib/platform/db";
import { modelOptions } from "@/lib/platform/models";
import { loadMessages } from "@/lib/platform/run";
import { appLabels } from "@/lib/platform/apps";
import { toolLabels } from "@/lib/platform/tools";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> };

const load = cache(async (id: string) => {
  const { account, role } = await requireAccount();
  if (!z.uuid().safeParse(id).success) return null;
  const chat = await must(db().from("chats").select("id, title, busy_until, projects(id, name)").eq("account_id", account.id).eq("id", id).maybeSingle());
  return chat ? { account, role, chat } : null;
});

export async function generateMetadata({ params }: Props) {
  return { title: (await load((await params).id))?.chat.title ?? "Chat" };
}

export default async function ChatPage({ params, searchParams }: Props) {
  const found = await load((await params).id);
  if (!found) notFound();
  const { account, role, chat } = found;
  const project = chat.projects as unknown as { id: string; name: string } | null;
  const welcome = (await searchParams).new && (
        <p className="notice" role="status">
          <b>Your account is ready.</b> This is the chat you started. You have {getPlan(account.plan)!.limits.credits.toLocaleString("en-US")} credits this month, and ModelCorp can now search the web, save your work and use your apps. <Link href="/app/settings" className="textlink">Tell it about your business</Link>
        </p>
      );
  return (
    <>
      <div className="chat-bar">
        <span>
          <b>{chat.title}</b>
          {project && <Link href={`/app/projects/${project.id}`}>{project.name}</Link>}
        </span>
        <Confirm action={deleteChat} fields={{ id: chat.id }} sure="Delete this chat for good?">
          Delete chat
        </Confirm>
      </div>
      <Chat models={modelOptions(account.plan)} id={chat.id} initial={await loadMessages(account.id, chat.id)} busy={Boolean(chat.busy_until && new Date(chat.busy_until) > new Date())} labels={{ ...toolLabels, ...appLabels }} blocked={await blockedReason(account)} upgrade={<>{welcome}<Upgrade account={account} role={role} /></>} />
    </>
  );
}
