import { getSession, lockedOut, logError } from "@/lib/platform/db";
import { FileProblem, MAX_FILE, saveFile } from "@/lib/platform/files";

/** Takes one file, from the chat box or the Documents page. The body is the file itself. */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Sign in again to continue." }, { status: 401 });
  if (lockedOut(session)) return Response.json({ error: "This workspace's plan no longer includes teammates." }, { status: 403 });
  // Only our own pages can send this header, so another site can't upload on someone's behalf.
  const name = req.headers.get("x-file-name");
  if (!name) return Response.json({ error: "The file has no name." }, { status: 400 });
  if (Number(req.headers.get("content-length")) > MAX_FILE) return Response.json({ error: "Files can be up to 10 MB." }, { status: 413 });
  try {
    return Response.json(await saveFile(session.account, decodeURIComponent(name), new Uint8Array(await req.arrayBuffer())));
  } catch (e) {
    if (e instanceof FileProblem) return Response.json({ error: e.message }, { status: 400 });
    await logError("upload", e, session.account.id);
    return Response.json({ error: "The file couldn't be saved. Try again." }, { status: 500 });
  }
}
