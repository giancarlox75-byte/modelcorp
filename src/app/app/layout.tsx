import Link from "next/link";
import { redirect } from "next/navigation";
import { Wordmark } from "@/components/ui/Wordmark";
import { getSessionProfile } from "@/lib/supabase/server";
import { signOut } from "@/app/(auth)/actions";

export const dynamic = "force-dynamic";

const ROLE_LABEL: Record<string, string> = {
  customer: "Homeowner",
  contractor: "Contractor",
  consultant: "Design consultant",
  admin: "Administrator",
  owner: "Owner",
};

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await getSessionProfile();
  if (!user) redirect("/login");

  const nav = [
    { href: "/app", l: "Projects" },
    { href: "/app/projects/new", l: "New project" },
  ];

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[248px_1fr]">
      <aside className="flex items-center justify-between border-b border-line px-5 py-4 md:sticky md:top-0 md:h-dvh md:flex-col md:items-stretch md:justify-start md:border-b-0 md:border-r md:px-6 md:py-8">
        <Wordmark href="/app" className="text-[22px]" />
        <nav className="hidden flex-col gap-1 pt-14 text-[14px] md:flex">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-lg px-3 py-2.5 text-white/65 transition-colors hover:bg-white/5 hover:text-white">
              {n.l}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-4 md:mt-auto md:block md:space-y-4">
          <Link href="/app/projects/new" className="rounded-full bg-white px-4 py-2 text-[13px] font-medium text-black md:hidden">
            New
          </Link>
          <div className="hidden md:block">
            <p className="truncate text-[14px]">{profile?.full_name || user.email}</p>
            <p className="eyebrow mt-1">{ROLE_LABEL[profile?.role ?? "customer"]}</p>
          </div>
          <form action={signOut}>
            <button className="text-[13px] text-white/50 transition-colors hover:text-white">Sign out</button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 px-5 py-10 md:px-12 md:py-14">{children}</main>
    </div>
  );
}
