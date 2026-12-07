"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { recordPhoto } from "@/app/app/projects/actions";
import { Spinner } from "@/components/ui/form";

const MAX_EDGE = 2048;

/** Downscale on-device so phone photos upload fast and fit AI image limits. */
async function prepare(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  return await new Promise<Blob>((res) => canvas.toBlob((b) => res(b ?? file), "image/jpeg", 0.88));
}

export function PhotoUploader({ projectId, kind, compact = false }: { projectId: string; kind: "existing" | "inspiration"; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  async function upload(files: FileList | File[]) {
    const list = [...files].filter((f) => f.type.startsWith("image/"));
    if (!list.length) return;
    setError(null);
    const supabase = createClient();
    for (let i = 0; i < list.length; i++) {
      setBusy(`Uploading ${i + 1} of ${list.length}…`);
      try {
        const blob = await prepare(list[i]);
        const path = `${projectId}/${kind}/${crypto.randomUUID()}.jpg`;
        const { error: upErr } = await supabase.storage.from("project-media").upload(path, blob, { contentType: "image/jpeg" });
        if (upErr) throw new Error(upErr.message);
        const res = await recordPhoto(projectId, path, kind);
        if ("error" in res && res.error) throw new Error(res.error);
      } catch (e) {
        setError(`${list[i].name}: ${e instanceof Error ? e.message : "upload failed"}`);
      }
    }
    setBusy(null);
    router.refresh();
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          upload(e.dataTransfer.files);
        }}
        disabled={Boolean(busy)}
        className={`flex w-full flex-col items-center justify-center rounded-[16px] border border-dashed text-center transition-colors ${over ? "border-white bg-white/5" : "border-line-strong hover:border-white/50"} ${compact ? "aspect-square p-3" : "px-6 py-14"}`}
      >
        {busy ? (
          <span className="flex items-center gap-3 text-[13px] text-white/70">
            <Spinner /> {compact ? "" : busy}
          </span>
        ) : compact ? (
          <span className="text-2xl text-white/50">+</span>
        ) : (
          <>
            <span className="text-[15px]">{kind === "existing" ? "Add photos of the room" : "Add inspiration photos"}</span>
            <span className="mt-2 text-[13px] text-white/40">Drop files here, or tap to take or choose photos</span>
          </>
        )}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        capture={undefined}
        className="hidden"
        onChange={(e) => {
          if (e.target.files) upload(e.target.files);
          e.target.value = "";
        }}
      />
      {error && <p className="mt-2 text-[12px] text-red-300">{error}</p>}
    </div>
  );
}
