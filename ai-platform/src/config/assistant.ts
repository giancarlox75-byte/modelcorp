/** Limits for the website assistant, shared by the server and the pages that explain it. */
export const ASSIST_LENGTH = 1500;
export const ASSIST_MESSAGES = 40;
export const ASSIST_KEEP_DAYS = 180;
export const timings = { now: "Ready now", soon: "Soon", looking: "Just looking", "": "" } as const;
export type Timing = keyof typeof timings;

/** Black or white, whichever reads better on a colour. */
export function inkOn(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#ffffff";
}
