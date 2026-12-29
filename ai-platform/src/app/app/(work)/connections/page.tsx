import { Connect, connectResult } from "@/components/app/Connect";
import { isAdmin, requireAccount } from "@/lib/platform/db";

export const metadata = { title: "Connections" };

export default async function Connections({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const { account, role, user } = await requireAccount();
  const note = connectResult[(await searchParams).result ?? ""];
  return (
    <div className="app-page app-wide">
      <h1>Connections</h1>
      <p className="lead">Connect the apps you already use, and ModelCorp can work with what&rsquo;s in them. You choose what each one allows, and you can disconnect at any time.</p>
      {note && (
        <p className="notice" role="status" data-good={(await searchParams).result === "connected" || undefined}>
          {note}
        </p>
      )}
      <Connect accountId={account.id} full owner={role === "owner"} admin={isAdmin(user.email)} />
    </div>
  );
}
