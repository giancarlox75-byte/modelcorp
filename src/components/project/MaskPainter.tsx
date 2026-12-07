"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

export interface MaskPainterHandle {
  /** PNG matching the image's natural size; painted area is transparent (= edit here). Null if nothing painted. */
  exportMask(): Promise<Blob | null>;
  clear(): void;
}

/**
 * Paint over the part of the photo to change. Strokes are recorded in the
 * image's natural pixel space so the exported mask lines up exactly.
 */
export const MaskPainter = forwardRef<MaskPainterHandle, { src: string; brush: number }>(function MaskPainter({ src, brush }, ref) {
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [painted, setPainted] = useState(false);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);

  const toNatural = useCallback((e: React.PointerEvent) => {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height, scale: c.width / r.width };
  }, []);

  const stroke = useCallback(
    (e: React.PointerEvent) => {
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext("2d")!;
      const p = toNatural(e);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, (brush / 2) * p.scale, 0, Math.PI * 2);
      ctx.fill();
      setPainted(true);
    },
    [brush, toNatural]
  );

  useEffect(() => {
    const c = canvasRef.current;
    if (c && natural) {
      c.width = natural.w;
      c.height = natural.h;
      setPainted(false);
    }
  }, [natural, src]);

  useImperativeHandle(ref, () => ({
    clear() {
      const c = canvasRef.current;
      c?.getContext("2d")!.clearRect(0, 0, c.width, c.height);
      setPainted(false);
    },
    async exportMask() {
      const c = canvasRef.current;
      if (!c || !painted) return null;
      const out = document.createElement("canvas");
      out.width = c.width;
      out.height = c.height;
      const ctx = out.getContext("2d")!;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.globalCompositeOperation = "destination-out";
      ctx.drawImage(c, 0, 0);
      // Make partially painted pixels fully transparent
      const data = ctx.getImageData(0, 0, out.width, out.height);
      for (let i = 3; i < data.data.length; i += 4) data.data[i] = data.data[i] < 250 ? 0 : 255;
      ctx.putImageData(data, 0, 0);
      return await new Promise<Blob | null>((res) => out.toBlob(res, "image/png"));
    },
  }));

  return (
    <div className="relative overflow-hidden rounded-[20px]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={src}
        alt="Photo to edit"
        className="block h-auto w-full"
        onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
        draggable={false}
      />
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full cursor-crosshair"
        style={{ touchAction: "none", mixBlendMode: "normal" }}
        onPointerDown={(e) => {
          drawing.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          stroke(e);
        }}
        onPointerMove={(e) => drawing.current && stroke(e)}
        onPointerUp={() => (drawing.current = false)}
        onPointerCancel={() => (drawing.current = false)}
      />
      {!painted && (
        <span className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/75 px-4 py-2 text-[12px] backdrop-blur">
          Paint over the area you want to change
        </span>
      )}
    </div>
  );
});
