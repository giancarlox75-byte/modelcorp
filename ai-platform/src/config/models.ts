import type { PlanId } from "./plans";

/** The AI models a customer can choose. Prices are in lib/platform/models.ts; a model needs both. */
export type AiModel = {
  id: string;
  name: string;
  maker: string;
  line: string;
  good: string;
  /** Credits for the same work, compared with Claude Opus. Follows the makers' list prices. */
  credits: string;
  /** Plans that can choose it. Missing means every plan. */
  plans?: PlanId[];
};

export const AUTO = "auto";

export const aiModels: AiModel[] = [
  { id: "claude-fable-5-2", name: "Claude Fable 5.2", maker: "Anthropic", line: "For the hardest problems.", good: "Big decisions, deep research, long and tangled projects", credits: "Twice the credits of Opus", plans: ["pro", "business"] },
  { id: "claude-opus-5-6", name: "Claude Opus 5.6", maker: "Anthropic", line: "Your all-round expert.", good: "Business plans, analysis, work across several apps", credits: "Our usual choice" },
  { id: "claude-sonnet-5-6", name: "Claude Sonnet 5.6", maker: "Anthropic", line: "Great work for half the credits.", good: "Emails, proposals, marketing, everyday research", credits: "Half the credits of Opus" },
  { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", maker: "Anthropic", line: "Small jobs, tiny cost.", good: "Short questions, rewrites, quick summaries", credits: "The fewest credits" },
];

/** Built in, but switched off until their API keys are added. Move one to `aiModels` when it opens. */
export const nextModels: Pick<AiModel, "name" | "maker" | "line">[] = [
  { name: "GPT", maker: "OpenAI", line: "The models behind ChatGPT." },
  { name: "Gemini", maker: "Google", line: "Google's own models." },
];

const KEY = "mc-model";
export const pickedModel = () => {
  try {
    return localStorage.getItem(KEY) || AUTO;
  } catch {
    return AUTO;
  }
};
export const pickModel = (id: string) => {
  try {
    localStorage.setItem(KEY, id);
    dispatchEvent(new Event(KEY));
  } catch {}
};
export const onPick = (f: () => void) => {
  addEventListener(KEY, f);
  return () => removeEventListener(KEY, f);
};
