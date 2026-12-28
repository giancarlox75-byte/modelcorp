import type { Metadata } from "next";
import "./app.css";
import { signOut } from "@/lib/auth-actions";
import { lockedOut, requireAccount } from "@/lib/platform/db";
import { setup } from "@/lib/platform/env";

export const metadata: Metadata = { title: { default: "ModelCorp", template: "%s · ModelCorp" }, robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!setup().data)
    return (
      <main id="main" className="app-alone">
        <h1>The app isn&rsquo;t set up yet.</h1>
        <p>This site is missing the settings that store accounts. The setup steps are in the project&rsquo;s README.</p>
      </main>
    );
  const s = await requireAccount();
  if (lockedOut(s))
    return (
      <main id="main" className="app-alone">
        <h1>This workspace no longer includes teammates.</h1>
        <p>{s.account.name} moved to a plan for one person. Its owner can upgrade again, or remove you so that you get a workspace of your own.</p>
        <form action={signOut}>
          <button className="btn btn-line btn-sm">Sign out</button>
        </form>
      </main>
    );
  return children;
}
