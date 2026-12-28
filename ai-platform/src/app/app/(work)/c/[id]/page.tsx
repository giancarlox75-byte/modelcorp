import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { Chat } from "@/components/app/Chat";
import { Confirm } from "@/components/app/Forms";
import { deleteChat } from "@/lib/platform/actions";
import { blockedReason } from "@/lib/platform/blocked";
import { db, must, requireAccount } from "@/lib/platform/db";
import { modelOptions } from "@/lib/platform/models";
import { loadMessages } from "@/lib/platform/run";
import { toolLabels } from "@/lib/platform/tools";

type Props = { params: Promise<{ id: string }> };

const load = cache(async (id: string) => {
  const { account } = await requireAccount();
  if (!z.uuid().safeParse(id).success) return null;
  const chat = await must(db().from("chats").select("id, title, busy_until, projects(id, name)").eq("account_id", account.id).eq("id", id).maybeSingle());
  return chat ? { account, chat } : null;
});

export async function generateMetadata({ params }: Props) {
  return { title: (await load((await params).id))?.chat.title ?? "Chat" };
}

export default async function ChatPage({ params }: Props) {
  const found = await load((await params).id);
  if (!found) notFound();
  const { account, chat } = found;
  const project = chat.projects as unknown as { id: string; name: string } | null;
  return (
    <>
      <div className="chat-bar">
        {project ? <Link href={`/app/projects/${project.id}`}>{project.name}</Link> : <span>No project</span>}
        <Confirm action={deleteChat} fields={{ id: chat.id }} sure="Delete this chat for good?">
          Delete chat
        </Confirm>
      </div>
      <Chat models={modelOptions(account.plan)} id={chat.id} initial={await loadMessages(account.id, chat.id)} busy={Boolean(chat.busy_until && new Date(chat.busy_until) > new Date())} labels={toolLabels} blocked={await blockedReason(account)} />
    </>
  );
}
