import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { integrations } from "@/lib/config";
import { DesignSceneSchema } from "@/lib/design/schema";
import type { DesignScene } from "@/lib/design/types";
import { genericPaints, type PaintChoice } from "@/lib/design/edits";
import { sceneProductIds } from "@/lib/estimate/scene";
import { STUDIO_PRODUCT_COLUMNS, normalizeProduct, type StudioProduct } from "@/lib/catalog/types";
import { runDesignAssistant } from "@/lib/ai/assistant";
import { errorResponse } from "@/lib/ai/route-helpers";

export const runtime = "nodejs";
export const maxDuration = 120;

const Body = z.object({
  scene: DesignSceneSchema,
  message: z.string().trim().min(1).max(2000),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(4000) })).max(40).default([]),
  selectedId: z.string().max(64).nullable().default(null),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = await params;
  if (!integrations.supabase()) return NextResponse.json({ error: "Supabase is not configured.", code: "not_configured" }, { status: 503 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  // Row-level security decides whether this user can work on the project.
  const { data: project } = await supabase.from("projects").select("id").eq("id", projectId).maybeSingle();
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const scene = parsed.data.scene as DesignScene;
  const ids = sceneProductIds(scene);
  const [{ data: card }, { data: paintRows }, prod] = await Promise.all([
    supabase.rpc("get_rate_card"),
    supabase.from("paint_colors").select("brand, code, name, hex").eq("active", true).order("brand").order("name").limit(400),
    ids.length ? supabase.from("catalog_products").select(STUDIO_PRODUCT_COLUMNS).in("id", ids) : Promise.resolve({ data: [] }),
  ]);
  const products: Record<string, StudioProduct> = {};
  for (const r of (prod.data ?? []) as StudioProduct[]) products[r.id] = normalizeProduct(r);
  const paints: PaintChoice[] = [...genericPaints(), ...((paintRows ?? []) as PaintChoice[])];

  try {
    const result = await runDesignAssistant({
      scene,
      history: parsed.data.history,
      message: parsed.data.message,
      selectedId: parsed.data.selectedId,
      paints,
      products,
      rates: (card as { rates?: Record<string, number> } | null)?.rates ?? null,
    });
    await supabase.from("ai_usage").insert({ user_id: user.id, project_id: projectId, provider: "anthropic", model: result.model, operation: "assistant", input_tokens: result.usage.input, output_tokens: result.usage.output });
    return NextResponse.json({ reply: result.reply, scene: result.scene, changes: result.changes });
  } catch (err) {
    return errorResponse(err);
  }
}
