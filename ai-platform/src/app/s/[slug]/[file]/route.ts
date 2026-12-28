import { z } from "zod";
import { db, must } from "@/lib/platform/db";
import { setup } from "@/lib/platform/env";
import { fileBytes, isImage } from "@/lib/platform/files";
import { picturesIn } from "@/lib/platform/sites";

/** A picture on a live website. Only pictures the page really uses are public. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string; file: string }> }) {
  const { slug, file } = await params;
  const none = new Response(null, { status: 404 });
  if (!setup().data || !z.uuid().safeParse(file).success) return none;
  const s = await must(db().from("sites").select("account_id, html, blocked").eq("slug", slug).maybeSingle());
  if (!s || s.blocked || !picturesIn(s.html).includes(file)) return none;
  const f = await must(db().from("files").select("type").eq("account_id", s.account_id).eq("id", file).maybeSingle());
  if (!f || !isImage(f.type)) return none;
  return new Response((await fileBytes(s.account_id, file)) as Uint8Array<ArrayBuffer>, { headers: { "Content-Type": f.type, "Cache-Control": "public, max-age=86400", "Content-Security-Policy": "default-src 'none'; sandbox" } });
}
