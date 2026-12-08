import Link from "next/link";
import { getSessionProfile } from "@/lib/supabase/server";
import { PageHeader, relTime } from "@/components/app/ui";
import { MarkAllRead } from "@/components/app/MarkAllRead";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const { supabase } = await getSessionProfile();
  const { data } = await supabase.from("notifications").select("id, kind, title, body, href, read_at, created_at").order("created_at", { ascending: false }).limit(100);
  const items = (data ?? []) as { id: string; kind: string; title: string; body: string | null; href: string | null; read_at: string | null; created_at: string }[];
  const unread = items.filter((i) => !i.read_at).length;
  return (
    <div className="mx-auto max-w-[820px]">
      <PageHeader eyebrow="Notifications" title="What's new." action={unread > 0 ? <MarkAllRead /> : undefined} />
      {items.length === 0 ? (
        <p className="mt-12 rounded-2xl border border-dashed border-white/15 p-10 text-center text-[14px] text-white/45">Nothing yet. Task updates, reports, change orders, invoices and approvals show up here.</p>
      ) : (
        <ul className="mt-10 divide-y divide-white/[0.07] rounded-2xl border border-white/10">
          {items.map((n) => {
            const body = (
              <div className="flex gap-3 px-5 py-4">
                <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-white"}`} />
                <div className="min-w-0 flex-1">
                  <p className={`text-[14.5px] ${n.read_at ? "text-white/60" : "text-white"}`}>{n.title}</p>
                  {n.body && <p className="mt-0.5 line-clamp-2 text-[13px] text-white/45">{n.body}</p>}
                </div>
                <span className="shrink-0 font-mono text-[11px] text-white/35">{relTime(n.created_at)}</span>
              </div>
            );
            return <li key={n.id}>{n.href ? <Link href={n.href} className="block hover:bg-white/[0.03]">{body}</Link> : body}</li>;
          })}
        </ul>
      )}
    </div>
  );
}
