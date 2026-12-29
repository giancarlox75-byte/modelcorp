/** What both people get when an invited friend buys a plan. Each costs you up to CREDITS x MONTHS US cents of AI work. */
export const INVITE_CREDITS = 200;
export const INVITE_MONTHS = 3;
export const INVITE_COOKIE = "mc-invite";
export const PLAN_COOKIE = "mc-plan";

export const everyOptions = ["week", "two weeks", "month", "quarter", "year"] as const;
export type Every = (typeof everyOptions)[number];
