/**
 * What ModelCorp is made of, and how real each part is today.
 * Change a `status` here when something ships and the whole site updates.
 */
export type Status = "available" | "first" | "later" | "vision";

export const statusLabel: Record<Status, string> = {
  available: "Available now",
  first: "First release",
  later: "Later release",
  vision: "Long-term vision",
};

export const statusNote: Record<Status, string> = {
  available: "Ready to use today",
  first: "What we're working on now",
  later: "Planned, not started",
  vision: "Where this could go",
};

export type Module = {
  slug: string;
  name: string;
  status: Status;
  line: string;
  summary: string;
  capabilities: [string, string][];
  ask: string;
  why: string;
};

export const modules: Module[] = [
  {
    slug: "business-intelligence",
    name: "Model Business Intelligence",
    status: "first",
    line: "Finds what you're missing.",
    summary: "Reads across the tools you connect and tells you what is slipping, what it could be worth and how sure it is. You don't have to know what to ask.",
    ask: "What needs my attention this week?",
    why: "A dashboard shows you numbers and leaves the thinking to you. This is designed to do the reading, then hand you a short list with its evidence attached.",
    capabilities: [
      ["Business health", "A plain-language view of what changed and why it matters."],
      ["Sales and follow-up", "Estimates, inquiries and deals that have gone quiet."],
      ["Financial performance", "Margins, overdue invoices and costs worth a second look."],
      ["Customer behavior", "Who is drifting away, and who is ready to buy again."],
      ["Marketing performance", "Which spending leads to profitable customers. Later release."],
      ["Risks", "What could hurt, ranked by how soon and how much."],
    ],
  },
  {
    slug: "intelligence",
    name: "Model Intelligence",
    status: "first",
    line: "The one you talk to.",
    summary: "Holds the full picture of your business, answers questions about it, and turns a decision into a plan.",
    ask: "Why did we make less on the Ortiz kitchen than we quoted?",
    why: "Everything else in ModelCorp reports to it. You deal with one intelligence, and it remembers what you decided last month.",
    capabilities: [
      ["Understand the business", "What you sell, who buys it and how the work gets done."],
      ["Answer with sources", "Every figure links back to the record it came from."],
      ["Keep context", "Past decisions stay attached to the projects they shaped."],
      ["Recommend a next step", "With the reasoning, so you can disagree."],
      ["Say what it can't see", "Missing data is named, never filled in."],
    ],
  },
  {
    slug: "execution",
    name: "Model Execution",
    status: "first",
    line: "Does the work you approve.",
    summary: "Turns a finding into a plan, prepares every piece, and stops for your yes before anything reaches a customer or touches money.",
    ask: "Find customers who haven't bought in six months and prepare a win-back.",
    why: "A finding nobody acts on is one more thing to feel bad about. This is how it becomes finished work, followed by an honest result.",
    capabilities: [
      ["Plan from a finding", "A goal broken into steps you can read and change."],
      ["Prepared work", "Messages, lists and documents, ready to review."],
      ["Approval first", "Sending, spending, pricing and publishing always wait for you."],
      ["Results", "What was expected, what happened, and whether to do it again."],
      ["History", "Every action, who approved it and when."],
    ],
  },
  {
    slug: "agents",
    name: "Model Agents",
    status: "first",
    line: "Specialists with clear limits.",
    summary: "Each agent has one job, a list of what it can use, things it must ask about, and a result it is measured on.",
    ask: "Have Sales draft the follow-ups, and let Finance check the margins first.",
    why: "Trust comes from knowing exactly what an agent can and can't do. The first release starts with three roles, and the rest arrive when they're useful.",
    capabilities: [
      ["Defined jobs", "One responsibility each, written in plain words."],
      ["Visible limits", "What an agent can read, change and never touch."],
      ["Hand-offs", "When one finishes, the next starts from its result."],
      ["Measured output", "Judged on outcomes, not activity."],
    ],
  },
  {
    slug: "connect",
    name: "Model Connect",
    status: "first",
    line: "Works with what you have.",
    summary: "Links to the software you already use, so there is nothing to replace. You choose what can be read and what can be changed.",
    ask: "Which of my tools can you see, and what did you do in them this week?",
    why: "We'd rather do three connections properly than advertise three hundred. The first ones are chosen for what they reveal about a business.",
    capabilities: [
      ["Accounting first", "Customers, estimates, invoices and costs."],
      ["Email and calendar", "The conversation behind each customer. Read and send are separate permissions."],
      ["Job and project tools", "Next, chosen with early customers."],
      ["Clear permissions", "What can be read, what can be changed, and a way to end it."],
      ["Connection status", "What is linked, when it last updated, what it was used for."],
    ],
  },
  {
    slug: "research",
    name: "Model Research",
    status: "later",
    line: "Looks beyond your own walls.",
    summary: "Studies competitors, prices and demand, and reports back with sources, dates and a confidence level.",
    ask: "A new firm is offering fixed-price bathrooms. Should we worry?",
    why: "Outside research is most useful next to your own numbers. That's why it comes after ModelCorp knows your business.",
    capabilities: [
      ["Competitors", "New offers, prices and positioning, with dates."],
      ["Demand", "What customers in your area are looking for."],
      ["Pricing", "Where you sit, and what that might be costing."],
      ["New markets", "A recommendation, and what would change it."],
    ],
  },
  {
    slug: "studio",
    name: "Model Studio",
    status: "vision",
    line: "Makes what the plan calls for.",
    summary: "Websites, proposals, presentations and campaigns, made from what ModelCorp already knows about your business.",
    ask: "Turn our three best kitchens into a page that wins the next one.",
    why: "Plenty of tools can make a website. The point here is making the right one, for a reason found in your own results.",
    capabilities: [
      ["Websites and landing pages", "From a finding to a draft."],
      ["Proposals and documents", "In your format and your voice."],
      ["Campaign material", "Tied to the customers it's meant for."],
    ],
  },
  {
    slug: "workspace",
    name: "Model Workspace",
    status: "vision",
    line: "A place for the whole team.",
    summary: "Projects, files, decisions and conversations in one shared place, for people and agents alike.",
    ask: "Show me everything we decided about the spring schedule.",
    why: "Most businesses don't need another place to put things. This earns its spot once the work already runs through ModelCorp.",
    capabilities: [
      ["Projects and tasks", "People and agents on the same list."],
      ["Shared knowledge", "Decisions that don't live in one person's head."],
      ["Roles", "Who sees what, and who approves what."],
    ],
  },
  {
    slug: "exchange",
    name: "Model Exchange",
    status: "vision",
    line: "Expertise from outside.",
    summary: "A marketplace where specialists publish agents, checks and workflows for their own trade.",
    ask: "Is there a check made by someone who has run a roofing crew?",
    why: "No single company can know every trade. This is how knowledge from people who do could get in.",
    capabilities: [
      ["Trade-specific checks", "What an expert would look for first."],
      ["Workflows and templates", "Proven ways of working, ready to adapt."],
      ["Developer tools", "Ways to build, test and publish."],
    ],
  },
];

