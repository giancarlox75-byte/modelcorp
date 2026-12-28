/**
 * Apps offered on the Connections page and named on the site. Each uses the
 * service's own official connector over MCP, or its official API. Add one by
 * adding a line here. Try each with a real account before you open sign-ups.
 */
export type Connector = { id: string; name: string; kind: "google" | "mcp"; url?: string; about: string; can: string[] };

export const connectors: Connector[] = [
  { id: "google", name: "Gmail and Google Calendar", kind: "google", about: "Email and appointments.", can: ["Search and read email", "Write drafts, and send with your approval", "See your calendar, and add events with your approval"] },
  { id: "notion", name: "Notion", kind: "mcp", url: "https://mcp.notion.com/mcp", about: "Notes, documents and databases.", can: ["Search and read pages", "Create and change pages with your approval"] },
  { id: "stripe", name: "Stripe", kind: "mcp", url: "https://mcp.stripe.com", about: "Payments, customers and invoices.", can: ["Look up customers, payments and invoices", "Make changes with your approval"] },
  { id: "paypal", name: "PayPal", kind: "mcp", url: "https://mcp.paypal.com/mcp", about: "Payments and invoices.", can: ["Look up transactions and invoices", "Make changes with your approval"] },
  { id: "linear", name: "Linear", kind: "mcp", url: "https://mcp.linear.app/mcp", about: "Projects and issues.", can: ["Search and read issues", "Create and change issues with your approval"] },
];

/** Named on the site as planned. Move one into the list above once it works. */
export const planned = ["Microsoft 365", "Google Drive", "Shopify", "QuickBooks", "HubSpot", "Salesforce", "Slack", "Google Analytics", "Google Ads", "Meta Ads"];
