/** The fictional company behind every example on the site. */
export const sampleBusiness = "Alder & Pine";
export const sampleNote = `${sampleBusiness} is a fictional furniture maker. Every name and figure is a sample.`;

export const sources = ["Email", "Calendar", "Payments", "Notes", "Public web"] as const;
/** Records drawn per source. */
export const RECORDS = 46;

export type Finding = {
  id: string;
  title: string;
  short: string;
  confidence: "Verified" | "Likely";
  happened: string;
  matters: string;
  unknown: string;
  /** [source, record] pairs, drawn as evidence. */
  evidence: [number, number][];
};

export const findings: Finding[] = [
  {
    id: "quotes",
    title: "Eleven quotes went quiet",
    short: "Nobody has written to these customers in over ten days.",
    confidence: "Verified",
    happened: "11 quotes sent since October have no reply and no follow-up.",
    matters: "Three of them are for the tables that earn you the most.",
    unknown: "Whether any of them have already bought elsewhere.",
    evidence: [[0, 9], [0, 21], [0, 34], [1, 7], [1, 18], [3, 30], [2, 25]],
  },
  {
    id: "invoices",
    title: "Four invoices are late",
    short: "Two of the customers have never had a reminder.",
    confidence: "Verified",
    happened: "Four invoices, $6,300 in all, are more than 30 days late.",
    matters: "It would cover next month's timber order.",
    unknown: "Whether anyone agreed to wait, in person or by phone.",
    evidence: [[0, 14], [0, 27], [2, 10], [2, 20], [2, 31], [2, 38]],
  },
  {
    id: "retention",
    title: "Past customers aren't coming back",
    short: "Several asked about a second piece. Nobody wrote back.",
    confidence: "Likely",
    happened: "Six customers mentioned another piece in writing. One has ordered.",
    matters: "They already trust you, and you don't have to pay to reach them.",
    unknown: "What was said in person or by phone.",
    evidence: [[0, 4], [0, 17], [0, 40], [3, 24], [2, 8], [2, 33]],
  },
  {
    id: "competitor",
    title: "A rival now sells at fixed prices",
    short: "Their page appeared three weeks ago. Two customers mentioned it.",
    confidence: "Likely",
    happened: "A local maker published fixed prices for three table sizes.",
    matters: "Tables are half of your quotes, and two customers asked about it.",
    unknown: "Whether anyone is buying, or what the price leaves out.",
    evidence: [[0, 37], [0, 43], [3, 38], [4, 15], [4, 28]],
  },
  {
    id: "costs",
    title: "Two subscriptions do one job",
    short: "And delivery has nearly doubled since the spring.",
    confidence: "Verified",
    happened: "You pay for two scheduling tools. Delivery went from $90 to $170 an order.",
    matters: "Both come straight out of what each order earns.",
    unknown: "Whether both tools are really in use.",
    evidence: [[2, 4], [2, 17], [2, 29], [2, 41], [0, 31]],
  },
];
