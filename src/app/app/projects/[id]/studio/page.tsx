import { notFound } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { integrations } from "@/lib/config";
import { DesignSceneSchema } from "@/lib/design/schema";
import { sceneForRoom } from "@/lib/design/catalog";
import type { DesignScene } from "@/lib/design/types";
import { Studio, type MeasureSource, type VersionInfo } from "@/components/studio/Studio";
import { saveDesignVersion, saveEstimate } from "./actions";
import { STUDIO_PRODUCT_COLUMNS, normalizeProduct, type StudioProduct } from "@/lib/catalog/types";
import { sceneProductIds } from "@/lib/estimate/scene";

export const metadata = { title: "3D studio" };

const RANK: Record<string, number> = { verified: 3, manual: 2, ai_estimate: 1 };
// Typical room sizes, used only when the project has no measurements (and labeled as such).
const ROOM_DEFAULTS: Record<string, { width: number; depth: number; height: number }> = {
  bathroom: { width: 3.2, depth: 2.6, height: 2.44 },
  kitchen: { width: 4.6, depth: 3.9, height: 2.6 },
  living_room: { width: 5.0, depth: 4.2, height: 2.6 },
  bedroom: { width: 4.2, depth: 3.9, height: 2.5 },
  basement: { width: 6.0, depth: 5.0, height: 2.4 },
};

export default async function StudioPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ return?: string }> }) {
  const { id } = await params;
  const { return: ret } = await searchParams;
  // Only same-app consultation paths are accepted as a return target.
  const backHref = ret && /^\/app\/consult\/[0-9a-f-]{36}(\?[\w=&-]*)?$/i.test(ret) ? ret : `/app/projects/${id}`;
  const { supabase } = await getSessionProfile();

  const { data: project } = await supabase.from("projects").select("id, name, room_type").eq("id", id).single();
  if (!project) notFound();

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
  const DEFAULTS = ROOM_DEFAULTS[project.room_type] ?? ROOM_DEFAULTS.bathroom;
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
  const initialScene = latest?.scene ?? sceneForRoom(roomSource.width.value, roomSource.depth.value, roomSource.height.value, project.room_type);

  // Products the saved designs already use stay priced even if archived since.
  const products = ((productRows ?? []) as StudioProduct[]).map(normalizeProduct);
  const used = new Set(versions.flatMap((v) => sceneProductIds(v.scene)));
  const missing = [...used].filter((pid) => !products.some((p) => p.id === pid));
  if (missing.length) {
    const { data: extra } = await supabase.from("catalog_products").select(STUDIO_PRODUCT_COLUMNS).in("id", missing);
    for (const p of (extra ?? []) as StudioProduct[]) products.push({ ...normalizeProduct(p), archived: true } as StudioProduct & { archived: boolean });
  }

  const [{ data: card }, { data: paintRows }] = await Promise.all([
    supabase.rpc("get_rate_card"),
    supabase.from("paint_colors").select("id, brand, code, name, hex").eq("active", true).order("sort").order("brand").order("name"),
  ]);
  const rates = ((card as { rates?: Record<string, number> } | null)?.rates ?? null);

  return (
    <Studio
      rates={rates}
      paints={paintRows ?? []}
      aiEnabled={integrations.anthropic()}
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
