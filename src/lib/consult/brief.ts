import { z } from "zod";

/**
 * The design brief: what the homeowner wants. Captured at the consultation
 * table (or by the homeowner on their own) and stored in projects.brief.
 * It drives the AI concept prompts and, later, the proposal scope.
 */

export const STYLES = [
  { k: "modern", l: "Modern", prompt: "modern" },
  { k: "spa", l: "Spa / hotel", prompt: "luxury hotel spa" },
  { k: "transitional", l: "Transitional", prompt: "transitional" },
  { k: "farmhouse", l: "Modern farmhouse", prompt: "modern farmhouse" },
  { k: "minimal", l: "Minimal", prompt: "minimalist" },
  { k: "traditional", l: "Classic", prompt: "classic traditional" },
  { k: "coastal", l: "Coastal", prompt: "light coastal" },
  { k: "industrial", l: "Industrial", prompt: "industrial" },
  { k: "midcentury", l: "Mid-century", prompt: "mid-century modern" },
] as const;

export const CHANGES = [
  { k: "tub_to_shower", l: "Tub → walk-in shower", prompt: "replace the bathtub with a frameless walk-in shower" },
  { k: "new_shower", l: "New shower", prompt: "a new tiled shower with a glass enclosure" },
  { k: "freestanding_tub", l: "Freestanding tub", prompt: "a freestanding soaking tub" },
  { k: "double_vanity", l: "Double vanity", prompt: "a double vanity with two sinks" },
  { k: "new_vanity", l: "New vanity", prompt: "a new vanity and countertop" },
  { k: "new_floor", l: "New flooring", prompt: "new floor tile" },
  { k: "new_wall_tile", l: "New wall tile", prompt: "new wall tile" },
  { k: "new_lighting", l: "Better lighting", prompt: "new lighting fixtures and a lit mirror" },
  { k: "heated_floor", l: "Heated floor", prompt: "" },
  { k: "more_storage", l: "More storage", prompt: "more built-in storage" },
  { k: "new_toilet", l: "New toilet", prompt: "a new modern toilet" },
  { k: "accessibility", l: "Accessibility / aging in place", prompt: "a curbless shower with grab bars and a bench" },
  { k: "layout_change", l: "Change the layout", prompt: "" },
  { k: "cosmetic", l: "Cosmetic refresh only", prompt: "keep the layout and fixtures in place, refresh finishes only" },
] as const;

export const FINISHES = [
  { k: "any", l: "No preference", prompt: "" },
  { k: "chrome", l: "Chrome", prompt: "polished chrome fixtures" },
  { k: "nickel", l: "Brushed nickel", prompt: "brushed nickel fixtures" },
  { k: "black", l: "Matte black", prompt: "matte black fixtures" },
  { k: "gold", l: "Brushed gold", prompt: "brushed gold fixtures" },
  { k: "bronze", l: "Bronze", prompt: "oil-rubbed bronze fixtures" },
] as const;

export const PALETTES = [
  { k: "light", l: "Light & bright", prompt: "a light, bright palette" },
  { k: "warm", l: "Warm & natural", prompt: "warm natural wood and stone tones" },
  { k: "contrast", l: "Black & white", prompt: "a high-contrast black and white palette" },
  { k: "dark", l: "Dark & moody", prompt: "a dark, moody palette" },
  { k: "color", l: "A pop of color", prompt: "one bold accent color" },
] as const;

export const TIMELINES = [
  { k: "asap", l: "As soon as possible" },
  { k: "1_3", l: "1–3 months" },
  { k: "3_6", l: "3–6 months" },
  { k: "later", l: "6+ months" },
  { k: "unsure", l: "Not sure yet" },
] as const;

const keys = <T extends readonly { k: string }[]>(a: T) => a.map((x) => x.k) as [T[number]["k"], ...T[number]["k"][]];

