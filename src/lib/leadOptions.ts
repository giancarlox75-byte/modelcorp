/** Room options offered on the public booking form; values match leads.room_type. */
export const ROOM_OPTIONS = [
  { v: "bathroom", l: "Bathroom" },
  { v: "kitchen", l: "Kitchen" },
  { v: "basement", l: "Basement" },
  { v: "living_room", l: "Living room" },
  { v: "bedroom", l: "Bedroom" },
  { v: "whole_home", l: "Whole home" },
  { v: "multiple", l: "More than one room" },
  { v: "other", l: "Something else" },
] as const;

export const TIMELINE_OPTIONS = [
  { v: "asap", l: "As soon as possible" },
  { v: "1_3", l: "In 1–3 months" },
  { v: "3_6", l: "In 3–6 months" },
  { v: "later", l: "Later than 6 months" },
  { v: "unsure", l: "Not sure yet" },
] as const;

export const BUDGET_OPTIONS = [
  { v: "under_15", l: "Under $15k" },
  { v: "15_30", l: "$15k – $30k" },
  { v: "30_50", l: "$30k – $50k" },
  { v: "50_100", l: "$50k – $100k" },
  { v: "over_100", l: "Over $100k" },
  { v: "unsure", l: "Not sure yet" },
] as const;

export const FINANCING_OPTIONS = [
  { v: "yes", l: "Yes" },
  { v: "maybe", l: "Maybe" },
  { v: "no", l: "No" },
] as const;

export const labelOf = (opts: readonly { v: string; l: string }[], v: string | null | undefined) => opts.find((o) => o.v === v)?.l ?? null;

/** What a visitor is asking for; values match leads.inquiry. */
export const INQUIRY_OPTIONS = [
  { v: "remodel", l: "Remodeling" },
  { v: "smartliving", l: "SmartLiving smart home" },
  { v: "assessment", l: "Home Intelligence Assessment" },
  { v: "general", l: "Not sure yet" },
] as const;

export const HOME_AGE_OPTIONS = [
  { v: "under_10", l: "Under 10 years" },
  { v: "10_25", l: "10–25 years" },
  { v: "25_50", l: "25–50 years" },
  { v: "over_50", l: "Over 50 years" },
  { v: "unsure", l: "Not sure" },
] as const;
