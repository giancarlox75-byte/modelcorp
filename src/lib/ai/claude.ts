import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { ANTHROPIC_MODEL, integrations } from "@/lib/config";
import { RoomAnalysisSchema, type RoomAnalysis } from "./schemas";
import { AIRequestError, NotConfiguredError } from "./errors";

let client: Anthropic | null = null;
function getClient() {
  if (!integrations.anthropic()) throw new NotConfiguredError("Anthropic (Claude)", ["ANTHROPIC_API_KEY"]);
  client ??= new Anthropic();
  return client;
}

const ANALYSIS_SYSTEM = `You are a senior residential remodeling designer reviewing a homeowner's photograph.
Report only what is visible. Identify the room type, surfaces, openings, fixtures, cabinetry, lighting and furniture, with materials where they can be identified.

Dimensions: estimate only when the photo contains a reliable reference (a standard door, vanity, toilet, tile module). State the reference in "basis". If there is no reliable reference, return null for that dimension, set confidence to 0, and list it under missing_measurements. Never invent precision.

Recommendations: practical improvements that respect the budget and preferences given. For each, state whether it affects plumbing, electrical or structural work. Do not make structural or building-code determinations; say a licensed professional must verify anything that could involve them.

Design concepts: propose up to three distinct directions. Each redesign_prompt must instruct an image editor to keep the existing room geometry, camera angle, windows, doors and walls in place unless the homeowner asked to change them.`;

export interface AnalysisContext {
  roomType?: string | null;
  budget?: string | null;
  description?: string | null;
  knownDimensions?: string | null;
}

export async function analyzeRoomPhoto(
  image: { base64: string; mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif" },
  ctx: AnalysisContext
): Promise<{ analysis: RoomAnalysis; model: string; usage: { input: number; output: number } }> {
  const anthropic = getClient();
  const context = [
    ctx.roomType && `Homeowner says this is a: ${ctx.roomType}`,
    ctx.budget && `Budget: ${ctx.budget}`,
    ctx.knownDimensions && `Measurements already provided: ${ctx.knownDimensions}`,
    ctx.description && `What they want changed: ${ctx.description}`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const response = await anthropic.beta.messages.parse({
      model: ANTHROPIC_MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: ANALYSIS_SYSTEM,
      output_config: { effort: "medium", format: betaZodOutputFormat(RoomAnalysisSchema) },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: image.mediaType, data: image.base64 } },
            { type: "text", text: `Analyze this room for a remodel.\n\n${context || "No additional context provided."}` },
          ],
        },
      ],
    });

    if (response.stop_reason === "refusal") throw new AIRequestError("The model declined to analyze this image.", 422);
    if (response.stop_reason === "max_tokens") throw new AIRequestError("Analysis was cut off before it finished. Please retry.");
    if (!response.parsed_output) throw new AIRequestError("The analysis response could not be parsed.");

    return {
      analysis: response.parsed_output,
      model: response.model,
      usage: { input: response.usage.input_tokens, output: response.usage.output_tokens },
    };
  } catch (err) {
    if (err instanceof AIRequestError) throw err;
    if (err instanceof Anthropic.AuthenticationError) throw new AIRequestError("The Anthropic API key was rejected.", 500);
    if (err instanceof Anthropic.RateLimitError) throw new AIRequestError("AI analysis is rate limited right now. Try again shortly.", 429);
    if (err instanceof Anthropic.APIError) throw new AIRequestError(`Anthropic API error (${err.status}): ${err.message}`);
    throw err;
  }
}
