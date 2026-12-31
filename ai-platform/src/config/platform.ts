import { offered, planned } from "./connectors";
import { accountsOpen } from "./site";

/**
 * What ModelCorp is made of, and how real each part is today.
 * Change a `status` here when something ships and the whole site updates.
 */
export type Status = "available" | "first" | "later" | "vision";

export const statusLabel: Record<Status, string> = {
  available: accountsOpen ? "Available now" : "Built, not open yet",
  first: "In progress",
  later: "Planned",
  vision: "Long-term vision",
};

export const statusNote: Record<Status, string> = {
  available: accountsOpen ? "Ready to use today" : "Finished, waiting for accounts to open",
  first: "What we're working on now",
  later: "Decided, not started",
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

const list = (names: string[]) => new Intl.ListFormat("en", { type: "conjunction" }).format(names);

export const modules: Module[] = [
  {
    slug: "intelligence",
    name: "Model Intelligence",
    status: "available",
    line: "One chat for everything.",
    summary: "Say what you want in your own words. ModelCorp works out the goal, asks only what it needs to know, makes a plan and gets on with it.",
    ask: "Build me a business I could start with $2,000.",
    why: "You shouldn't have to choose a tool, a template or an AI model before you can start. You talk to one intelligence, and it brings in whatever the job needs.",
    capabilities: [
      ["A plan you can see", "Bigger jobs are broken into steps, and you watch each one finish."],
      ["Memory", "It remembers your business and your goals. You can read and delete anything it remembers."],
      ["Your choice of model", "Pick from four Claude models in any chat, or let ModelCorp choose. Models from OpenAI and Google are planned."],
      ["Web search", "Current facts, with links to where they came from."],
      ["Exact sums", "Totals are worked out by a calculator, not guessed by the AI."],
      ["Plain answers", "What it found, what it estimated and what it couldn't find are kept apart."],
    ],
  },
  {
    slug: "business-intelligence",
    name: "Model Business Intelligence",
    status: "available",
    line: "Finds what you're missing.",
    summary: "Ask it to look at your business. It searches your records, the apps you connected and the web, then lists what's slipping on your Check-up page: the evidence, how sure it is, and a button to start fixing it.",
    ask: "Look at my business and find what I'm missing.",
    why: "A dashboard shows you numbers and leaves the thinking to you. ModelCorp does the reading, then hands you a short list and offers to do the first item.",
    capabilities: [
      ["Sales and follow-up", "Quotes, inquiries and conversations that went quiet."],
      ["Money", "Late invoices, rising costs and subscriptions you forgot."],
      ["Customers", "Who might buy again, and who is drifting away."],
      ["Competitors", "Save the ones that matter. It records what changed, with the date and a link."],
      ["Morning report", "What's new, what's on today and what to do first, made from your records. It uses no credits."],
      ["Results", "Money that came in after a reminder, and from people who found you through your website, kept apart from money that's only possible."],
      ["Did it work?", "The number when a problem was found, next to the number now."],
      ["Blind spots", "What it can't see from here, said out loud."],
    ],
  },
  {
    slug: "execution",
    name: "Model Execution",
    status: "available",
    line: "Does the work you approve.",
    summary: "It writes the email, fills in the event, prepares the change. Then it stops, shows you exactly what will happen, and waits for your yes.",
    ask: "Organize my customers, and write to the ones I've forgotten.",
    why: "Advice you have to carry out yourself is one more thing on your list. This is the part where it leaves your list.",
    capabilities: [
      ["Approval first", "Sending email and changing anything in your apps always waits for you."],
      ["Exactly what you saw", "What you approve is what runs. An approval works once."],
      ["Routines", "Work that repeats every day, week or month, while you do something else."],
      ["Stop and pause", "Stop one reply, or pause the whole workspace."],
      ["Activity", "Every action, and every decision you made, with its time."],
    ],
  },
  {
    slug: "office",
    name: "Model Office",
    status: "available",
    line: "Runs the everyday business.",
    summary: "Your customers, bookings, quotes, invoices and money live in the same place as the chat. An inquiry becomes a customer, then a quote, then a paid invoice, and ModelCorp does the steps in between.",
    ask: "Write Ana a quote for two oak shelves, and remind me to call her on Friday.",
    why: "Running a small business usually means five subscriptions that don't talk to each other. When the records and the AI share one home, you can simply say what happened, and it's written down, followed up and added up.",
    capabilities: [
      ["Customers", "A list that fills itself from your website, your chats or a spreadsheet you attach."],
      ["Today", "Tasks, people to get back to, late invoices and quotes without an answer, on one page."],
      ["Quotes and invoices", "Numbered, totaled and sent as a private link. Your customer can accept a quote with one click."],
      ["Repeat invoices", "For customers who pay regularly. Each one waits as a draft or, on Pro and Business, is emailed by itself."],
      ["Follow-ups", "On Pro and Business, reminders for late invoices and requests for reviews go out by themselves, once you switch them on."],
      ["Products", "What each sale really earns and when to reorder, for Amazon FBA and other shops. Seller Central can't be connected yet, so you attach its reports."],
      ["Ready-made setups", "Pick your trade and start with things people can book, first tasks and ideas. Seven home service trades have their own."],
      ["Card payments", "Customers can pay an invoice by card from its link. The money goes straight to your own Stripe account, and ModelCorp takes no share."],
      ["Online booking", "A page where people pick a free time. Each new person becomes a lead, and you both get an email."],
      ["Website assistant", "On Pro and Business, it answers visitors on your own website, finds out what they need, and saves leads and bookings. You set its hours, its tone and what always goes to you."],
      ["Money", "What came in and went out, by month and category. Attach receipts and have them recorded."],
      ["What it isn't", "It doesn't connect to your bank, run payroll or file your taxes."],
    ],
  },
  {
    slug: "agents",
    name: "Model Agents",
    status: "available",
    line: "Specialists, when a job needs them.",
    summary: "For bigger work, ModelCorp briefs specialists and has them work side by side. You still talk to one chat, and only that chat can act.",
    ask: "Research this industry and tell me whether it's worth entering.",
    why: "A specialist with one job and a clear brief does better work than one assistant juggling all of it. None of them can touch your apps, so you never have to wonder which one sent the email.",
    capabilities: [
      ["Only when it helps", "A small question gets a straight answer. Specialists join when the work needs them."],
      ["Clear briefs", "Each specialist gets one job, and only what it needs to know."],
      ["Side by side", "Independent pieces of work run at the same time."],
      ["A second look", "A reviewer can check the work for errors before you see it."],
      ["No access to your apps", "Specialists can search the web. They can't open or change your accounts."],
    ],
  },
  {
    slug: "connect",
    name: "Model Connect",
    status: "available",
    line: "Works in the apps you already use.",
    summary: `Connect ${list(offered.map((c) => c.name))}, or add another service that supports MCP. You sign in at the service itself, and choose what ModelCorp may do.`,
    ask: "Check my inbox and my calendar, and tell me what I've promised people.",
    why: "We name only the connections you can use today. Everything else is listed as planned, and moves across when it's ready.",
    capabilities: [
      ["Read only, or ask first", "Pick one for each app, and change it whenever you like."],
      ["Your password stays with you", "You sign in at the service. ModelCorp keeps an encrypted key, never your password."],
      ["Other services", "Paste the address of any service that supports MCP, an open standard for connecting AI."],
      ["Leave any time", "Disconnect in one click. The saved key is deleted."],
      ["Planned next", `${list(planned)}. You can't connect these yet.`],
    ],
  },
  {
    slug: "research",
    name: "Model Research",
    status: "available",
    line: "Finds out before you decide.",
    summary: "Markets, competitors, prices and ideas, researched on the web and written up with links, dates and a clear recommendation.",
    ask: "Find my biggest competitors and what they get wrong.",
    why: "The cheapest mistake is the one you read about first. ModelCorp gives you an answer you can check, because every fact keeps its source.",
    capabilities: [
      ["Markets", "Is there demand, and who already serves it?"],
      ["Competitors", "Offers, prices and gaps, from public pages."],
      ["Ideas", "A straight answer on whether to go ahead, and what would change it."],
      ["Limits", "It reads public pages. It can't see paid databases or private accounts."],
    ],
  },
  {
    slug: "studio",
    name: "Model Studio",
    status: "available",
    line: "Makes the thing you need.",
    summary: "Plans, reports, presentations, small apps and one-page websites. Open them, change them by asking or by hand, and put a website or an app online when you're happy with it.",
    ask: "Build me a website for my dog grooming business.",
    why: "Finished work shouldn't be buried in a conversation. Anything worth keeping gets its own page, and each change keeps the document up to date.",
    capabilities: [
      ["Documents", "Business plans, proposals, marketing plans and guides."],
      ["Presentations", "Slides with speaker notes. Present them full screen, or save them as a PDF."],
      ["Small apps", "A price calculator, a checklist, a tracker or a quiz, made for you. Use it with your team, or put it online for customers."],
      ["Websites", "A complete one-page site, online once you approve it, at a ModelCorp address or, on Pro and Business, your own domain. Messages from its contact form become customers and tasks."],
      ["Your files", "Attach PDFs, photos, Word, Excel and CSV files, and work from what's in them."],
      ["Earlier versions", "Every change is kept, so you can go back."],
      ["Honest gaps", "Where a fact is missing you'll see a [placeholder], not an invention."],
      ["Pictures", "Planned."],
    ],
  },
  {
    slug: "workspace",
    name: "Model Workspace",
    status: "available",
    line: "Keeps every project straight.",
    summary: "Each project holds its own goal, chats, documents and memory, so you never explain it twice. On Business, your team shares it all.",
    ask: "Summarize where our project stands and what's stuck.",
    why: "Most AI chats start from nothing. Here the work picks up where you left it, and so can the person next to you.",
    capabilities: [
      ["Projects", "A goal, with everything that belongs to it."],
      ["Shared knowledge", "What one person teaches ModelCorp, the whole team can use."],
      ["Teams", "Invite people on Business. Only the owner manages apps, billing and people."],
      ["Your data", "Export it, or delete the whole workspace, yourself."],
    ],
  },
  {
    slug: "exchange",
    name: "Model Exchange",
    status: "vision",
    line: "Expertise from outside.",
    summary: "A place where people who know a trade could publish specialists and routines for others to use.",
    ask: "Is there a routine made by someone who has run a bakery?",
    why: "No single company can know every trade. This is how knowledge from the people who do could get in.",
    capabilities: [
      ["Specialists", "Made by people who have done the job."],
      ["Routines", "Proven ways of working, ready to adapt."],
      ["Developer tools", "Ways to build, test and publish."],
    ],
  },
];

export const getModule = (slug: string) => modules.find((m) => m.slug === slug);

export type Agent = { name: string; does: string; uses: string; never: string };

/** The specialists in lib/platform/tools.ts, in plain words. */
export const agents: Agent[] = [
  { name: "ModelCorp", does: "Talks with you, makes the plan, briefs the others and does the approved work.", uses: "Your chat, files, records and the apps you connect", never: "Sends or changes anything without your yes" },
  { name: "Researcher", does: "Finds facts on the web, with a link and a date for each.", uses: "Its brief and the web", never: "Guesses when it can't find something" },
  { name: "Analyst", does: "Works through numbers and options, and shows the calculation.", uses: "Its brief and the web", never: "Hides an assumption" },
  { name: "Strategist", does: "Recommends one course, says why, and lists the first steps.", uses: "Its brief and the web", never: "Hands you a menu and walks away" },
  { name: "Writer", does: "Writes clear copy in your voice.", uses: "Its brief and the web", never: "Invents quotes, reviews or figures" },
  { name: "Sales", does: "Plans follow-ups and gets quotes answered.", uses: "Its brief and the web", never: "Contacts anyone itself" },
  { name: "Marketing", does: "Plans campaigns for small budgets, with the number that shows if they worked.", uses: "Its brief and the web", never: "Makes up results or reviews" },
  { name: "Finance", does: "Looks at cash, prices, margins and costs, and shows every sum.", uses: "Its brief and the web", never: "Replaces your accountant" },
  { name: "Customers", does: "Works out who is going quiet, why, and what to say.", uses: "Its brief and the web", never: "Guesses about a person" },
  { name: "Operations", does: "Finds a simpler way to run the work.", uses: "Its brief and the web", never: "Starts with the hardest change" },
  { name: "Technology", does: "Compares software, with current prices and what it takes to switch.", uses: "Its brief and the web", never: "Sells you more than you need" },
  { name: "Reviewer", does: "Looks for errors, unsupported claims and gaps.", uses: "Its brief and the web", never: "Rewrites the work instead of checking it" },
];

export const audiences = [
  { slug: "individuals", name: "Individuals", line: "Get the admin off your evenings.", body: "Plan the week, research a big purchase, answer the emails you've been avoiding. Start with a chat, and connect an app only when you want to.", asks: ["Plan my week around what matters most.", "Compare these three offers and tell me which to take.", "Draft replies to the emails I owe people."] },
  { slug: "entrepreneurs", name: "Entrepreneurs", line: "Go from idea to first customer.", body: "Find out if the idea holds up before you spend on it. Then get the plan, the page and the first messages, all in one project that remembers every decision.", asks: ["Build me a business I can start this month.", "Research this industry and tell me whether it's worth entering.", "Build me a website."] },
  { slug: "businesses", name: "Established businesses", line: "Find the money you're leaving behind.", body: "Connect your email, calendar and payments, and ask what you're missing. ModelCorp finds the quiet quotes, the late invoices and the rising costs, then prepares the fix.", asks: ["Find opportunities to increase revenue.", "Review my expenses.", "Create a marketing strategy."] },
  { slug: "teams", name: "Teams", line: "Everyone working from the same page.", body: "Share projects, documents and what ModelCorp has learned. Anyone can pick up where someone else stopped, and every approval is on record.", asks: ["Summarize where our project stands.", "Turn this meeting into decisions and next steps.", "Every Monday, list what's overdue."] },
];
