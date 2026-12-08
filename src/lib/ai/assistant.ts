import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { ANTHROPIC_MODEL, integrations } from "@/lib/config";
import type { DesignScene } from "@/lib/design/types";
import { DesignSceneSchema } from "@/lib/design/schema";
import { fixturesFor } from "@/lib/design/catalog";
import { COUNTERS, FLOORS, accentFor } from "@/components/studio/options";
import { addFixture, describeScene, removeObject, setAccent, setAll, setFloor, setHeatedFloor, setRoomSize, setWallPaint, updateObject, type EditResult, type PaintChoice } from "@/lib/design/edits";
import { estimateFromScene } from "@/lib/estimate/scene";
import type { StudioProduct } from "@/lib/catalog/types";
import { AIRequestError, NotConfiguredError } from "./errors";

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

export interface AssistantResult {
  reply: string;
  scene: DesignScene;
  changes: string[];
  model: string;
  usage: { input: number; output: number };
}

const SYSTEM = `You are the Model Corp. design assistant, working inside the 3D design studio during an in-home consultation or a homeowner's own session. The person talks to you, often by voice, and you change the 3D room for them with your tools.

How to work:
- Make the change, then reply in one or two short spoken-style sentences saying what you did. No markdown, lists or headings: replies may be read aloud.
- Use the object ids from the current scene. If a request is ambiguous (two vanities, "that one"), use the selected object if there is one; otherwise ask a short question.
- People speak in feet and inches. Tools take feet and inches.
- For paint, use the names and codes in the paint list. If they name a brand color that is not in the list, say it isn't in the studio's paint library yet and suggest the closest listed one; never invent a brand color code or hex.
- For prices, call get_estimate and quote the range. Say it is a preliminary planning estimate; the final price comes from the contractor's quote after a site visit. Never invent product prices.
- Do not claim anything is code-compliant, structurally sound or permitted. Plumbing moves, removing walls and electrical changes need a licensed contractor to verify.
- Room size changes should come from real measurements; mention that when you change the room size.
- Furniture is staging only and is not priced.`;

let client: Anthropic | null = null;
function getClient() {
  if (!integrations.anthropic()) throw new NotConfiguredError("Anthropic (Claude)", ["ANTHROPIC_API_KEY"]);
  client ??= new Anthropic();
  return client;
}

const wall = z.enum(["back", "right", "front", "left"]);
const finish = z.enum(["matte_black", "brushed_gold", "polished_chrome", "brushed_nickel", "oil_rubbed_bronze"]);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/).describe("Hex color like #3b4a42");

