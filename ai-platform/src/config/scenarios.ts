/** Scripted content for the interactive demo. Nothing here calls a model or an outside service. */
export type Task = { label: string; s: number; e: number; active?: string };
export type Lane = { agent: string; tasks: Task[] };
/** from lane, from task, to lane, to task */
export type Link = [number, number, number, number];
export type Plan = { lanes: Lane[]; links: Link[] };

export type Output = { at: number; from: string; title: string } & (
  | { kind: "table"; cols: string[]; rows: string[][]; note?: string }
  | { kind: "doc"; parts: [string, string][] }
);

export type Scenario = {
  /** Matches a finding id. */
  id: string;
  plan: Plan;
  approval: { title: string; detail: string; yes: string; no: string };
  outputs: Output[];
  /** What the sample shows 30 days after approval. One of these fails on purpose. */
  result: { verdict: "It worked" | "Partly worked" | "It didn't work"; expected: string; happened: string; next: string };
  declined: string;
};

export const APPROVAL_AT = 0.8;

const lead: Lane = { agent: "ModelCorp", tasks: [{ label: "Plan", s: 0, e: 0.09, active: "Planning" }, { label: "Act and watch", s: 0.84, e: 1, active: "Acting on your yes" }] };

export const scenarios: Scenario[] = [
  {
    id: "estimates",
    plan: {
      lanes: [
        lead,
        { agent: "Business Analyst", tasks: [{ label: "Read the threads", s: 0.12, e: 0.34 }] },
        { agent: "Financial Analyst", tasks: [{ label: "Check margins", s: 0.2, e: 0.44 }] },
        { agent: "Sales", tasks: [{ label: "Pick three", s: 0.48, e: 0.6 }, { label: "Draft notes", s: 0.63, e: 0.78 }] },
      ],
      links: [[0, 0, 1, 0], [1, 0, 3, 0], [2, 0, 3, 0], [3, 1, 0, 1]],
    },
    approval: { title: "Send these three emails?", detail: "They go from your own address, one at a time. You can edit every word first.", yes: "Approve sending", no: "Keep as drafts" },
    outputs: [
      { at: 0.34, from: "Business Analyst", title: "Quiet estimates", kind: "table", cols: ["Client", "Job", "Last word"], rows: [["Ortiz", "Kitchen", "“Checking with my sister”"], ["Bell", "Primary bath", "Asked about start dates"], ["Tran", "Basement", "No reply to the estimate"]], note: "3 of 11 shown." },
      { at: 0.44, from: "Financial Analyst", title: "Margin check", kind: "table", cols: ["Job type", "Usual gross margin", "Worth chasing"], rows: [["Kitchen", "34%", "Yes"], ["Primary bath", "31%", "Yes"], ["Basement", "19%", "Only at a new price"]] },
      { at: 0.6, from: "Sales", title: "Who to write to", kind: "doc", parts: [["1. Ortiz", "Good margin, and the decision was waiting on one person."], ["2. Bell", "She asked when you could start. Nobody answered."], ["3. Marsh", "Liked the design, worried about dust. You have an answer."]] },
      { at: 0.78, from: "Sales", title: "Note to Ms. Bell", kind: "doc", parts: [["Subject", "Your start date"], ["Body", "You asked in October when we could begin, and I never gave you a proper answer. I'm sorry. We have a crew free from March 9. Would you like me to hold it for a week while you decide?"]] },
    ],
    result: { verdict: "It worked", expected: "One conversation reopened.", happened: "Two replied. Ms. Bell booked a March start.", next: "Follow up on every estimate at day four." },
    declined: "Three notes are waiting in your drafts. Nothing was sent.",
  },
  {
    id: "ads",
    plan: {
      lanes: [
        lead,
        { agent: "Marketing", tasks: [{ label: "Split by campaign", s: 0.12, e: 0.34 }, { label: "Rewrite the ad", s: 0.6, e: 0.78 }] },
        { agent: "Business Analyst", tasks: [{ label: "Match to jobs", s: 0.38, e: 0.56 }] },
        { agent: "Financial Analyst", tasks: [{ label: "Cost per good job", s: 0.4, e: 0.66 }] },
      ],
      links: [[0, 0, 1, 0], [1, 0, 2, 0], [1, 0, 3, 0], [2, 0, 1, 1], [1, 1, 0, 1]],
    },
    approval: { title: "Pause the “handyman” campaign?", detail: "Its $900 a month would stay unspent until you decide where it goes.", yes: "Approve the pause", no: "Leave it running" },
    outputs: [
      { at: 0.34, from: "Marketing", title: "Spending by campaign", kind: "table", cols: ["Campaign", "A month", "Inquiries"], rows: [["Handyman", "$900", "8"], ["Kitchens", "$1,100", "4"], ["Your name", "$600", "2"]] },
      { at: 0.56, from: "Business Analyst", title: "What they became", kind: "table", cols: ["Campaign", "Estimates", "Jobs"], rows: [["Handyman", "1", "0"], ["Kitchens", "3", "1"], ["Your name", "2", "1"]], note: "Last 60 days. Phone inquiries aren't tracked." },
      { at: 0.66, from: "Financial Analyst", title: "What that means", kind: "doc", parts: [["In short", "The kitchens campaign costs more per inquiry and far less per job."], ["Careful", "Two jobs is a small number. Treat this as a direction, not proof."]] },
      { at: 0.78, from: "Marketing", title: "New ad copy", kind: "doc", parts: [["Headline", "Kitchens, start to finish"], ["Text", "One crew, one price, one person to call. See three we finished this year."], ["Leaves out", "Small repairs. We'd rather say so than waste your call."]] },
    ],
    result: { verdict: "Partly worked", expected: "Same number of good inquiries for less money.", happened: "$900 saved. Good inquiries held at 4, but calls went down.", next: "Track phone calls before changing anything else." },
    declined: "The campaign keeps running. ModelCorp will check it again next month.",
  },
  {
    id: "retention",
    plan: {
      lanes: [
        lead,
        { agent: "Business Analyst", tasks: [{ label: "Find what they said", s: 0.12, e: 0.38 }] },
        { agent: "Customer Relationships", tasks: [{ label: "Choose who", s: 0.42, e: 0.58 }] },
        { agent: "Sales", tasks: [{ label: "Draft notes", s: 0.62, e: 0.78 }] },
      ],
      links: [[0, 0, 1, 0], [1, 0, 2, 0], [2, 0, 3, 0], [3, 0, 0, 1]],
    },
    approval: { title: "Write to five past clients?", detail: "Each note mentions something they told you. No offer, no discount.", yes: "Approve sending", no: "Not right now" },
    outputs: [
      { at: 0.38, from: "Business Analyst", title: "In their words", kind: "table", cols: ["Client", "Finished", "What they said"], rows: [["Okafor", "14 months ago", "“Bathroom next, when we recover”"], ["Lindqvist", "11 months ago", "“Let's talk about the porch”"], ["Reyes", "2 years ago", "“You'll hear from us”"]] },
      { at: 0.58, from: "Customer Relationships", title: "Who, and why now", kind: "doc", parts: [["Write to", "Okafor, Lindqvist, Reyes and two more."], ["Leave out", "Hart. The warranty repair is still open, so fix that first."]] },
      { at: 0.78, from: "Sales", title: "Note to the Okafors", kind: "doc", parts: [["Subject", "How's the kitchen?"], ["Body", "It's been a year since we finished. Is the soft-close on the corner drawer behaving? You mentioned the bathroom might be next. If that's still on your mind, I'd be glad to come and take a look."]] },
    ],
    result: { verdict: "It worked", expected: "One visit booked.", happened: "Four replied and two asked for a visit.", next: "Write to every client on the anniversary of their project." },
    declined: "Nothing was sent. The list is saved for when you want it.",
  },
  {
    id: "competitor",
    plan: {
      lanes: [
        lead,
        { agent: "Competitor Intelligence", tasks: [{ label: "Read the offer", s: 0.12, e: 0.32 }] },
        { agent: "Financial Analyst", tasks: [{ label: "Could you match it?", s: 0.36, e: 0.58 }] },
        { agent: "Marketing", tasks: [{ label: "Draft a reply", s: 0.62, e: 0.78 }] },
      ],
      links: [[0, 0, 1, 0], [1, 0, 2, 0], [2, 0, 3, 0], [3, 0, 0, 1]],
    },
    approval: { title: "Publish a price guide?", detail: "A new page on your website. It would show price ranges in public for the first time.", yes: "Approve publishing", no: "Keep it private" },
    outputs: [
      { at: 0.32, from: "Competitor Intelligence", title: "What they offer", kind: "table", cols: ["Size", "Their price", "Leaves out"], rows: [["Small", "$14,900", "Moving any plumbing"], ["Medium", "$21,900", "Tile over $6 a square foot"], ["Large", "$29,900", "Permits"]], note: "From their public page, read December 4." },
      { at: 0.58, from: "Financial Analyst", title: "Should you match it?", kind: "doc", parts: [["Answer", "No. Your average bathroom would lose its margin at that price."], ["But", "Half of your clients end up paying for what they leave out."]] },
      { at: 0.78, from: "Marketing", title: "Price guide draft", kind: "doc", parts: [["Title", "What a bathroom really costs"], ["Opening", "Most people find out about permits, plumbing and tile after they've signed. Here is everything, with our usual range for each."]] },
    ],
    result: { verdict: "It didn't work", expected: "More bathroom inquiries within a month.", happened: "The page was read 40 times. Nobody wrote in because of it.", next: "Stop promoting it. Hand it to clients at the estimate instead." },
    declined: "The guide stays private. ModelCorp will keep an eye on their offer.",
  },
  {
    id: "costs",
    plan: {
      lanes: [
        lead,
        { agent: "Financial Analyst", tasks: [{ label: "Trace the increase", s: 0.12, e: 0.4 }] },
        { agent: "Operations", tasks: [{ label: "Check what's in use", s: 0.24, e: 0.54 }] },
        { agent: "Administration", tasks: [{ label: "Prepare changes", s: 0.58, e: 0.78 }] },
      ],
      links: [[0, 0, 1, 0], [1, 0, 3, 0], [2, 0, 3, 0], [3, 0, 0, 1]],
    },
    approval: { title: "Cancel one tool and ask for two quotes?", detail: "The second scheduling tool ends at the close of the month. Its data is exported first.", yes: "Approve both", no: "Change nothing" },
    outputs: [
      { at: 0.4, from: "Financial Analyst", title: "Disposal fees", kind: "table", cols: ["Period", "Per job", "Supplier"], rows: [["Spring", "$310", "Old yard"], ["Summer", "$520", "New yard"], ["Fall", "$640", "New yard"]] },
      { at: 0.54, from: "Operations", title: "Who uses what", kind: "table", cols: ["Tool", "Cost", "Used this month"], rows: [["Scheduler A", "$79", "Every day, by 6 people"], ["Scheduler B", "$49", "Once, by 1 person"]] },
      { at: 0.78, from: "Administration", title: "Ready to go", kind: "doc", parts: [["Cancel", "Scheduler B, after exporting its calendar."], ["Ask", "Two disposal yards for a price by the ton."], ["Change", "Add disposal as its own line in new estimates."]] },
    ],
    result: { verdict: "It worked", expected: "Disposal below $450 a job.", happened: "The new yard charges $380. $49 a month saved on software.", next: "Check disposal again in the spring." },
    declined: "Nothing was canceled. The comparison is saved.",
  },
];
