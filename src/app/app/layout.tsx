import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { signOut } from "@/app/(auth)/actions";
import { Sidebar } from "@/components/app/Sidebar";
import { ROLE_LABEL } from "@/lib/projects/types";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");
  // Unread messages across the user's threads (0 if messages aren't set up yet).
  const { data: threads } = await supabase.rpc("my_threads");
  const unread = ((threads ?? []) as { unread: number }[]).reduce((a, t) => a + Number(t.unread || 0), 0);
  const role = profile?.role ?? "customer";
  const { count: alerts } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <Sidebar
        name={profile?.full_name || user.email || "Account"}
        role={role}
        roleLabel={ROLE_LABEL[role] ?? role}
        unread={unread}
        alerts={alerts ?? 0}
        footer={
          <form action={signOut}>
            <button className="font-mono text-[11px] uppercase tracking-[0.12em] text-white/40 transition-colors hover:text-white">Sign out</button>
          </form>
        }
      />
      <main className="min-w-0 px-5 py-10 md:px-10 md:py-14 xl:px-14">{children}</main>
    </div>
  );
}
