import "server-only";
import { NotConfiguredError } from "../errors";
import { openaiImageEditor } from "./openai";

/**
 * Image-editing adapter. Claude reads images but does not produce them, so
 * photo redesign goes through a separate provider behind this interface.
 * Add providers (Replicate, Stability, fal, Google) by implementing it.
 */
export interface ImageEditRequest {
  image: Buffer;
  imageMime: string;
  /** PNG where fully transparent pixels mark the region to edit. Omit to edit the whole image. */
  mask?: Buffer;
  prompt: string;
}

export interface ImageEditResult {
  image: Buffer;
  mime: string;
  provider: string;
  model: string;
}

export interface ImageEditor {
  name: string;
  model: string;
  edit(req: ImageEditRequest): Promise<ImageEditResult>;
}

export function getImageEditor(): ImageEditor {
  const provider = process.env.IMAGE_PROVIDER ?? "openai";
  switch (provider) {
    case "openai":
      if (!process.env.OPENAI_API_KEY) throw new NotConfiguredError("Image editing (OpenAI)", ["OPENAI_API_KEY"]);
      return openaiImageEditor;
    default:
      throw new NotConfiguredError(`Image provider "${provider}"`, ["IMAGE_PROVIDER"]);
  }
}

/** Wraps the user's instruction so edits preserve the room's structure. */
export function preservationPrompt(instruction: string, masked: boolean) {
  return [
    "Photorealistic interior remodel of the SAME room in this photograph.",
    "Keep the exact camera position, lens, perspective and framing.",
    "Keep walls, ceiling, windows, doors and room proportions exactly where they are unless the instruction explicitly changes them.",
    masked ? "Only change the masked region; leave everything else pixel-identical." : "",
    "Realistic materials, accurate scale, natural lighting consistent with the original.",
    `Instruction: ${instruction}`,
  ]
    .filter(Boolean)
    .join(" ");
}
