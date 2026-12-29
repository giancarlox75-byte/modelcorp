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
  { id: "google", name: "Gmail and Google Calendar", kind: "google", about: "Email and appointments.", can: ["Search and read email", "Write drafts, and send with your approval", "See your calendar, and add events with your approval"] },
  { id: "notion", name: "Notion", kind: "mcp", url: "https://mcp.notion.com/mcp", about: "Notes, documents and databases.", can: ["Search and read pages", "Create and change pages with your approval"] },
  { id: "stripe", name: "Stripe", kind: "mcp", url: "https://mcp.stripe.com", about: "Payments, customers and invoices.", can: ["Look up customers, payments and invoices", "Make changes with your approval"] },
  { id: "paypal", name: "PayPal", kind: "mcp", url: "https://mcp.paypal.com/mcp", about: "Payments and invoices.", can: ["Look up transactions and invoices", "Make changes with your approval"] },
  { id: "linear", name: "Linear", kind: "mcp", url: "https://mcp.linear.app/mcp", about: "Projects and issues.", can: ["Search and read issues", "Create and change issues with your approval"] },
  { id: "monday", name: "monday.com", kind: "mcp", url: "https://mcp.monday.com/mcp", about: "Boards, projects and tasks. Your monday.com admin may need to allow it.", can: ["Search and read boards", "Create and change items with your approval"] },
  { id: "shopify", name: "Shopify", kind: "oauth", register: true, readOnly: true, about: "Your online store.", can: ["Add up sales", "Look up orders, products, stock and customers"] },
  { id: "quickbooks", name: "QuickBooks", kind: "oauth", register: true, readOnly: true, about: "Your accounts.", can: ["Read profit and loss, balance sheet and cash flow", "Look up invoices, bills, costs and customers"] },
  { id: "microsoft", name: "Microsoft 365", kind: "oauth", register: true, about: "Outlook email and calendar, and OneDrive.", can: ["Search and read email and files", "Write drafts, and send with your approval", "See your calendar, and add events with your approval"] },
  { id: "drive", name: "Google Drive", kind: "oauth", register: true, readOnly: true, about: "Docs, Sheets and Slides.", can: ["Search your files", "Read documents, spreadsheets and presentations"] },
  { id: "analytics", name: "Google Analytics", kind: "oauth", register: true, readOnly: true, about: "Visits to your website.", can: ["See how many people visit, from where, and what they do"] },
  { id: "hubspot", name: "HubSpot", kind: "mcp", register: true, url: "https://mcp.hubspot.com", about: "Contacts, companies and deals.", can: ["Look up contacts, companies and deals", "Make changes with your approval"] },
  { id: "slack", name: "Slack", kind: "mcp", register: true, url: "https://mcp.slack.com/mcp", about: "Team messages.", can: ["Search messages and channels", "Post with your approval"] },
  { id: "meta", name: "Meta Ads", kind: "mcp", register: true, url: "https://mcp.facebook.com/ads", about: "Facebook and Instagram ads.", can: ["See what your ads cost and bring in", "Make changes with your approval"] },
];

const on = (process.env.NEXT_PUBLIC_APPS ?? "").split(",").map((s) => s.trim());
/** Switched on for customers. */
export const isOpen = (c: Connector) => !c.register || on.includes(c.id);
export const offered = connectors.filter(isOpen);

/** Named on the site as planned: not switched on yet, or not built. */
export const planned = [...connectors.filter((c) => !isOpen(c)).map((c) => c.name), "Salesforce", "Google Ads"];
