import "server-only";
import { AIRequestError } from "../errors";
import type { ImageEditor } from "./index";

const MODEL = process.env.OPENAI_IMAGE_MODEL || "gpt-image-1";

/** OpenAI Images "edits" endpoint (supports full-image edits and masked inpainting). */
export const openaiImageEditor: ImageEditor = {
  name: "openai",
  model: MODEL,
  async edit({ image, imageMime, mask, prompt }) {
    const form = new FormData();
    form.append("model", MODEL);
    form.append("prompt", prompt);
    form.append("image", new Blob([new Uint8Array(image)], { type: imageMime }), `room.${imageMime.split("/")[1] ?? "png"}`);
    if (mask) form.append("mask", new Blob([new Uint8Array(mask)], { type: "image/png" }), "mask.png");
    form.append("size", "auto");
    form.append("n", "1");

    const res = await fetch("https://api.openai.com/v1/images/edits", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: form,
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new AIRequestError(`Image provider error (${res.status}): ${body.slice(0, 300)}`, res.status === 429 ? 429 : 502);
    }
    const json = (await res.json()) as { data?: { b64_json?: string }[] };
    const b64 = json.data?.[0]?.b64_json;
    if (!b64) throw new AIRequestError("Image provider returned no image.");
    return { image: Buffer.from(b64, "base64"), mime: "image/png", provider: "openai", model: MODEL };
  },
};
