import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Confirm } from "@/components/app/Forms";
import { ASSIST_KEEP_DAYS, timings } from "@/config/assistant";
import type { AssistChat } from "@/lib/platform/assistant";
import { removeTalk } from "@/lib/platform/assistant-actions";
import { db, must, requireAccount } from "@/lib/platform/db";
import { moment } from "@/lib/platform/format";

export const metadata = { title: "Conversation" };

export default async function Talk({ params }: { params: Promise<{ id: string }> }) {
  const { account } = await requireAccount();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const t = (await must(db().from("assist_chats").select("*, contacts(name, email, phone)").eq("account_id", account.id).eq("id", id).eq("removed", false).maybeSingle())) as (AssistChat & { contacts: { name: string; email: string; phone: string } | null }) | null;
  if (!t) notFound();
  const c = t.contacts;
  return (
    <div className="app-page">
      <h1>{c?.name ?? "A visitor"}</h1>
      <p className="lead">{[t.outcome === "booked" ? "Booked" : t.outcome === "lead" ? "Lead" : "Only talked", t.urgent && "urgent", t.needs_person && "wants a person", timings[t.timing].toLowerCase(), moment(t.created_at)].filter(Boolean).join(", ")}</p>
      {t.wants && <p>{t.wants}</p>}
      {c && t.contact_id && (
        <div className="btns">
          <Link href={`/app/customers/${t.contact_id}`} className="btn btn-solid btn-sm">Open customer</Link>
          <Link href={`/app?ask=${encodeURIComponent(`Write a reply to ${c.name}, a lead from my website. They want: ${t.wants}`)}`} className="btn btn-line btn-sm">Write a reply</Link>
        </div>
      )}
      <h2>What was said</h2>
      <ol className="turns">
        {t.messages.map((m, i) => (
          <li key={i} className={`turn turn-${m.role}`}>
            <span className="sr">{m.role === "user" ? "Visitor" : "Assistant"}</span>
            <p className={m.role === "user" ? "said" : "task-notes"}>{m.text}</p>
          </li>
        ))}
      </ol>
      <p className="empty">Conversations are deleted {ASSIST_KEEP_DAYS} days after the last message.</p>
      <div className="doc-foot">
        <Confirm action={removeTalk} fields={{ id }} sure="Delete this conversation? The customer and task stay.">
          Delete
        </Confirm>
      </div>
    </div>
  );
}
