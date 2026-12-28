import { z } from "zod";
import { db, getSession } from "@/lib/platform/db";

export async function POST(req: Request) {
  const session = await getSession();
  const parsed = z.object({ chatId: z.uuid() }).safeParse(await req.json().catch(() => null));
  if (!session || !parsed.success) return new Response(null, { status: 400 });
  await db().from("chats").update({ stop: true }).eq("id", parsed.data.chatId).eq("account_id", session.account.id);
  return new Response(null, { status: 204 });
}
