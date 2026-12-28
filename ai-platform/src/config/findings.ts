/** The fictional company behind every example on the site. */
export const sampleBusiness = "Alder & Pine Remodeling";
export const sampleNote = `${sampleBusiness} is a fictional company. Every name and figure is a sample.`;

export const sources = ["Email", "Estimates", "Accounting", "Advertising", "Public web"] as const;
/** Records drawn per source in the hero. */
export const RECORDS = 46;

export type Confidence = "Verified" | "Likely";
export type Finding = {
  id: string;
  title: string;
  short: string;
  confidence: Confidence;
  happened: string;
  matters: string;
  unknown: string;
  action: string;
  /** [source, record] pairs, drawn as evidence in the hero. */
  evidence: [number, number][];
};

export const findings: Finding[] = [
  {
    id: "estimates",
    title: "Eleven estimates went quiet",
    short: "Nobody has written to these homeowners in over ten days.",
    confidence: "Verified",
    happened: "11 estimates sent since October have no reply and no follow-up.",
    matters: "Three of them match the kind of job that earns you the most.",
    unknown: "Whether any of them have already hired someone else.",
    action: "Reopen the best three",
    evidence: [[0, 9], [0, 21], [0, 34], [1, 7], [1, 18], [1, 30], [2, 25]],
  },
  {
    id: "ads",
    title: "Ad spending rose. Inquiries didn't.",
    short: "One campaign takes most of the budget and brings the wrong jobs.",
    confidence: "Verified",
    happened: "Spending went from $1,800 to $2,600 a month. Inquiries stayed at 14.",
    matters: "The “handyman” campaign brings small repairs you turn down.",
    unknown: "Phone calls aren't tracked, so some inquiries may be missing.",
    action: "Review the campaign",
    evidence: [[0, 14], [0, 27], [2, 12], [3, 10], [3, 20], [3, 31], [3, 38]],
  },
  {
    id: "retention",
    title: "Past clients aren't coming back",
    short: "Most said they would do another room. Nobody has asked.",
    confidence: "Likely",
    happened: "9 past clients mentioned a second project in writing. 1 has started.",
    matters: "They already trust you, and there is no lead to pay for.",
    unknown: "What was said in person or by phone.",
    action: "Write to past clients",
    evidence: [[0, 4], [0, 17], [0, 40], [1, 24], [2, 8], [2, 33]],
  },
  {
    id: "competitor",
    title: "A rival now sells fixed-price bathrooms",
    short: "Their page appeared three weeks ago. Two clients have mentioned it.",
    confidence: "Likely",
    happened: "A local firm published fixed prices for three bathroom sizes.",
    matters: "Bathrooms are a third of your estimates, and two clients asked about it.",
    unknown: "Whether anyone is buying it, or what it leaves out.",
    action: "Prepare a response",
    evidence: [[0, 37], [0, 43], [1, 38], [4, 15], [4, 28]],
  },
  {
    id: "costs",
    title: "Three costs deserve a second look",
    short: "Two tools do the same job, and disposal fees have doubled.",
    confidence: "Verified",
    happened: "You pay for two scheduling tools. Disposal went from $310 to $640 a job.",
    matters: "The fees come straight out of margin on jobs already quoted.",
    unknown: "Whether both tools are really in use.",
    action: "Review the costs",
    evidence: [[2, 4], [2, 17], [2, 29], [2, 41], [0, 31]],
  },
];