export const BriefSchema = z.object({
  styles: z.array(z.enum(keys(STYLES))).max(3).default([]),
  changes: z.array(z.enum(keys(CHANGES))).max(CHANGES.length).default([]),
  finish: z.enum(keys(FINISHES)).optional(),
  palette: z.enum(keys(PALETTES)).optional(),
  keep: z.string().trim().max(500).optional(),
  timeline: z.enum(keys(TIMELINES)).optional(),
  notes: z.string().trim().max(4000).optional(),
});
export type Brief = z.infer<typeof BriefSchema>;

export const EMPTY_BRIEF: Brief = { styles: [], changes: [] };

/** Read a stored brief leniently: unknown keys or bad values are dropped, not fatal. */
export function readBrief(v: unknown): Brief {
  const r = BriefSchema.safeParse(v ?? {});
  if (r.success) return r.data;
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const pick = <T,>(schema: z.ZodType<T>, x: unknown): T | undefined => {
    const p = schema.safeParse(x);
    return p.success ? p.data : undefined;
  };
  return {
    styles: (Array.isArray(o.styles) ? o.styles : []).filter((s) => STYLES.some((x) => x.k === s)).slice(0, 3) as Brief["styles"],
    changes: (Array.isArray(o.changes) ? o.changes : []).filter((s) => CHANGES.some((x) => x.k === s)) as Brief["changes"],
    finish: pick(BriefSchema.shape.finish, o.finish),
    palette: pick(BriefSchema.shape.palette, o.palette),
    keep: pick(BriefSchema.shape.keep, o.keep),
    timeline: pick(BriefSchema.shape.timeline, o.timeline),
    notes: pick(BriefSchema.shape.notes, o.notes),
  };
}

export const briefIsEmpty = (b: Brief) => !b.styles.length && !b.changes.length && !b.finish && !b.palette && !b.keep && !b.timeline && !b.notes;

const label = <T extends readonly { k: string; l: string }[]>(a: T, k?: string) => a.find((x) => x.k === k)?.l;

/** One-line human summary, e.g. "Spa / hotel · Tub → walk-in shower, Double vanity · Matte black". */
export function briefSummary(b: Brief): string {
  return [
    b.styles.map((s) => label(STYLES, s)).join(", "),
    b.changes.map((c) => label(CHANGES, c)).join(", "),
    b.finish && b.finish !== "any" ? label(FINISHES, b.finish) : "",
    label(PALETTES, b.palette) ?? "",
  ]
    .filter(Boolean)
    .join(" · ");
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Turn the brief into redesign prompts for the AI concept step.
 * The first prompt follows the brief exactly; the others vary the style so
 * the homeowner sees a range. Returns [] when there's nothing to go on.
 */
export function conceptPrompts(b: Brief, room = "bathroom"): { label: string; prompt: string }[] {
  if (briefIsEmpty(b)) return [];
  const changes = b.changes.map((c) => CHANGES.find((x) => x.k === c)?.prompt).filter(Boolean) as string[];
  const finish = FINISHES.find((x) => x.k === b.finish)?.prompt ?? "";
  const palette = PALETTES.find((x) => x.k === b.palette)?.prompt ?? "";
  const keep = b.keep ? `Keep ${b.keep.replace(/^keep\s+/i, "").replace(/[.\s]+$/, "")}.` : "";
  const build = (style: string) =>
    [
      `A ${style} ${room}.`,
      changes.length ? `${cap(changes.join(", "))}.` : "",
      [finish, palette].filter(Boolean).length ? `${cap([finish, palette].filter(Boolean).join(", "))}.` : "",
      keep,
      "Keep the room's walls, window and door positions and the camera perspective.",
    ]
      .filter(Boolean)
      .join(" ");

  const chosen = b.styles.map((s) => STYLES.find((x) => x.k === s)!).filter(Boolean);
  const out: { label: string; prompt: string }[] = (chosen.length ? chosen : [STYLES[0]]).map((s) => ({ label: s.l as string, prompt: build(s.prompt) }));
  // Offer contrasting directions until there are three.
  for (const alt of STYLES) {
    if (out.length >= 3) break;
    if (out.some((o) => o.label === alt.l || o.label.startsWith(`${alt.l} `))) continue;
    out.push({ label: `${alt.l} (alternative)`, prompt: build(alt.prompt) });
  }
  return out.slice(0, 3);
}