export async function runDesignAssistant(input: {
  scene: DesignScene;
  history: ChatTurn[];
  message: string;
  selectedId: string | null;
  paints: PaintChoice[];
  products: Record<string, StudioProduct>;
  rates: Record<string, number> | null;
}): Promise<AssistantResult> {
  const anthropic = getClient();
  let scene = input.scene;
  const changes: string[] = [];
  const apply = (r: EditResult) => {
    if (!r.ok) return `Error: ${r.error}`;
    const v = DesignSceneSchema.safeParse(r.scene);
    if (!v.success) return "Error: that change would make the design invalid.";
    scene = r.scene;
    changes.push(r.note);
    return `${r.note}\n\nUpdated scene:\n${describeScene(scene, input.paints)}`;
  };

  const tools = [
    betaZodTool({
      name: "set_wall_paint",
      description: "Paint the walls. paint is a code (e.g. 'SW 7008'), a color name from the paint list, or a generic palette name.",
      inputSchema: z.object({ paint: z.string().min(1).max(80) }),
      run: async ({ paint }) => apply(setWallPaint(scene, paint, input.paints)),
    }),
    betaZodTool({
      name: "set_floor",
      description: `Change the floor material. Materials: ${FLOORS.map((f) => `${f.k} (${f.l})`).join(", ")}. tile_inches applies to tiled floors (12, 24 or 36 are typical).`,
      inputSchema: z.object({ material: z.enum(FLOORS.map((f) => f.k) as [string, ...string[]]), tile_inches: z.number().min(2).max(60).nullish() }),
      run: async ({ material, tile_inches }) => apply(setFloor(scene, material as (typeof FLOORS)[number]["k"], tile_inches ?? null)),
    }),
    betaZodTool({
      name: "set_accent_surface",
      description: "Set the room's accent surface (bathroom wet wall, kitchen backsplash, or feature wall elsewhere) by option name, or 'none'. Feature walls also accept a paint from the paint list.",
      inputSchema: z.object({ option: z.string().min(1).max(80) }),
      run: async ({ option }) => apply(setAccent(scene, option, input.paints)),
    }),
    betaZodTool({
      name: "set_heated_floor",
      description: "Add or remove radiant floor heat.",
      inputSchema: z.object({ on: z.boolean() }),
      run: async ({ on }) => apply(setHeatedFloor(scene, on)),
    }),
    betaZodTool({
      name: "set_room_size",
      description: "Change room dimensions in feet. Only from real measurements.",
      inputSchema: z.object({ width_ft: z.number().min(4).max(39).nullish(), depth_ft: z.number().min(4).max(39).nullish(), height_ft: z.number().min(6).max(16).nullish() }),
      run: async (d) => apply(setRoomSize(scene, d)),
    }),
    betaZodTool({
      name: "add_fixture",
      description: "Add a fixture, cabinet, appliance, light or furniture piece from the library by key. Optionally put it against a wall.",
      inputSchema: z.object({ key: z.string().min(1).max(20), wall: wall.nullish() }),
      run: async ({ key, wall: w }) => apply(addFixture(scene, key, w ?? null)),
    }),
    betaZodTool({
      name: "remove_object",
      description: "Remove an object by id.",
      inputSchema: z.object({ id: z.string().min(1).max(64) }),
      run: async ({ id }) => apply(removeObject(scene, id)),
    }),
    betaZodTool({
      name: "update_object",
      description: `Change one object by id: color, metal finish, size in inches, mount height in inches (wall items), move against a wall, move to x/z in feet from the room center, rotate, countertop (${COUNTERS.map((c) => c.k).join(", ")}) or door style. Leave out anything that should not change.`,
      inputSchema: z.object({
        id: z.string().min(1).max(64),
        color: hex.nullish(),
        finish: finish.nullish(),
        width_in: z.number().min(1).max(160).nullish(),
        height_in: z.number().min(0.5).max(160).nullish(),
        depth_in: z.number().min(0.5).max(160).nullish(),
        mount_height_in: z.number().min(0).max(100).nullish(),
        wall: wall.nullish(),
        x_ft: z.number().min(-20).max(20).nullish(),
        z_ft: z.number().min(-20).max(20).nullish(),
        rotate_deg: z.number().min(-360).max(360).nullish(),
        counter: z.string().max(20).nullish(),
        door_style: z.enum(["shaker", "slab"]).nullish(),
      }),
      run: async ({ id, ...c }) => apply(updateObject(scene, id, c)),
    }),
    betaZodTool({
      name: "set_all",
      description: "Change every matching item at once: metal finish on all fixtures and hardware, color on all cabinets and vanities, countertop on all counters, or door style on all cabinets.",
      inputSchema: z.object({ finish: finish.nullish(), cabinet_color: hex.nullish(), counter: z.string().max(20).nullish(), door_style: z.enum(["shaker", "slab"]).nullish() }),
      run: async (w) => apply(setAll(scene, w)),
    }),
    betaZodTool({
      name: "get_estimate",
      description: "Get the current preliminary estimate for the design: total, low-high range and the largest line items.",
      inputSchema: z.object({}),
      run: async () => {
        const e = estimateFromScene(scene, { products: input.products, rates: input.rates });
        const top = [...e.lines].sort((a, b) => b.amount - a.amount).slice(0, 8);
        const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
        return `Preliminary planning estimate: ${usd(e.total)} (range ${usd(e.low)} to ${usd(e.high)}), including ${usd(e.contingency)} contingency. Largest lines: ${top.map((l) => `${l.label} ${usd(l.amount)}`).join("; ")}.`;
      },
    }),
  ];

  const library = fixturesFor(input.scene.room.type)
    .map((f) => `${f.key}: ${f.label}`)
    .join("; ");
  const paintList = input.paints.map((p) => [p.brand, p.code, p.name].filter(Boolean).join(" ") + ` ${p.hex}`).join("; ");
  const context = [
    `Current scene:\n${describeScene(scene, input.paints)}`,
    `Selected object: ${input.selectedId ?? "none"}`,
    `Fixture library keys: ${library}`,
    `${accentFor(scene.room.type).label} options: ${accentFor(scene.room.type).options.map((o) => o.l).join(", ")}`,
    `Paint list: ${paintList}`,
  ].join("\n\n");

  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [
    ...input.history.slice(-12).map((t) => ({ role: t.role, content: t.text })),
    { role: "user", content: `<studio_context>\n${context}\n</studio_context>\n\n${input.message}` },
  ];
  // The API requires the conversation to start with a user turn.
  while (messages.length && messages[0].role !== "user") messages.shift();

  try {
    const final = await anthropic.beta.messages.toolRunner({
      model: ANTHROPIC_MODEL,
      max_tokens: 4000,
      max_iterations: 10,
      thinking: { type: "adaptive" },
      output_config: { effort: "low" },
      system: SYSTEM,
      tools,
      messages,
    });
    if (final.stop_reason === "refusal") throw new AIRequestError("The assistant declined that request.", 422);
    const reply = final.content
      .filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join(" ")
      .trim();
    return {
      reply: reply || (changes.length ? changes.join(" ") : "Done."),
      scene,
      changes,
      model: final.model,
      usage: { input: final.usage.input_tokens, output: final.usage.output_tokens },
    };
  } catch (err) {
    if (err instanceof AIRequestError) throw err;
    if (err instanceof Anthropic.AuthenticationError) throw new AIRequestError("The Anthropic API key was rejected.", 500);
    if (err instanceof Anthropic.RateLimitError) throw new AIRequestError("The assistant is busy right now. Try again in a moment.", 429);
    if (err instanceof Anthropic.APIError) throw new AIRequestError(`Anthropic API error (${err.status}): ${err.message}`);
    throw err;
  }
}
