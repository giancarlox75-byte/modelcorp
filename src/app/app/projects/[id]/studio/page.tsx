import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { DesignSceneSchema } from "@/lib/design/schema";
import { sceneForRoom } from "@/lib/design/catalog";
import type { DesignScene } from "@/lib/design/types";
import { ROOM_LABEL } from "@/lib/projects/types";
import { Studio, type MeasureSource, type VersionInfo } from "@/components/studio/Studio";
import { saveDesignVersion, saveEstimate } from "./actions";
import { STUDIO_PRODUCT_COLUMNS, normalizeProduct, type StudioProduct } from "@/lib/catalog/types";
import { sceneProductIds } from "@/lib/estimate/scene";

export const metadata = { title: "3D studio" };

const RANK: Record<string, number> = { verified: 3, manual: 2, ai_estimate: 1 };
// Typical primary-bath size, used only when the project has no measurements (and labeled as such).
const DEFAULTS = { width: 3.2, depth: 2.6, height: 2.44 };

export default async function StudioPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ return?: string }> }) {
  const { id } = await params;
  const { return: ret } = await searchParams;
  // Only same-app consultation paths are accepted as a return target.
  const backHref = ret && /^\/app\/consult\/[0-9a-f-]{36}(\?[\w=&-]*)?$/i.test(ret) ? ret : `/app/projects/${id}`;
  const { supabase } = await getSessionProfile();

  const { data: project } = await supabase.from("projects").select("id, name, room_type").eq("id", id).single();
  if (!project) notFound();

  if (project.room_type !== "bathroom") {
    return (
      <div className="mx-auto max-w-xl py-24 text-center">
        <p className="eyebrow">3D studio</p>
        <h1 className="display mt-5 text-[clamp(2rem,4vw,3rem)]">Bathrooms come first.</h1>
        <p className="mt-5 text-[15px] leading-relaxed text-white/50">
          The 3D studio supports bathrooms today. {ROOM_LABEL[project.room_type]} fixtures and layouts are next. Your photos, AI analysis and redesigns all work in the meantime.
        </p>
        <Link href={backHref} className="mt-10 inline-flex h-12 items-center rounded-full bg-white px-6 text-[14px] font-medium text-black">
          Back to project
        </Link>
      </div>
    );
  }

  const [{ data: measurements }, { data: versionRows }, { data: estimates }, { data: productRows }] = await Promise.all([
    supabase.from("measurements").select("label, value_m, source, created_at").eq("project_id", id),
    supabase.from("design_versions").select("id, name, created_at, scene").eq("project_id", id).order("created_at", { ascending: false }).limit(40),
    supabase.from("estimates").select("total_cents, created_at, version_id").eq("project_id", id).order("created_at", { ascending: false }).limit(1),
    // Active products linked to the studio (RLS hides archived ones from non-staff).
    supabase.from("catalog_products").select(STUDIO_PRODUCT_COLUMNS).eq("active", true).or("studio_kind.not.is.null,surface_material.not.is.null").order("name").limit(500),
  ]);

  // Best measurement per dimension: verified > manual > AI estimate, newest first.
  const best = new Map<string, { value: number; source: MeasureSource; at: string }>();
  for (const m of measurements ?? []) {
    const cur = best.get(m.label);
    if (!cur || RANK[m.source] > RANK[cur.source] || (RANK[m.source] === RANK[cur.source] && m.created_at > cur.at)) best.set(m.label, { value: Number(m.value_m), source: m.source, at: m.created_at });
  }
  const dim = (label: string, k: keyof typeof DEFAULTS) => {
    const b = best.get(label);
    return b ? { value: b.value, source: b.source } : { value: DEFAULTS[k], source: "default" as const };
  };
  const roomSource = { width: dim("room_width", "width"), depth: dim("room_depth", "depth"), height: dim("ceiling_height", "height") };

  const versions: VersionInfo[] = (versionRows ?? []).flatMap((v) => {
    const s = DesignSceneSchema.safeParse(v.scene);
    return s.success ? [{ id: v.id, name: v.name, created_at: v.created_at, scene: s.data as DesignScene }] : [];
  });
  const latest = versions[0] ?? null;
  const initialScene = latest?.scene ?? sceneForRoom(roomSource.width.value, roomSource.depth.value, roomSource.height.value);

  // Products the saved designs already use stay priced even if archived since.
  const products = ((productRows ?? []) as StudioProduct[]).map(normalizeProduct);
  const used = new Set(versions.flatMap((v) => sceneProductIds(v.scene)));
  const missing = [...used].filter((pid) => !products.some((p) => p.id === pid));
  if (missing.length) {
    const { data: extra } = await supabase.from("catalog_products").select(STUDIO_PRODUCT_COLUMNS).in("id", missing);
    for (const p of (extra ?? []) as StudioProduct[]) products.push({ ...normalizeProduct(p), archived: true } as StudioProduct & { archived: boolean });
  }

  return (
    <Studio
      project={{ id: project.id, name: project.name }}
      initialScene={initialScene}
      versions={versions}
      initialVersionId={latest?.id ?? null}
      roomSource={roomSource}
      lastEstimate={estimates?.[0] ?? null}
      actions={{ saveVersion: saveDesignVersion, saveEstimate }}
      products={products}
      backHref={backHref}
    />
  );
}
