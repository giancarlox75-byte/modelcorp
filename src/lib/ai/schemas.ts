import { z } from "zod";

/**
 * Structured result of AI room analysis. Every dimension carries the basis
 * it was estimated from; when there is no reliable reference in the photo,
 * the model must return null and list the measurement in `missing_measurements`.
 */
export const RoomAnalysisSchema = z.object({
  room_type: z.enum(["bathroom", "kitchen", "living_room", "bedroom", "basement", "other"]),
  room_type_confidence: z.number().describe("0 to 1"),
  summary: z.string().describe("Two or three sentences describing the room as it is today."),
  elements: z.array(
    z.object({
      category: z.enum(["wall", "floor", "ceiling", "window", "door", "fixture", "cabinetry", "countertop", "lighting", "furniture", "other"]),
      name: z.string().describe("e.g. 'alcove bathtub', 'single vanity', 'casement window'"),
      material: z.string().nullable().describe("Visible material if identifiable, else null"),
      condition: z.enum(["good", "worn", "damaged", "unknown"]),
      notes: z.string().nullable(),
    })
  ),
  dimensions: z.object({
    width_m: z.number().nullable(),
    depth_m: z.number().nullable(),
    ceiling_height_m: z.number().nullable(),
    basis: z.string().nullable().describe("The reference objects used (e.g. standard 30-inch vanity, 80-inch door). Null if no estimate."),
    confidence: z.number().describe("0 to 1; 0 when no estimate is given"),
  }),
  missing_measurements: z.array(z.string()).describe("Measurements the homeowner should take by hand."),
  constraints: z.array(z.string()).describe("Observed constraints: plumbing wall location, window placement, sloped ceiling, etc."),
  recommendations: z.array(
    z.object({
      title: z.string(),
      what: z.string(),
      why: z.string(),
      affects: z.array(z.enum(["plumbing", "electrical", "structural", "none"])),
      budget_level: z.enum(["budget", "standard", "premium"]),
    })
  ),
  design_concepts: z.array(
    z.object({
      name: z.string(),
      style: z.string(),
      description: z.string(),
      redesign_prompt: z.string().describe("A precise instruction for an image editor that preserves room geometry, camera perspective, windows and doors."),
    })
  ),
});

export type RoomAnalysis = z.infer<typeof RoomAnalysisSchema>;
