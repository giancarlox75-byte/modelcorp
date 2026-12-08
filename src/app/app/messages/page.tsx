import Link from "next/link";
import { getSessionProfile } from "@/lib/supabase/server";
import { relTime } from "@/components/app/ui";
import { ThreadView, type ThreadMessage } from "@/components/messages/ThreadView";
import { threadHref } from "@/lib/messages";
import { sendMessage } from "./actions";
import { signPaths } from "@/lib/jobsite/load";

export const metadata = { title: "Messages" };

interface ThreadRow {
  project_id: string;
  project_name: string;
  channel: "customer" | "contractor" | "internal";
  contractor_id: string | null;
  contractor_name: string | null;
  last_body: string;
  last_at: string;
  last_sender_name: string | null;
  unread: number;
}

const STAFF = ["owner", "admin", "consultant"];
const UUID = /^[0-9a-f-]{36}$/i;

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ p?: string; c?: string; ch?: string }> }) {
  const sp = await searchParams;
  const { supabase, user, profile } = await getSessionProfile();
  const role = profile?.role ?? "customer";
  const staff = STAFF.includes(role);
  const contractor = role === "contractor";

  const { data: threadData, error } = await supabase.rpc("my_threads");
  const threads = (threadData ?? []) as ThreadRow[];

  // Selected thread. Contractors only ever have their own contractor thread.
  let sel: { projectId: string; channel: "customer" | "contractor" | "internal"; contractorId: string | null } | null = null;
  if (sp.p && UUID.test(sp.p)) {
    if (contractor) {
      const { data: mine } = await supabase.rpc("my_contractor_id");
      if (mine) sel = { projectId: sp.p, channel: "contractor", contractorId: mine as string };
    } else if (sp.ch === "internal") {
      if (staff) sel = { projectId: sp.p, channel: "internal", contractorId: null };
    } else if (sp.c && UUID.test(sp.c)) {
      if (staff) sel = { projectId: sp.p, channel: "contractor", contractorId: sp.c };
    } else {
      sel = { projectId: sp.p, channel: "customer", contractorId: null };
    }
  }

  let messages: ThreadMessage[] = [];
  let attachmentUrls: Record<string, string> = {};
  let readBy: { user_id: string; name: string | null; last_read_at: string }[] = [];
  let title = "";
  let sub = "";
  let note: string | null = null;
  if (sel) {
    const { data } = await supabase.rpc("thread_messages", { pid: sel.projectId, ch: sel.channel, cid: sel.contractorId });
    messages = (data ?? []) as ThreadMessage[];
    const [signed, { data: rb }] = await Promise.all([signPaths(supabase, messages.flatMap((m) => m.attachment_paths ?? [])), supabase.rpc("thread_read_by", { pid: sel.projectId, ch: sel.channel, cid: sel.contractorId })]);
    attachmentUrls = signed;
    readBy = (rb ?? []) as { user_id: string; name: string | null; last_read_at: string }[];
    await supabase.rpc("mark_thread_read", { pid: sel.projectId, ch: sel.channel, cid: sel.contractorId });
    const known = threads.find((t) => t.project_id === sel!.projectId && t.channel === sel!.channel && (t.contractor_id ?? null) === sel!.contractorId);
    let projectName = known?.project_name ?? null;
    let contractorName = known?.contractor_name ?? null;
    if (!projectName && contractor) {
      const { data: reqs } = await supabase.rpc("my_bid_requests");
      projectName = ((reqs ?? []) as { project_id: string; project_name: string }[]).find((r) => r.project_id === sel!.projectId)?.project_name ?? null;
    }
    if (!projectName && !contractor) {
      const { data: p } = await supabase.from("projects").select("name, owner_id").eq("id", sel.projectId).maybeSingle();
      projectName = p?.name ?? null;
      if (staff && p && sel.channel === "customer") {
        const { data: owner } = await supabase.from("profiles").select("role").eq("id", p.owner_id).maybeSingle();
        if (owner?.role !== "customer") note = "The homeowner doesn't have an account on this project yet, so they won't see these messages until they're added.";
      }
    }
    if (staff && sel.channel === "contractor" && !contractorName) {
      const { data: c } = await supabase.from("contractors").select("business_name, profile_id").eq("id", sel.contractorId!).maybeSingle();
      contractorName = c?.business_name ?? null;
      if (c && !c.profile_id) note = `${c.business_name} doesn't have a login yet, so they can't read or reply here.`;
    }
    title = projectName ?? "Project";
    sub = sel.channel === "internal" ? "Internal · Model Corp. staff only. Homeowners and contractors never see this thread." : sel.channel === "customer" ? (staff ? "With the homeowner" : "With the Model Corp. team") : staff ? `With ${contractorName ?? "contractor"} · private to your team and them` : "With the Model Corp. team";
    if (!projectName && messages.length === 0 && !staff && !contractor) sel = null;
  }

  const send = sel ? sendMessage.bind(null, sel) : null;
  const intro = staff
    ? "Conversations with homeowners and contractors, by project. Start one from a project page."
    : contractor
      ? "Your conversations with the Model Corp. team about the projects you're on."
      : "Ask questions and get updates from the Model Corp. team.";

  return (
    <div className="mx-auto max-w-[1320px]">
      <div className={sel ? "hidden md:block" : ""}>
        <p className="eyebrow">Inbox</p>
        <h1 className="display mt-4 text-[clamp(2.3rem,4.6vw,3.9rem)]">Messages</h1>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/50">{intro}</p>
      </div>
      {error && <p className="mt-6 rounded-xl border border-red-400/40 px-4 py-3 text-[13px] text-red-200">Couldn&apos;t load messages: {error.message}. If this is a new install, run migration 0009.</p>}

      <div className="mt-8 grid overflow-hidden rounded-[22px] border border-line md:h-[calc(100dvh-300px)] md:min-h-[520px] md:grid-cols-[340px_minmax(0,1fr)]">
        <ul className={`divide-y divide-line overflow-y-auto border-line md:border-r ${sel ? "hidden md:block" : ""}`}>
          {threads.length === 0 && (
            <li className="p-6 text-[14px] leading-relaxed text-white/45">
              No conversations yet.
              {!staff && !contractor && " Open a project and choose Message the team."}
            </li>
          )}
          {threads.map((t) => {
            const active = sel && sel.projectId === t.project_id && sel.channel === t.channel && sel.contractorId === (t.contractor_id ?? null);
            return (
              <li key={`${t.project_id}-${t.channel}-${t.contractor_id ?? ""}`}>
                <Link href={threadHref(t.project_id, contractor ? null : t.contractor_id, t.channel === "internal")} className={`block px-5 py-4 transition-colors ${active ? "bg-white/[0.07]" : "hover:bg-white/[0.03]"}`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className={`truncate text-[14.5px] ${t.unread > 0 ? "font-medium text-white" : "text-white/85"}`}>{t.project_name}</p>
                    <span className="shrink-0 font-mono text-[10.5px] text-white/35">{relTime(t.last_at)}</span>
                  </div>
                  <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-white/35">{t.channel === "internal" ? "Internal · staff only" : t.channel === "customer" ? (staff ? "Homeowner" : "Model Corp. team") : staff ? t.contractor_name : "Model Corp. team"}</p>
                  <div className="mt-1.5 flex items-center gap-3">
                    <p className={`line-clamp-1 flex-1 text-[13px] ${t.unread > 0 ? "text-white/80" : "text-white/45"}`}>
                      {t.last_sender_name ? `${t.last_sender_name.split(" ")[0]}: ` : ""}
                      {t.last_body}
                    </p>
                    {t.unread > 0 && <span className="rounded-full bg-white px-1.5 py-px font-mono text-[10px] font-medium text-black">{t.unread}</span>}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>

        <section className={`flex min-h-[70dvh] flex-col md:min-h-0 ${sel ? "" : "hidden md:flex"}`}>
          {sel && send && user ? (
            <>
              <header className="flex items-center gap-4 border-b border-line px-5 py-4 md:px-7">
                <Link href="/app/messages" className="text-[13px] text-white/50 md:hidden">
                  ←
                </Link>
                <div className="min-w-0">
                  <p className="truncate text-[16px]">{title}</p>
                  <p className="text-[12.5px] text-white/45">{sub}</p>
                </div>
                {!contractor && (
                  <Link href={`/app/projects/${sel.projectId}`} className="ml-auto shrink-0 text-[12.5px] text-white/50 hover:text-white">
                    Project →
                  </Link>
                )}
              </header>
              {staff && sel.channel !== "contractor" && (
                <div className="flex gap-1 border-b border-line px-5 py-2 md:px-7">
                  <Link href={threadHref(sel.projectId)} className={`rounded-full px-3 py-1 text-[12.5px] ${sel.channel === "customer" ? "bg-white text-black" : "text-white/55 hover:text-white"}`}>
                    Homeowner
                  </Link>
                  <Link href={threadHref(sel.projectId, null, true)} className={`rounded-full px-3 py-1 text-[12.5px] ${sel.channel === "internal" ? "bg-white text-black" : "text-white/55 hover:text-white"}`}>
                    Internal
                  </Link>
                </div>
              )}
              {note && <p className="border-b border-line bg-white/[0.03] px-5 py-3 text-[12.5px] text-white/60 md:px-7">{note}</p>}
              <ThreadView me={user.id} projectId={sel.projectId} messages={messages} send={send} urls={attachmentUrls} readBy={readBy} uploadFolder={sel.channel === "internal" ? "docs/internal-msg" : `msg/${user.id}`} internal={sel.channel === "internal"} placeholder={sel.channel === "internal" ? "Note to the team (staff only)…" : sel.channel === "customer" && !staff ? "Message the Model Corp. team…" : "Write a message…"} />
            </>
          ) : (
            <div className="grid flex-1 place-items-center p-10 text-center text-[14px] text-white/40">Choose a conversation.</div>
          )}
        </section>
      </div>
    </div>
  );
}
