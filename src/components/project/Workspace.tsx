"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { RoomAnalysis } from "@/lib/ai/schemas";
import { PhotoUploader } from "./PhotoUploader";
import { AnalysisView } from "./AnalysisView";
import { BeforeAfter } from "./BeforeAfter";
import { MaskPainter, type MaskPainterHandle } from "./MaskPainter";
import { Button, Notice, Spinner, Textarea } from "@/components/ui/form";
import { deletePhoto } from "@/app/app/projects/actions";

export interface WSPhoto {
  id: string;
  kind: "existing" | "inspiration";
  url: string;
}
export interface WSRedesign {
  id: string;
  photoId: string;
  prompt: string;
  masked: boolean;
  status: string;
  url: string | null;
  error: string | null;
  createdAt: string;
}
export interface WSAnalysis {
  photoId: string;
  status: string;
  result: RoomAnalysis | null;
  error: string | null;
}

const QUICK = [
  "Make this bathroom modern luxury",
  "Replace the bathtub with a walk-in shower",
  "Add a double vanity",
  "Marble flooring",
  "Black fixtures with gold accents",
  "Keep the existing plumbing locations",
];

type ApiError = { error: string; code?: string; envVars?: string[] };

export function Workspace({
  projectId,
  photos,
  analyses,
  redesigns,
  ai,
  suggestions = [],
}: {
  projectId: string;
  photos: WSPhoto[];
  analyses: WSAnalysis[];
  redesigns: WSRedesign[];
  ai: { analysis: boolean; redesign: boolean };
  /** Ready-made prompts, e.g. built from the consultation brief. */
  suggestions?: { label: string; prompt: string }[];
}) {
  const router = useRouter();
  const existing = photos.filter((p) => p.kind === "existing");
  const inspiration = photos.filter((p) => p.kind === "inspiration");
  const [photoId, setPhotoId] = useState<string | null>(existing[0]?.id ?? null);
  const active = existing.find((p) => p.id === photoId) ?? existing[0] ?? null;
  const [tab, setTab] = useState<"analysis" | "redesign">("analysis");

  const analysis = useMemo(() => analyses.find((a) => a.photoId === active?.id && a.status === "succeeded") ?? null, [analyses, active]);
  const photoRedesigns = useMemo(() => redesigns.filter((r) => r.photoId === active?.id), [redesigns, active]);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisErr, setAnalysisErr] = useState<ApiError | null>(null);

  const [prompt, setPrompt] = useState("");
  const [maskMode, setMaskMode] = useState(false);
  const [brush, setBrush] = useState(48);
  const [baseId, setBaseId] = useState<string | null>(null); // redesign to refine
  const [generating, setGenerating] = useState(false);
  const [genErr, setGenErr] = useState<ApiError | null>(null);
  const [compareId, setCompareId] = useState<string | null>(null);
  const painter = useRef<MaskPainterHandle>(null);
  const [, startTransition] = useTransition();

  const compare = photoRedesigns.find((r) => r.id === compareId && r.url) ?? photoRedesigns.find((r) => r.url) ?? null;
  const base = baseId ? photoRedesigns.find((r) => r.id === baseId) : null;
  const baseUrl = base?.url ?? active?.url ?? "";

  async function runAnalysis() {
    if (!active) return;
    setAnalyzing(true);
    setAnalysisErr(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photoId: active.id }),
      });
      const json = await res.json();
      if (!res.ok) setAnalysisErr(json);
      else startTransition(() => router.refresh());
    } catch {
      setAnalysisErr({ error: "Network error. Check your connection and try again." });
    } finally {
      setAnalyzing(false);
    }
  }

  async function runRedesign() {
    if (!active || !prompt.trim()) return;
    setGenerating(true);
    setGenErr(null);
    try {
      const fd = new FormData();
      fd.set("photoId", active.id);
      fd.set("prompt", prompt.trim());
      if (baseId) fd.set("parentRedesignId", baseId);
      if (maskMode) {
        const mask = await painter.current?.exportMask();
        if (!mask) {
          setGenErr({ error: "Paint the area to change, or turn off area editing to redesign the whole photo." });
          setGenerating(false);
          return;
        }
        fd.set("mask", mask, "mask.png");
      }
      const res = await fetch(`/api/projects/${projectId}/redesign`, { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) setGenErr(json);
      else {
        setCompareId(json.id);
        painter.current?.clear();
        startTransition(() => router.refresh());
      }
    } catch {
      setGenErr({ error: "Network error. Check your connection and try again." });
    } finally {
      setGenerating(false);
    }
  }

  if (!existing.length) {
    return (
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="mb-5 text-xl tracking-tight">Start with photos of the room.</p>
          <p className="mb-8 max-w-md text-[14px] text-white/50">
            Shoot from the doorway and each corner, at chest height, with the lights on. Three to six photos is ideal.
          </p>
          <PhotoUploader projectId={projectId} kind="existing" />
        </div>
        <div className="lg:col-span-5">
          <p className="mb-5 text-xl tracking-tight">Inspiration (optional)</p>
          <p className="mb-8 text-[14px] text-white/50">Rooms you love, from anywhere.</p>
          <PhotoUploader projectId={projectId} kind="inspiration" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Photo strip */}
      <div className="flex gap-3 overflow-x-auto pb-2">
        {existing.map((p) => (
          <div key={p.id} className="group relative shrink-0">
            <button
              onClick={() => {
                setPhotoId(p.id);
                setBaseId(null);
                setCompareId(null);
              }}
              className={`block h-20 w-28 overflow-hidden rounded-xl ring-offset-2 ring-offset-ink transition-all ${active?.id === p.id ? "ring-1 ring-white" : "opacity-60 hover:opacity-100"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" className="h-full w-full object-cover" />
            </button>
            <button
              onClick={async () => {
                if (!confirm("Delete this photo and its analysis and redesigns?")) return;
                await deletePhoto(projectId, p.id);
                router.refresh();
              }}
              className="absolute -right-1.5 -top-1.5 hidden h-6 w-6 place-items-center rounded-full bg-white text-[12px] text-black group-hover:grid"
              aria-label="Delete photo"
            >
              ×
            </button>
          </div>
        ))}
        <div className="h-20 w-28 shrink-0">
          <PhotoUploader projectId={projectId} kind="existing" compact />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-line">
        {(
          [
            ["analysis", "Room analysis"],
            ["redesign", "AI redesign"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b px-1 pb-4 pr-6 text-[15px] transition-colors ${tab === k ? "border-white text-white" : "border-transparent text-white/45 hover:text-white/80"}`}>
            {l}
          </button>
        ))}
      </div>

      {tab === "analysis" && (
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-[20px] lg:sticky lg:top-8">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {active && <img src={active.url} alt="Selected room photo" className="block h-auto w-full" />}
            </div>
          </div>
          <div className="lg:col-span-7">
            {!ai.analysis && (
              <Notice tone="warn">
                AI analysis isn&rsquo;t configured on this deployment (missing <code className="font-mono">ANTHROPIC_API_KEY</code>). Your photos are saved; analysis will
                be available once it&rsquo;s set up.
              </Notice>
            )}
            {analysisErr && (
              <div className="mb-6">
                <Notice tone="error">{analysisErr.error}</Notice>
              </div>
            )}
            {analysis?.result ? (
              <>
                <AnalysisView
                  a={analysis.result}
                  onUseConcept={(p) => {
                    setPrompt(p);
                    setTab("redesign");
                  }}
                />
                <button onClick={runAnalysis} disabled={analyzing || !ai.analysis} className="mt-10 text-[13px] text-white/45 underline-offset-4 hover:text-white hover:underline disabled:opacity-40">
                  {analyzing ? "Re-analyzing…" : "Run analysis again"}
                </button>
              </>
            ) : (
              ai.analysis && (
                <div className="rounded-[20px] border border-line p-8">
                  <p className="text-xl tracking-tight">Analyze this photo</p>
                  <p className="mt-3 max-w-md text-[14px] text-white/50">
                    Identifies surfaces, fixtures and materials, estimates dimensions only where the photo gives a reliable reference, and proposes design directions.
                  </p>
                  <Button onClick={runAnalysis} disabled={analyzing} className="mt-8">
                    {analyzing ? (
                      <>
                        <Spinner /> Analyzing — this can take a minute
                      </>
                    ) : (
                      "Analyze room"
                    )}
                  </Button>
                </div>
              )
            )}
          </div>
        </div>
      )}

      {tab === "redesign" && (
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {maskMode ? (
              <MaskPainter ref={painter} src={baseUrl} brush={brush} />
            ) : compare?.url && active ? (
              <BeforeAfter before={active.url} after={compare.url} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={baseUrl} alt="Room photo" className="block h-auto w-full rounded-[20px]" />
            )}

            {photoRedesigns.length > 0 && (
              <div>
                <p className="eyebrow mb-3 mt-8">Versions</p>
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {photoRedesigns.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => {
                        if (r.url) {
                          setCompareId(r.id);
                          setMaskMode(false);
                        }
                      }}
                      title={r.prompt}
                      className={`relative aspect-[4/3] overflow-hidden rounded-xl border text-left ${compare?.id === r.id ? "border-white" : "border-line"}`}
                    >
                      {r.url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={r.url} alt={r.prompt} className="h-full w-full object-cover" />
                      ) : (
                        <span className="grid h-full place-items-center p-2 text-center text-[11px] text-white/40">{r.status === "failed" ? "Failed" : "Processing"}</span>
                      )}
                    </button>
                  ))}
                </div>
                {compare && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line px-4 py-3">
                    <p className="text-[13px] text-white/60">&ldquo;{compare.prompt}&rdquo;</p>
                    <button
                      onClick={() => {
                        setBaseId(compare.id);
                        setPrompt("");
                      }}
                      className="text-[13px] underline underline-offset-4"
                    >
                      Refine this version
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            {!ai.redesign && (
              <div className="mb-6">
                <Notice tone="warn">
                  Photo redesign needs an image-editing provider, which isn&rsquo;t configured on this deployment (set <code className="font-mono">OPENAI_API_KEY</code>).
                </Notice>
              </div>
            )}
            <div className="space-y-6 lg:sticky lg:top-8">
              {base && (
                <div className="flex items-center justify-between rounded-xl border border-line-strong px-4 py-3 text-[13px]">
                  <span>Refining a previous version</span>
                  <button onClick={() => setBaseId(null)} className="text-white/50 hover:text-white">
                    Use original
                  </button>
                </div>
              )}
              {suggestions.length > 0 && (
                <div>
                  <p className="eyebrow mb-3">From the brief</p>
                  <div className="space-y-2">
                    {suggestions.map((sg) => (
                      <button
                        key={sg.label}
                        onClick={() => setPrompt(sg.prompt)}
                        className={`block w-full rounded-xl border px-4 py-3 text-left transition-colors ${prompt === sg.prompt ? "border-white bg-white/[0.06]" : "border-line-strong hover:border-white/60"}`}
                      >
                        <span className="block text-[14px]">{sg.label}</span>
                        <span className="mt-1 line-clamp-2 block text-[12px] leading-relaxed text-white/45">{sg.prompt}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <p className="eyebrow mb-3">Describe the change</p>
                <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={1500} placeholder="Replace the tub with a frameless walk-in shower, keep the window." className="min-h-36" />
                <div className="mt-3 flex flex-wrap gap-2">
                  {QUICK.map((q) => (
                    <button
                      key={q}
                      onClick={() => setPrompt((p) => (p ? `${p.replace(/[.\s]*$/, "")}. ${q}.` : `${q}.`))}
                      className="rounded-full border border-line-strong px-3 py-1.5 text-[12px] text-white/65 transition-colors hover:border-white/60 hover:text-white"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-line p-4">
                <label className="flex cursor-pointer items-center justify-between">
                  <span>
                    <span className="block text-[14px]">Edit one area only</span>
                    <span className="mt-1 block text-[12px] text-white/45">Paint the region to change; the rest stays as is.</span>
                  </span>
                  <input type="checkbox" checked={maskMode} onChange={(e) => setMaskMode(e.target.checked)} className="h-5 w-5 accent-white" />
                </label>
                {maskMode && (
                  <div className="mt-4 flex items-center gap-4 border-t border-line pt-4">
                    <span className="text-[12px] text-white/50">Brush</span>
                    <input type="range" min={12} max={140} value={brush} onChange={(e) => setBrush(+e.target.value)} aria-label="Brush size" />
                    <button onClick={() => painter.current?.clear()} className="text-[12px] text-white/50 hover:text-white">
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {genErr && <Notice tone="error">{genErr.error}</Notice>}
              <Button onClick={runRedesign} disabled={generating || !prompt.trim() || !ai.redesign} className="w-full">
                {generating ? (
                  <>
                    <Spinner /> Generating — up to a minute
                  </>
                ) : (
                  "Generate redesign"
                )}
              </Button>
              <p className="text-[12px] leading-relaxed text-white/35">
                AI visualizations are for design exploration. They are not to scale and are not construction documents.
              </p>
            </div>
          </div>
        </div>
      )}

      {inspiration.length > 0 || tab === "analysis" ? (
        <div className="border-t border-line pt-10">
          <p className="eyebrow mb-4">Inspiration</p>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {inspiration.map((p) => (
              <div key={p.id} className="aspect-square overflow-hidden rounded-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="Inspiration" className="h-full w-full object-cover" />
              </div>
            ))}
            <PhotoUploader projectId={projectId} kind="inspiration" compact />
          </div>
        </div>
      ) : null}
    </div>
  );
}
