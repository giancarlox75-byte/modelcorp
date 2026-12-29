/**
 * Apps offered on the Connections page and named on the site. Each uses the
 * service's own official connector over MCP, or its official API. Try each with
 * a real account before you open sign-ups.
 *
 * Apps with `register` need an app you register with that service (see the
 * README). Until you add its id to NEXT_PUBLIC_APPS, only admins see it in the
 * app, so you can try it first, and the site lists it as planned.
 */
export type Connector = {
  id: string;
  name: string;
  /** The kind of app, for finding it. Its logo is public/logos/<id>.svg. */
  group: string;
  /** google: Gmail and Calendar. mcp: the service's connector for AI. oauth: its API, in lib/platform/apps.ts. */
  kind: "google" | "mcp" | "oauth";
  url?: string;
  about: string;
  can: string[];
  register?: true;
  /** It can't change anything, whatever the customer picks. */
  readOnly?: true;
};

export const connectors: Connector[] = [
  { id: "google", group: "Email and calendar", name: "Gmail and Google Calendar", kind: "google", about: "Email and appointments.", can: ["Search and read email", "Write drafts, and send with your approval", "See your calendar, and add events with your approval"] },
  { id: "notion", group: "Files and notes", name: "Notion", kind: "mcp", url: "https://mcp.notion.com/mcp", about: "Notes, documents and databases.", can: ["Search and read pages", "Create and change pages with your approval"] },
  { id: "stripe", group: "Money", name: "Stripe", kind: "mcp", url: "https://mcp.stripe.com", about: "Payments, customers and invoices.", can: ["Look up customers, payments and invoices", "Make changes with your approval"] },
  { id: "paypal", group: "Money", name: "PayPal", kind: "mcp", url: "https://mcp.paypal.com/mcp", about: "Payments and invoices.", can: ["Look up transactions and invoices", "Make changes with your approval"] },
  { id: "linear", group: "Team and projects", name: "Linear", kind: "mcp", url: "https://mcp.linear.app/mcp", about: "Projects and issues.", can: ["Search and read issues", "Create and change issues with your approval"] },
  { id: "monday", group: "Team and projects", name: "monday.com", kind: "mcp", url: "https://mcp.monday.com/mcp", about: "Boards, projects and tasks. Your monday.com admin may need to allow it.", can: ["Search and read boards", "Create and change items with your approval"] },
  { id: "shopify", group: "Selling", name: "Shopify", kind: "oauth", register: true, readOnly: true, about: "Your online store.", can: ["Add up sales", "Look up orders, products, stock and customers"] },
  { id: "quickbooks", group: "Money", name: "QuickBooks", kind: "oauth", register: true, readOnly: true, about: "Your accounts.", can: ["Read profit and loss, balance sheet and cash flow", "Look up invoices, bills, costs and customers"] },
  { id: "microsoft", group: "Email and calendar", name: "Microsoft 365", kind: "oauth", register: true, about: "Outlook email and calendar, and OneDrive.", can: ["Search and read email and files", "Write drafts, and send with your approval", "See your calendar, and add events with your approval"] },
  { id: "drive", group: "Files and notes", name: "Google Drive", kind: "oauth", register: true, readOnly: true, about: "Docs, Sheets and Slides.", can: ["Search your files", "Read documents, spreadsheets and presentations"] },
  { id: "analytics", group: "Marketing", name: "Google Analytics", kind: "oauth", register: true, readOnly: true, about: "Visits to your website.", can: ["See how many people visit, from where, and what they do"] },
  { id: "hubspot", group: "Selling", name: "HubSpot", kind: "mcp", register: true, url: "https://mcp.hubspot.com", about: "Contacts, companies and deals.", can: ["Look up contacts, companies and deals", "Make changes with your approval"] },
  { id: "slack", group: "Team and projects", name: "Slack", kind: "mcp", register: true, url: "https://mcp.slack.com/mcp", about: "Team messages.", can: ["Search messages and channels", "Post with your approval"] },
  { id: "meta", group: "Marketing", name: "Meta Ads", kind: "mcp", register: true, url: "https://mcp.facebook.com/ads", about: "Facebook and Instagram ads.", can: ["See what your ads cost and bring in", "Make changes with your approval"] },
];

const on = (process.env.NEXT_PUBLIC_APPS ?? "").split(",").map((s) => s.trim());
/** Switched on for customers. */
export const isOpen = (c: Connector) => !c.register || on.includes(c.id);
export const offered = connectors.filter(isOpen);

/** Not built yet. */
export const later = [
  { id: "salesforce", group: "Selling", name: "Salesforce", about: "Leads, accounts and deals." },
  { id: "google-ads", group: "Marketing", name: "Google Ads", about: "What your ads cost and bring in." },
];

/** Named on the site as planned: not switched on yet, or not built. */
export const planned = [...connectors.filter((c) => !isOpen(c)).map((c) => c.name), ...later.map((c) => c.name)];

/**
 * Whose logo to show beside something the AI does, from the tool's name. Only for tools we wrote:
 * an app added by its address can be given any name, and mustn't be able to borrow a logo.
 */
export function appOfTool(tool: string) {
  if (/_[0-9a-f]{4}_/.test(tool)) return;
  const first = tool.split("_")[0];
  const id = { gmail: "google", calendar: "google", outlook: "microsoft", onedrive: "microsoft" }[first] ?? first;
  return connectors.find((c) => c.kind !== "mcp" && c.id === id)?.id;
}
