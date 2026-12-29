"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Icon } from "./Icon";

export type Attached = { id: string; name: string; type: string };
export const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,.pdf,.docx,.xlsx,.csv,.txt,.md";

/** Phone photos are far larger than they need to be, so they're shrunk before they leave the device. */
async function shrink(f: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 1_500_000) return f;
  try {
    const b = await createImageBitmap(f);
    const k = Math.min(1, 2000 / Math.max(b.width, b.height));
    const c = document.createElement("canvas");
    c.width = Math.round(b.width * k);
    c.height = Math.round(b.height * k);
    const x = c.getContext("2d")!;
    x.fillStyle = "#fff";
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(b, 0, 0, c.width, c.height);
    return (await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.86))) ?? f;
  } catch {
    return f;
  }
}

export async function upload(f: File): Promise<Attached> {
  const body = await shrink(f);
  const res = await fetch("/api/files", { method: "POST", headers: { "x-file-name": encodeURIComponent(f.name || "Picture") }, body });
  const out = (await res.json().catch(() => ({}))) as Attached & { error?: string };
  if (!res.ok) throw new Error(out.error ?? "The file couldn't be sent. Files can be up to 10 MB.");
  return out;
}

export function PickFiles({ onPick, busy, icon, children }: { icon?: boolean; onPick: (f: File[]) => void; busy?: boolean; children: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className={icon ? "tool" : "textbtn attach"} aria-label={icon ? (busy ? "Adding" : children) : undefined} disabled={busy} onClick={() => input.current?.click()}>
        {icon ? <Icon name="chat" /> : busy ? "Adding" : children}
      </button>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={ACCEPT}
        aria-label={children}
        onChange={(e) => {
          onPick([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
    </>
  );
}

/** Adds files from the Documents page. */
export function AddFiles() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <p className="add-files">
      <PickFiles
        busy={busy}
        onPick={async (files) => {
          setBusy(true);
          setError("");
          for (const f of files) await upload(f).catch((e: Error) => setError(`${f.name}: ${e.message}`));
          setBusy(false);
          router.refresh();
        }}
      >
        Add files
      </PickFiles>
      {error && <span role="alert">{error}</span>}
    </p>
  );
}
