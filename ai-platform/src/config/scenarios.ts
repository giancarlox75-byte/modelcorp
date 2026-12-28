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
  id: string;
  /** What the customer types. */
  ask: string;
  /** What ModelCorp answers before it starts. */
  reply: string;
  plan: Plan;
  approval: { title: string; detail: string; yes: string; no: string };
  outputs: Output[];
  done: { title: string; rows: [string, string][] };
  declined: string;
};

export const APPROVAL_AT = 0.8;

const lead = (read: string | null, act: string): Lane => ({
  agent: "ModelCorp",
  tasks: [{ label: "Plan", s: 0, e: 0.09, active: "Planning" }, ...(read ? [{ label: read, s: 0.12, e: 0.34 }] : []), { label: act, s: 0.84, e: 1, active: "Acting on your yes" }],
});

export const scenarios: Scenario[] = [
  {
    id: "quotes",
    ask: "Find sales I've let slip.",
    reply: "I'll look through your email for quotes nobody answered, pick the ones worth reopening, and draft the messages.",
    plan: {
      lanes: [
        lead("Read your email", "Send"),
        { agent: "Analyst", tasks: [{ label: "Rank by value", s: 0.38, e: 0.54 }] },
        { agent: "Writer", tasks: [{ label: "Draft notes", s: 0.56, e: 0.69 }] },
        { agent: "Reviewer", tasks: [{ label: "Check", s: 0.7, e: 0.79 }] },
      ],
      links: [[0, 0, 0, 1], [0, 1, 1, 0], [1, 0, 2, 0], [2, 0, 3, 0], [3, 0, 0, 2]],
    },
    approval: { title: "Send these three emails?", detail: "They go from your own address. You can read every word first.", yes: "Approve sending", no: "Don't send" },
    outputs: [
      { at: 0.34, from: "ModelCorp", title: "Quiet quotes", kind: "table", cols: ["Customer", "Piece", "Last word"], rows: [["Ortiz", "Oak table", "“Checking with my sister”"], ["Bell", "Bookcase", "Asked about delivery"], ["Tran", "Bench", "No reply to the quote"]], note: "3 of 11 shown." },
      { at: 0.54, from: "Analyst", title: "Who to write to", kind: "doc", parts: [["1. Ortiz", "The largest quote, and the decision was waiting on one person."], ["2. Bell", "Asked when it could arrive. Nobody answered."], ["3. Marsh", "Liked the design, worried about the finish. You have an answer."]] },
      { at: 0.79, from: "Writer", title: "Note to Bell", kind: "doc", parts: [["Subject", "Your delivery date"], ["Body", "You asked in October when the bookcase could arrive, and I never gave you a proper answer. I'm sorry. I can deliver the week of March 9. Would you like me to hold it for a week while you decide?"]] },
    ],
    done: { title: "Sent.", rows: [["Did", "Sent three emails from your address."], ["Saved", "All 11 quotes, ranked, in your documents."], ["Next", "“Check for replies every Monday.” Approve that and it becomes a routine."]] },
    declined: "The three notes stay in the chat, ready to change. Nothing was sent.",
  },
  {
    id: "idea",
    ask: "Is a mobile dog grooming business worth starting?",
    reply: "I'll check demand and prices near you, work out what it would take to break even, and give you a straight answer.",
    plan: {
      lanes: [
        lead(null, "Book it"),
        { agent: "Researcher", tasks: [{ label: "Demand and prices", s: 0.12, e: 0.42 }] },
        { agent: "Analyst", tasks: [{ label: "Break-even", s: 0.45, e: 0.62 }] },
        { agent: "Strategist", tasks: [{ label: "Decide", s: 0.65, e: 0.78 }] },
      ],
      links: [[0, 0, 1, 0], [1, 0, 2, 0], [2, 0, 3, 0], [3, 0, 0, 1]],
    },
    approval: { title: "Add three interviews to your calendar?", detail: "Thursday afternoon, thirty minutes each, to test the idea before you spend anything.", yes: "Add them", no: "Not yet" },
    outputs: [
      { at: 0.42, from: "Researcher", title: "Local market", kind: "table", cols: ["Question", "Found", "How sure"], rows: [["Who does it now", "Two vans, both booked three weeks out", "Verified"], ["Usual price", "$85 to $120 a visit", "Verified"], ["How often", "Every six to eight weeks", "Likely"]], note: "Every line keeps a link to its source." },
      { at: 0.62, from: "Analyst", title: "Break-even", kind: "table", cols: ["", "A month"], rows: [["Van, insurance, supplies", "$2,150"], ["Earned per visit, after costs", "$78"], ["Visits to break even", "28"]], note: "Assumes a used van paid over four years." },
      { at: 0.78, from: "Strategist", title: "The answer", kind: "doc", parts: [["Answer", "Worth testing, not worth buying a van for yet."], ["Why", "Demand looks real. The price people would pay you is still a guess."], ["First step", "Talk to three dog owners this week. If two would book, take ten paid visits with a rented van."]] },
    ],
    done: { title: "Booked.", rows: [["Did", "Added three half-hour slots to your calendar."], ["Saved", "The market report, with sources."], ["Next", "“Write the questions for Thursday.”"]] },
    declined: "Your calendar is unchanged. The report is saved for when you want it.",
  },
  {
    id: "launch",
    ask: "Help me launch a new product.",
    reply: "I'll read your product notes, plan the launch, then write the page and the first email.",
    plan: {
      lanes: [
        lead("Read your notes", "Send"),
        { agent: "Strategist", tasks: [{ label: "Launch plan", s: 0.37, e: 0.52 }] },
        { agent: "Writer", tasks: [{ label: "Write both", s: 0.54, e: 0.69 }] },
        { agent: "Reviewer", tasks: [{ label: "Check", s: 0.7, e: 0.79 }] },
      ],
      links: [[0, 0, 0, 1], [0, 1, 1, 0], [1, 0, 2, 0], [2, 0, 3, 0], [3, 0, 0, 2]],
    },
    approval: { title: "Email your five best customers first?", detail: "They see the new shelf a week before anyone else. One email each.", yes: "Approve sending", no: "Hold it" },
    outputs: [
      { at: 0.52, from: "Strategist", title: "Launch plan", kind: "table", cols: ["Week", "Do", "To learn"], rows: [["1", "Show five past customers", "Is the price right?"], ["2", "Put the page live", "Do visitors ask?"], ["3", "Write to everyone else", "Who orders?"]] },
      { at: 0.69, from: "Writer", title: "Product page", kind: "doc", parts: [["Headline", "A shelf that moves house with you"], ["Text", "Solid oak, four pieces, no screws. Up in ten minutes, and flat again when you leave."], ["Missing", "[Your delivery time]"]] },
      { at: 0.79, from: "Writer", title: "First email", kind: "doc", parts: [["Subject", "You get to see this first"], ["Body", "We've made a shelf that comes apart without tools. Before it goes on the site, I'd like to know what you'd change. Can I send you two photographs?"]] },
    ],
    done: { title: "Sent.", rows: [["Did", "Emailed five customers, one at a time."], ["Saved", "The plan, and a finished page to put on your site."], ["Next", "“Tell me what they said on Friday.”"]] },
    declined: "The plan, page and email are saved. Nothing was sent.",
  },
  {
    id: "competitors",
    ask: "Find my biggest competitors.",
    reply: "I'll find who your customers compare you with, line up prices and offers, and say what I'd do about it.",
    plan: {
      lanes: [
        lead("Read your email", "Add the page"),
        { agent: "Researcher", tasks: [{ label: "Read their sites", s: 0.14, e: 0.44 }] },
        { agent: "Analyst", tasks: [{ label: "Compare", s: 0.47, e: 0.6 }] },
        { agent: "Strategist", tasks: [{ label: "Recommend", s: 0.63, e: 0.78 }] },
      ],
      links: [[0, 0, 0, 1], [0, 0, 1, 0], [1, 0, 2, 0], [0, 1, 2, 0], [2, 0, 3, 0], [3, 0, 0, 2]],
    },
    approval: { title: "Add this to your team's Notion?", detail: "One new page called “Who we're up against”. Nothing else changes.", yes: "Add the page", no: "Keep it here" },
    outputs: [
      { at: 0.44, from: "Researcher", title: "Who they are", kind: "table", cols: ["Maker", "Large table", "Leaves out"], rows: [["North Bench", "$1,490 fixed", "Delivery"], ["Halden", "From $2,300", "Nothing obvious"], ["Two others", "Quote only", "Not known"]], note: "From their public pages, read December 4." },
      { at: 0.6, from: "Analyst", title: "Next to yours", kind: "doc", parts: [["Price", "You're $400 above North Bench until delivery is added. Then it's $150."], ["Time", "They say eight weeks. You take five."], ["Not known", "How many they sell."]] },
      { at: 0.78, from: "Strategist", title: "What to do", kind: "doc", parts: [["Do", "Say “five weeks, delivered” at the top of every quote."], ["Don't", "Match the fixed price. You'd lose what each table earns."]] },
    ],
    done: { title: "Page added.", rows: [["Did", "Created one page in Notion."], ["Saved", "The comparison, with links and dates."], ["Next", "“Check their prices every month.”"]] },
    declined: "Notion is unchanged. The comparison stays in your documents.",
  },
  {
    id: "costs",
    ask: "Review my expenses.",
    reply: "I'll go through your receipts and payments, find what changed, and prepare the messages that fix it.",
    plan: {
      lanes: [
        lead("Read receipts", "Send"),
        { agent: "Analyst", tasks: [{ label: "Find changes", s: 0.37, e: 0.56 }] },
        { agent: "Researcher", tasks: [{ label: "Other suppliers", s: 0.4, e: 0.6 }] },
        { agent: "Writer", tasks: [{ label: "Write emails", s: 0.63, e: 0.78 }] },
      ],
      links: [[0, 0, 0, 1], [0, 1, 1, 0], [0, 1, 2, 0], [1, 0, 3, 0], [2, 0, 3, 0], [3, 0, 0, 2]],
    },
    approval: { title: "Ask two couriers for a price?", detail: "Two short emails, from your address. No commitment in either.", yes: "Approve sending", no: "Don't send" },
    outputs: [
      { at: 0.56, from: "Analyst", title: "What changed", kind: "table", cols: ["Cost", "Spring", "Now"], rows: [["Delivery, an order", "$90", "$170"], ["Scheduling tools", "$49", "$128"], ["Timber, a table", "$310", "$318"]], note: "From 64 receipts. Cash purchases aren't included." },
      { at: 0.6, from: "Researcher", title: "Couriers", kind: "doc", parts: [["Worth asking", "Two local couriers take furniture up to 80 kg."], ["Not known", "Their price. Neither publishes one."]] },
      { at: 0.78, from: "Writer", title: "Request", kind: "doc", parts: [["Subject", "Furniture delivery, about ten a month"], ["Body", "We deliver around ten pieces a month within 40 miles, up to 80 kg each. Could you send me a price per delivery, and what's included?"]] },
    ],
    done: { title: "Sent.", rows: [["Did", "Asked two couriers for a price."], ["Saved", "Your costs, compared by season."], ["Next", "Cancel the second scheduling tool yourself. ModelCorp can't cancel it for you."]] },
    declined: "Nothing was sent. The comparison is saved.",
  },
];