export const getModule = (slug: string) => modules.find((m) => m.slug === slug);

export type Agent = { name: string; first?: boolean; does: string; uses: string; asks: string; measured: string };

export const agents: Agent[] = [
  { name: "Business Analyst", first: true, does: "Reads across your tools and brings you a short, ranked list of what matters.", uses: "Accounting, email and calendar, read-only", asks: "Nothing. It can't change anything", measured: "Findings you agreed were worth your time" },
  { name: "Sales", first: true, does: "Revives estimates and inquiries that have gone quiet, in your voice.", uses: "Estimates, email threads, your calendar", asks: "Sending any message or offering any price", measured: "Conversations reopened and jobs won" },
  { name: "Financial Analyst", first: true, does: "Compares what a job should have made with what it did.", uses: "Invoices, costs and estimates, read-only", asks: "Sharing any figure outside the company", measured: "Margin problems caught before the next quote" },
  { name: "Customer Relationships", does: "Notices who is drifting away, and suggests a reason to talk.", uses: "Customer history, past projects", asks: "Contacting anyone", measured: "Customers who came back" },
  { name: "Marketing", does: "Works out which spending brings customers worth having.", uses: "Ad accounts, website data, sales records", asks: "Changing a budget or publishing anything", measured: "Cost of a profitable customer" },
  { name: "Competitor Intelligence", does: "Watches rivals, and tells you only when it matters to you.", uses: "Public sources, with dates", asks: "Nothing. It only reads public pages", measured: "Changes you hadn't seen yet" },
  { name: "Research", does: "Finds out what's true before anyone builds on it.", uses: "The web and your own records", asks: "Spending on paid sources", measured: "Decisions made with better evidence" },
  { name: "Operations", does: "Finds where work waits, and who it is waiting for.", uses: "Projects, schedules, tasks", asks: "Reassigning work or moving a date", measured: "Days taken out of a job" },
  { name: "Website Development", does: "Builds and fixes the pages a plan depends on.", uses: "Your site, brand and photographs", asks: "Publishing", measured: "Inquiries from the page" },
  { name: "Administration", does: "Handles the filing, chasing and scheduling around the work.", uses: "Calendar, documents, task lists", asks: "Booking on your behalf", measured: "Hours you got back" },
];

export const audiences = [
  { slug: "contractors", name: "Contractors and remodelers", line: "You already priced the job. Go and win it.", body: "Estimates take evenings to write and seconds to forget. ModelCorp starts here: finding the ones worth reopening, checking the margin first, and drafting a note you'd be happy to sign.", finds: ["Estimates with no reply after ten days", "Jobs that made less than you quoted", "Past clients due for the next room"], first: true },
  { slug: "stores", name: "Online stores", line: "See past the sales chart.", body: "Your store knows what sold. Your accounts know what it cost. Your ads know what you spent. Put together, they can tell you which orders were worth winning.", finds: ["Products that sell well and earn little", "Customers who stopped after one order", "Ad spend rising faster than sales"] },
  { slug: "services", name: "Agencies and consultants", line: "Know which clients to keep.", body: "The busiest client isn't always the best one. See where the hours go, which proposals stalled, and who hasn't heard from you lately.", finds: ["Projects running past their budget", "Proposals waiting on a second conversation", "Renewals coming up without a plan"] },
  { slug: "new-businesses", name: "New businesses", line: "Start with your eyes open.", body: "Early on, everything looks urgent. ModelCorp is designed to help you see which three things matter this month, and to be honest about what it doesn't know yet.", finds: ["The first customers worth learning from", "Costs that grew quietly", "Questions your data can't answer yet"] },
];
