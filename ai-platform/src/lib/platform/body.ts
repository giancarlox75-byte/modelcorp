import "server-only";

/** Reads a request's body, or returns null once it passes the limit. The length a sender claims can't be trusted. */
export async function readBody(req: Request, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (Number(req.headers.get("content-length")) > max) return null;
  const parts: Uint8Array[] = [];
  let size = 0;
  const r = req.body?.getReader();
  for (let x = await r?.read(); x && !x.done; x = await r!.read()) {
    if ((size += x.value.length) > max) {
      await r!.cancel();
      return null;
    }
    parts.push(x.value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
