import { z } from "zod";
import { db, getSession, lockedOut, must } from "@/lib/platform/db";
import { fileBytes, isImage } from "@/lib/platform/files";

/** A customer's own file. Pictures can be shown; anything else is only ever downloaded. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  const { id } = await params;
  if (!session || lockedOut(session) || !z.uuid().safeParse(id).success) return new Response(null, { status: 404 });
  const f = await must(db().from("files").select("name, type").eq("account_id", session.account.id).eq("id", id).maybeSingle());
  if (!f) return new Response(null, { status: 404 });
  return new Response((await fileBytes(session.account.id, id)) as Uint8Array<ArrayBuffer>, {
    headers: {
      "Content-Type": f.type,
      "Content-Disposition": `${isImage(f.type) ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
