/**
 * Apps offered on the Connections page. Each uses the service's own official
 * connector over MCP, or its official API. Add one by adding a line here.
 * Leave out anything that hasn't been tried with a real account.
 */
export type Connector = { id: string; name: string; kind: "google" | "mcp"; url?: string; about: string; can: string[] };

export const connectors: Connector[] = [
  { id: "google", name: "Gmail and Google Calendar", kind: "google", about: "Email and appointments.", can: ["Search and read email", "Write drafts, and send with your approval", "See your calendar, and add events with your approval"] },
  { id: "notion", name: "Notion", kind: "mcp", url: "https://mcp.notion.com/mcp", about: "Notes, documents and databases.", can: ["Search and read pages", "Create and change pages with your approval"] },
  { id: "stripe", name: "Stripe", kind: "mcp", url: "https://mcp.stripe.com", about: "Payments, customers and invoices.", can: ["Look up customers, payments and invoices", "Make changes with your approval"] },
  { id: "paypal", name: "PayPal", kind: "mcp", url: "https://mcp.paypal.com/mcp", about: "Payments and invoices.", can: ["Look up transactions and invoices", "Make changes with your approval"] },
  { id: "linear", name: "Linear", kind: "mcp", url: "https://mcp.linear.app/mcp", about: "Projects and issues.", can: ["Search and read issues", "Create and change issues with your approval"] },
];
