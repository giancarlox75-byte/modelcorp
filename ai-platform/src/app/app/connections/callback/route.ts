import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { appFinish, type AppConnection } from "@/lib/platform/apps";
import { db, logActivity, logError, must, requireAccount } from "@/lib/platform/db";
import { googleExchange } from "@/lib/platform/google";
import { mcpFinish } from "@/lib/platform/mcp";
import { open, seal } from "@/lib/platform/secrets";

/** Where a service sends the customer back after they sign in there. */
export async function GET(req: NextRequest) {
  const { account, role } = await requireAccount();
  const params = req.nextUrl.searchParams;
  const id = (params.get("state") ?? "").split(".")[0];
  let result = "error";
  if (/^[0-9a-f-]{36}$/.test(id) && role === "owner") {
    const conn = await must(db().from("connections").select("*").eq("account_id", account.id).eq("id", id).maybeSingle());
    if (conn?.secret) {
      try {
        if (!params.get("code")) throw new Error("Sign-in was cancelled.");
        if (conn.kind === "google") {
          const s = await open<{ state: string; verifier: string }>(conn.secret, id);
          if (!s.state || s.state !== params.get("state")) throw new Error("That sign-in link is no longer valid.");
          const secret = await seal(await googleExchange(params.get("code")!, s.verifier, conn.permission), id);
          await must(db().from("connections").update({ secret }).eq("id", id).select("id"));
        } else if (conn.kind === "oauth") await appFinish(conn as AppConnection, params);
        else await mcpFinish(conn, params);
        await must(db().from("connections").update({ status: "connected", last_error: null }).eq("id", id).select("id"));
        await logActivity({ account_id: account.id, action: `Connected ${conn.name}`, outcome: "done" });
        result = "connected";
      } catch (e) {
        await logError(`connect ${conn.name}`, e, account.id);
        await db().from("connections").update({ status: "error", last_error: "Sign-in didn't finish. Connect it again." }).eq("id", id);
      }
    }
  }
  redirect(account.onboarded_at ? `/app/connections?result=${result}` : `/app/welcome?step=3&result=${result}`);
}
