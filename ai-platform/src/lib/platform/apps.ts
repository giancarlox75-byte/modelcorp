import "server-only";
import { tool, type ToolSet } from "ai";
import { z } from "zod";
import { db, logError, must } from "./db";
import { siteUrl } from "./env";
import { open, seal } from "./secrets";

/** Apps reached through their own API: sign-in, keeping it fresh, and what the AI can do in each. */

type Permission = string;
type Tokens = { access_token: string; refresh_token?: string; expires_in?: number; scope?: string };
type Saved = { access: string; refresh?: string; until: number; place: string };
type Pending = { state: string; verifier: string; place: string };
export type AppConnection = { id: string; account_id: string; app: string; name: string; permission: string; secret: string | null };

/** Tests answer for every service from one address. Never set this on a live site. */
const at = (url: string) => (process.env.APPS_TEST_URL ? url.replace(/^https:\/\//, `${process.env.APPS_TEST_URL}/`) : url);

type App = {
  keys: [id: string, secret: string];
  authorize: (place: string) => string;
  token: (place: string) => string;
  scope: (p: Permission) => string;
  /** How the app proves who it is when asking for tokens. */
  proof: "basic" | "form" | "json";
  extra?: Record<string, string>;
  pkce?: true;
  /** Checks what came back, and says which store or company was chosen. */
  place?: (params: URLSearchParams, asked: string) => string | Promise<string>;
};

const google = { keys: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"] as [string, string], authorize: () => "https://accounts.google.com/o/oauth2/v2/auth", token: () => "https://oauth2.googleapis.com/token", proof: "form" as const, extra: { access_type: "offline", prompt: "consent" }, pkce: true as const };

const apps: Record<string, App> = {
  shopify: {
    keys: ["SHOPIFY_CLIENT_ID", "SHOPIFY_CLIENT_SECRET"],
    authorize: (shop) => `https://${shop}/admin/oauth/authorize`,
    token: (shop) => `https://${shop}/admin/oauth/access_token`,
    scope: () => "read_orders,read_products,read_customers",
    proof: "json",
    place: async (params, asked) => {
      const all = Object.fromEntries(params);
      if (Object.keys(all).length !== params.size || params.get("shop") !== asked || !(await shopifySigned(params))) throw new Error("Shopify's answer couldn't be verified.");
      return asked;
    },
  },
  quickbooks: {
    keys: ["QUICKBOOKS_CLIENT_ID", "QUICKBOOKS_CLIENT_SECRET"],
    authorize: () => "https://appcenter.intuit.com/connect/oauth2",
    token: () => "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer",
    scope: () => "com.intuit.quickbooks.accounting",
    proof: "basic",
    place: (params) => z.string().regex(/^\d{1,30}$/).parse(params.get("realmId")),
  },
  microsoft: {
    keys: ["MICROSOFT_CLIENT_ID", "MICROSOFT_CLIENT_SECRET"],
    authorize: () => "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    token: () => "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    scope: (p) => `offline_access ${["Files.Read", ...(p === "read" ? ["Mail.Read", "Calendars.Read"] : ["Mail.ReadWrite", "Mail.Send", "Calendars.ReadWrite"])].map((s) => `https://graph.microsoft.com/${s}`).join(" ")}`,
    proof: "form",
    extra: { prompt: "select_account" },
    pkce: true,
  },
  drive: { ...google, scope: () => "https://www.googleapis.com/auth/drive.readonly" },
  analytics: { ...google, scope: () => "https://www.googleapis.com/auth/analytics.readonly" },
};

export const appReady = (id: string) => Boolean(apps[id]?.keys.every((k) => process.env[k]));
const redirectUri = () => `${siteUrl()}/app/connections/callback`;
const hmac = async (secret: string, text: string | Uint8Array<ArrayBuffer>) => {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return Buffer.from(await crypto.subtle.sign("HMAC", key, typeof text === "string" ? new TextEncoder().encode(text) : text));
};
const same = (a: Buffer, b: Buffer) => a.length === b.length && a.reduce((x, v, i) => x | (v ^ b[i]), 0) === 0;

async function shopifySigned(params: URLSearchParams) {
  const rest = new URLSearchParams([...params].filter(([k]) => k !== "hmac" && k !== "signature").sort(([a], [b]) => a.localeCompare(b)));
  return same(await hmac(process.env.SHOPIFY_CLIENT_SECRET!, rest.toString().replace(/\+/g, "%20")), Buffer.from(params.get("hmac") ?? "", "hex"));
}
export const shopifyWebhookSigned = async (body: Uint8Array<ArrayBuffer>, signature: string) => same(await hmac(process.env.SHOPIFY_CLIENT_SECRET!, body), Buffer.from(signature, "base64"));

/** "my-store", "my-store.myshopify.com" or the admin page's address, as the store's own address. */
export function shopAddress(typed: string) {
  const s = typed.trim().toLowerCase().replace(/^https?:\/\//, "");
  const name = /^admin\.shopify\.com\/store\/([a-z0-9][a-z0-9-]*)/.exec(s)?.[1] ?? /^([a-z0-9][a-z0-9-]*)(\.myshopify\.com)?\/?$/.exec(s)?.[1];
  return name ? `${name}.myshopify.com` : null;
}

/** Where to send the customer to sign in, and what to keep until they come back. */
export async function appStart(app: string, id: string, permission: string, place = "") {
  const a = apps[app];
  const verifier = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
  const state = `${id}.${crypto.randomUUID()}`;
  const challenge = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))).toString("base64url");
  const q = new URLSearchParams({ client_id: process.env[a.keys[0]]!, redirect_uri: redirectUri(), response_type: "code", scope: a.scope(permission), state, ...a.extra, ...(a.pkce && { code_challenge: challenge, code_challenge_method: "S256" }) });
  return { to: `${at(a.authorize(place))}?${q}`, secret: await seal({ state, verifier, place } satisfies Pending, id) };
}

class Refused extends Error {}
async function getTokens(app: string, place: string, body: Record<string, string>): Promise<Tokens> {
  const a = apps[app];
  const [client_id, client_secret] = a.keys.map((k) => process.env[k]!);
  const all = a.proof === "basic" ? body : { ...body, client_id, client_secret };
  const res = await fetch(at(a.token(place)), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": a.proof === "json" ? "application/json" : "application/x-www-form-urlencoded", ...(a.proof === "basic" && { Authorization: `Basic ${Buffer.from(`${client_id}:${client_secret}`).toString("base64")}` }) },
    body: a.proof === "json" ? JSON.stringify(all) : new URLSearchParams(all).toString(),
    redirect: "manual",
    signal: AbortSignal.timeout(20_000),
  });
  if (res.status === 400 || res.status === 401) throw new Refused("The sign-in was refused.");
  if (!res.ok) throw new Error(`The sign-in service answered with an error (${res.status}).`);
  const t = (await res.json()) as Tokens;
  if (!t.access_token) throw new Error("The sign-in service sent no key.");
  return t;
}
const keep = (t: Tokens, place: string, old?: string): Saved => ({ access: t.access_token, refresh: t.refresh_token ?? old, until: Date.now() + (t.expires_in ?? 3600) * 1000 - 120_000, place });

export async function appFinish(conn: AppConnection, params: URLSearchParams) {
  const a = apps[conn.app];
  const s = await open<Pending>(conn.secret!, conn.id);
  if (!s.state || s.state !== params.get("state")) throw new Error("That sign-in link is no longer valid.");
  const place = a.place ? await a.place(params, s.place) : "";
  const t = await getTokens(conn.app, place, { grant_type: "authorization_code", code: params.get("code")!, redirect_uri: redirectUri(), ...(a.pkce && { code_verifier: s.verifier }), ...(conn.app === "shopify" && { expiring: "1" }) });
  if (!t.refresh_token) throw new Error("The service didn't allow lasting access.");
  if (a.keys[0] === "GOOGLE_CLIENT_ID" && !(t.scope ?? "").split(" ").includes(a.scope(conn.permission))) throw new Error("Google didn't grant what's needed. Leave the box ticked.");
  const secret = await seal(keep(t, place), conn.id);
  await must(db().from("connections").update({ secret, url: conn.app === "shopify" ? `https://${place}` : null }).eq("id", conn.id).select("id"));
}

const later = "The sign-in has expired. Connect it again.";
async function fresh(conn: AppConnection, stale?: string): Promise<Saved> {
  const row = await must(db().from("connections").select("secret").eq("id", conn.id).single());
  const s = await open<Saved>(row.secret!, conn.id);
  if (s.until > Date.now() && s.access !== stale) return s;
  try {
    const next = keep(await getTokens(conn.app, s.place, { grant_type: "refresh_token", refresh_token: s.refresh! }), s.place, s.refresh);
    // Only over the key it replaces, so that two chats at once can't lose the newer one.
    const won = await must(db().from("connections").update({ secret: await seal(next, conn.id) }).eq("id", conn.id).eq("secret", row.secret!).select("id"));
    if (won.length) return next;
    return open<Saved>((await must(db().from("connections").select("secret").eq("id", conn.id).single())).secret!, conn.id);
  } catch (e) {
    if (!(e instanceof Refused)) throw e;
    const now = await must(db().from("connections").select("secret").eq("id", conn.id).single());
    if (now.secret && now.secret !== row.secret) return open<Saved>(now.secret, conn.id);
    await db().from("connections").update({ status: "error", last_error: later }).eq("id", conn.id);
    throw new Error(later);
  }
}

type Call = (url: string, init?: { method?: string; body?: unknown; headers?: Record<string, string>; as?: "text" }) => Promise<unknown>;

/** Keeps a long answer from filling the chat. */
const short = (s: string, max = 30_000) => (s.length > max ? `${s.slice(0, max)}\n[Cut here. Ask for less at once.]` : s);
const q = (o: Record<string, string>) => new URLSearchParams(o).toString();
const days = { from: z.iso.date(), to: z.iso.date() };
const id = z.string().regex(/^[\w=+/!-]{1,600}$/);

type Money = { amount: string; currencyCode: string };
type Set = { shopMoney: Money };
/** Checked against Shopify's published schema for this version. Check again when you raise it: each version is dropped after a year. */
export const shopifyVersion = "2026-10";
export const shopifyQueries = {
  sales: `query($search: String, $after: String) { orders(first: 250, after: $after, sortKey: CREATED_AT, query: $search) { nodes { createdAt cancelledAt test currentTotalPriceSet { shopMoney { amount currencyCode } } } pageInfo { hasNextPage endCursor } } }`,
  orders: `query($search: String, $first: Int!) { orders(first: $first, sortKey: CREATED_AT, reverse: true, query: $search) { nodes { name createdAt cancelledAt displayFinancialStatus displayFulfillmentStatus currentTotalPriceSet { shopMoney { amount currencyCode } } customer { displayName } lineItems(first: 10) { nodes { title quantity } } } } }`,
  products: `query($search: String, $first: Int!) { products(first: $first, sortKey: UPDATED_AT, reverse: true, query: $search) { nodes { title status vendor productType totalInventory tracksInventory priceRangeV2 { minVariantPrice { amount currencyCode } maxVariantPrice { amount currencyCode } } } } }`,
  customers: `query($search: String, $first: Int!) { customers(first: $first, sortKey: UPDATED_AT, reverse: true, query: $search) { nodes { displayName createdAt numberOfOrders amountSpent { amount currencyCode } defaultEmailAddress { emailAddress } lastOrder { createdAt } } } }`,
};

function shopifyTools(call: Call, place: () => Promise<string>): ToolSet {
  const ask = async <T,>(query: string, variables: unknown) => {
    const r = (await call(`https://${await place()}/admin/api/${shopifyVersion}/graphql.json`, { body: { query, variables } })) as { data?: T; errors?: { message: string }[] };
    if (r.errors?.length || !r.data) throw new Error(`Shopify said: ${r.errors?.[0]?.message ?? "no answer"}`.slice(0, 300));
    return r.data;
  };
  const list = { search: z.string().max(300).default("").describe("Shopify search syntax. Leave empty for the most recent"), limit: z.number().int().min(1).max(50).default(20) };
  return {
    shopify_sales: tool({
      description: "Add up the Shopify store's orders between two days, by day, without cancelled and test orders. Shopify only shares orders from the last 60 days with most apps, so earlier days can look empty: say so.",
      inputSchema: z.object(days),
      execute: async ({ from, to }) => {
        const by: Record<string, { orders: number; cents: number }> = {};
        let after: string | null = null, total = 0, orders = 0, currency = "", more = true;
        for (let page = 0; page < 8 && more; page++) {
          const r: { orders: { nodes: { createdAt: string; cancelledAt: string | null; test: boolean; currentTotalPriceSet: Set }[]; pageInfo: { hasNextPage: boolean; endCursor: string } } } = await ask(shopifyQueries.sales, { search: `created_at:>='${from}T00:00:00Z' AND created_at:<='${to}T23:59:59Z'`, after });
          for (const o of r.orders.nodes) {
            if (o.cancelledAt || o.test) continue;
            const m = o.currentTotalPriceSet.shopMoney;
            const d = (by[o.createdAt.slice(0, 10)] ??= { orders: 0, cents: 0 });
            const cents = Math.round(Number(m.amount) * 100);
            d.orders++, orders++, (d.cents += cents), (total += cents), (currency = m.currencyCode);
          }
          more = r.orders.pageInfo.hasNextPage;
          after = r.orders.pageInfo.endCursor;
        }
        return { orders, total: (total / 100).toFixed(2), currency, days_are_in: "UTC", ...(more && { incomplete: "There are more orders than were counted. Ask for fewer days." }), by_day: Object.fromEntries(Object.entries(by).map(([d, v]) => [d, { orders: v.orders, total: (v.cents / 100).toFixed(2) }])) };
      },
    }),
    shopify_orders: tool({ description: "List orders in the Shopify store, newest first. Search examples: 'financial_status:pending', 'fulfillment_status:unfulfilled', 'created_at:>=2026-01-01'.", inputSchema: z.object(list), execute: ({ search, limit }) => ask(shopifyQueries.orders, { search, first: limit }) }),
    shopify_products: tool({ description: "List products in the Shopify store with price and stock. Search examples: 'title:shelf*', 'status:active', 'inventory_total:<5'.", inputSchema: z.object(list), execute: ({ search, limit }) => ask(shopifyQueries.products, { search, first: limit }) }),
    shopify_customers: tool({ description: "List customers of the Shopify store, with orders and money spent. Search examples: 'orders_count:>3', 'last_order_date:<2026-01-01'.", inputSchema: z.object(list), execute: ({ search, limit }) => ask(shopifyQueries.customers, { search, first: limit }) }),
  };
}

type ReportRow = { type?: string; ColData?: { value?: string }[]; Header?: { ColData?: { value?: string }[] }; Summary?: { ColData?: { value?: string }[] }; Rows?: { Row?: ReportRow[] } };
/** QuickBooks nests reports. This makes one line per row, indented. */
function lines(rows: ReportRow[] = [], depth = 0): string[] {
  const line = (c?: { value?: string }[]) => (c?.some((x) => x.value) ? ["  ".repeat(depth) + c.map((x) => x.value ?? "").join(" | ")] : []);
  return rows.flatMap((r) => [...line(r.Header?.ColData), ...line(r.ColData), ...lines(r.Rows?.Row, depth + 1), ...line(r.Summary?.ColData)]);
}

function quickbooksTools(call: Call, place: () => Promise<string>): ToolSet {
  const host = process.env.QUICKBOOKS_SANDBOX === "true" ? "sandbox-quickbooks" : "quickbooks";
  const get = async (path: string, params: Record<string, string>) => call(`https://${host}.api.intuit.com/v3/company/${await place()}/${path}?${q({ ...params, minorversion: "75" })}`);
  const dated = { Invoice: "Balance", Bill: "Balance", Purchase: "", SalesReceipt: "", Payment: "", Estimate: "" } as const;
  return {
    quickbooks_report: tool({
      description: "Read a report from QuickBooks between two days. Balance sheet and unpaid invoices show how things stood on the last day.",
      inputSchema: z.object({ report: z.enum(["ProfitAndLoss", "BalanceSheet", "CashFlow", "AgedReceivables"]), ...days, by_month: z.boolean().default(false) }),
      execute: async ({ report, from, to, by_month }) => {
        const params: Record<string, string> = report === "AgedReceivables" ? { report_date: to } : { start_date: from, end_date: to, ...(by_month && { summarize_column_by: "Month" }) };
        const r = (await get(`reports/${report}`, params)) as { Header?: { Currency?: string; ReportBasis?: string; StartPeriod?: string; EndPeriod?: string }; Columns?: { Column?: { ColTitle?: string }[] }; Rows?: { Row?: ReportRow[] } };
        return { currency: r.Header?.Currency, basis: r.Header?.ReportBasis, from: r.Header?.StartPeriod, to: r.Header?.EndPeriod, columns: r.Columns?.Column?.map((c) => c.ColTitle ?? ""), rows: short(lines(r.Rows?.Row).join("\n")) };
      },
    }),
    quickbooks_find: tool({
      description: "List invoices, bills, costs (Purchase), sales receipts, payments or estimates in QuickBooks between two days, newest first.",
      inputSchema: z.object({ what: z.enum(Object.keys(dated) as [keyof typeof dated]), ...days, only_unpaid: z.boolean().default(false).describe("Only for Invoice and Bill"), limit: z.number().int().min(1).max(100).default(50) }),
      execute: async ({ what, from, to, only_unpaid, limit }) => {
        const unpaid = only_unpaid && dated[what] ? " and Balance > '0'" : "";
        const r = (await get("query", { query: `select * from ${what} where TxnDate >= '${from}' and TxnDate <= '${to}'${unpaid} orderby TxnDate desc maxresults ${limit}` })) as { QueryResponse?: Record<string, Record<string, unknown>[]> };
        const ref = (v: unknown) => (v as { name?: string } | undefined)?.name;
        return (r.QueryResponse?.[what] ?? []).map((x) => ({ number: x.DocNumber, day: x.TxnDate, due: x.DueDate, who: ref(x.CustomerRef) ?? ref(x.VendorRef) ?? ref(x.EntityRef), total: x.TotalAmt, still_owed: x.Balance, currency: (x.CurrencyRef as { value?: string } | undefined)?.value, paid_from: ref(x.AccountRef), note: x.PrivateNote }));
      },
    }),
    quickbooks_people: tool({
      description: "Find customers or suppliers in QuickBooks by part of their name, with what is owed.",
      inputSchema: z.object({ what: z.enum(["Customer", "Vendor"]), name: z.string().max(80).default("") }),
      execute: async ({ what, name }) => {
        const safe = name.replace(/[\\%]/g, "").replace(/'/g, "\\'");
        const r = (await get("query", { query: `select * from ${what}${safe ? ` where DisplayName like '%${safe}%'` : ""} maxresults 50` })) as { QueryResponse?: Record<string, Record<string, unknown>[]> };
        return (r.QueryResponse?.[what] ?? []).map((x) => ({ name: x.DisplayName, balance: x.Balance, email: (x.PrimaryEmailAddr as { Address?: string } | undefined)?.Address, phone: (x.PrimaryPhone as { FreeFormNumber?: string } | undefined)?.FreeFormNumber }));
      },
    }),
  };
}

function driveTools(call: Call): ToolSet {
  const api = "https://www.googleapis.com/drive/v3/files";
  const shared = { supportsAllDrives: "true" };
  return {
    drive_search: tool({
      description: "Search the customer's Google Drive by words in the name or text. Leave words empty for the latest files.",
      inputSchema: z.object({ words: z.string().max(200).default("") }),
      execute: async ({ words }) => {
        const safe = words.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
        // Drive can't sort a search of the text.
        return call(`${api}?${q({ ...shared, includeItemsFromAllDrives: "true", pageSize: "25", fields: "files(id,name,mimeType,modifiedTime,webViewLink)", q: `trashed = false${safe ? ` and fullText contains '${safe}'` : ""}`, ...(!safe && { orderBy: "modifiedTime desc" }) })}`);
      },
    }),
    drive_read: tool({
      description: "Read a Google Doc, Sheet (first tab), Slides or plain text file from Drive.",
      inputSchema: z.object({ id }),
      execute: async ({ id }) => {
        const f = (await call(`${api}/${encodeURIComponent(id)}?${q({ ...shared, fields: "name,mimeType,size" })}`)) as { name: string; mimeType: string; size?: string };
        const as = { "application/vnd.google-apps.document": "text/plain", "application/vnd.google-apps.presentation": "text/plain", "application/vnd.google-apps.spreadsheet": "text/csv" }[f.mimeType];
        if (!as && !/^text\/|json$|csv$/.test(f.mimeType)) return { name: f.name, error: "ModelCorp can't open this kind of file from Drive. Ask the customer to attach it to the chat." };
        if (Number(f.size ?? 0) > 5e6) return { name: f.name, error: "This file is too large to read from here." };
        return { name: f.name, text: short((await call(`${api}/${encodeURIComponent(id)}${as ? `/export?${q({ mimeType: as })}` : `?${q({ ...shared, alt: "media" })}`}`, { as: "text" })) as string) };
      },
    }),
  };
}

function analyticsTools(call: Call): ToolSet {
  const names = z.array(z.string().regex(/^[A-Za-z][\w:]*$/)).max(9);
  return {
    analytics_websites: tool({
      description: "List the websites (properties) in the customer's Google Analytics.",
      inputSchema: z.object({}),
      execute: async () => {
        const r = (await call(`https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200`)) as { accountSummaries?: { displayName: string; propertySummaries?: { property: string; displayName: string }[] }[] };
        return (r.accountSummaries ?? []).flatMap((a) => (a.propertySummaries ?? []).map((p) => ({ account: a.displayName, website: p.displayName, property: p.property })));
      },
    }),
    analytics_report: tool({
      description: "Get numbers from Google Analytics 4 between two days. Metrics include activeUsers, newUsers, sessions, screenPageViews, engagementRate, keyEvents, totalRevenue. Dimensions include date, sessionDefaultChannelGroup, sessionSource, pagePath, country, deviceCategory.",
      inputSchema: z.object({ property: z.string().regex(/^properties\/\d+$/), ...days, metrics: names.min(1), dimensions: names.default([]), limit: z.number().int().min(1).max(250).default(50) }),
      execute: async ({ property, from, to, metrics, dimensions, limit }) => {
        const cols = (l: string[]) => l.map((name) => ({ name }));
        const r = (await call(`https://analyticsdata.googleapis.com/v1beta/${property}:runReport`, { body: { dateRanges: [{ startDate: from, endDate: to }], metrics: cols(metrics), dimensions: cols(dimensions), limit: String(limit), orderBys: [dimensions.includes("date") ? { dimension: { dimensionName: "date" } } : { metric: { metricName: metrics[0] }, desc: true }] } })) as { rowCount?: number; rows?: { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] }[] };
        return { columns: [...dimensions, ...metrics], total_rows: r.rowCount ?? 0, rows: (r.rows ?? []).map((x) => [...(x.dimensionValues ?? []), ...(x.metricValues ?? [])].map((v) => v.value)) };
      },
    }),
  };
}

function microsoftTools(call: Call, permission: string): { tools: ToolSet; asks: string[] } {
  const me = "https://graph.microsoft.com/v1.0/me";
  const enc = encodeURIComponent;
  type Person = { emailAddress?: { name?: string; address?: string } };
  type Mail = { id: string; subject?: string; bodyPreview?: string; receivedDateTime?: string; from?: Person; toRecipients?: Person[]; body?: { content?: string } };
  const who = (p?: Person) => [p?.emailAddress?.name, p?.emailAddress?.address].filter(Boolean).join(" ");
  const head = (m: Mail) => ({ id: m.id, from: who(m.from), to: m.toRecipients?.map(who), subject: m.subject, date: m.receivedDateTime });
  const mail = z.object({ to: z.email().describe("One email address"), subject: z.string().max(300), body: z.string().max(20_000).describe("Plain text") });
  const message = (m: z.infer<typeof mail>) => ({ subject: m.subject, body: { contentType: "Text", content: m.body }, toRecipients: [{ emailAddress: { address: m.to } }] });
  const utc = (t: string) => ({ dateTime: new Date(t).toISOString().slice(0, 19), timeZone: "UTC" });
  const times = { from: z.iso.datetime({ offset: true }), to: z.iso.datetime({ offset: true }) };
  const tools: ToolSet = {
    outlook_search: tool({
      description: "Search the customer's Outlook email. Uses words, or fields such as 'from:ana subject:quote'. Leave empty for the latest. Returns up to 15 messages with a preview.",
      inputSchema: z.object({ search: z.string().max(300).default("") }),
      execute: async ({ search }) => {
        const words = search.replace(/["\\]/g, " ").trim();
        const r = (await call(`${me}/messages?$top=15&$select=id,subject,from,toRecipients,receivedDateTime,bodyPreview${words ? `&$search=${enc(`"${words}"`)}` : "&$orderby=receivedDateTime%20desc"}`)) as { value: Mail[] };
        return r.value.map((m) => ({ ...head(m), preview: m.bodyPreview }));
      },
    }),
    outlook_read: tool({
      description: "Read one Outlook email in full.",
      inputSchema: z.object({ id }),
      execute: async ({ id }) => {
        const m = (await call(`${me}/messages/${enc(id)}?$select=id,subject,from,toRecipients,receivedDateTime,body`, { headers: { Prefer: 'outlook.body-content-type="text"' } })) as Mail;
        return { ...head(m), body: short(m.body?.content ?? "", 20_000) };
      },
    }),
    outlook_calendar: tool({
      description: "List events in the customer's Outlook calendar between two times. Times in the answer are UTC.",
      inputSchema: z.object(times),
      execute: async ({ from, to }) => {
        const r = (await call(`${me}/calendarView?${q({ startDateTime: from, endDateTime: to, $top: "50", $orderby: "start/dateTime", $select: "id,subject,start,end,location,attendees" })}`)) as { value: { id: string; subject?: string; start?: { dateTime: string }; end?: { dateTime: string }; location?: { displayName?: string }; attendees?: Person[] }[] };
        return r.value.map((e) => ({ id: e.id, title: e.subject, start: e.start?.dateTime, end: e.end?.dateTime, location: e.location?.displayName, guests: e.attendees?.map(who) }));
      },
    }),
    onedrive_search: tool({
      description: "Search the customer's OneDrive for files.",
      inputSchema: z.object({ words: z.string().min(1).max(200) }),
      execute: async ({ words }) => {
        const r = (await call(`${me}/drive/root/search(q='${enc(words.replace(/'/g, "''"))}')?$top=25&$select=id,name,size,webUrl,lastModifiedDateTime,file`)) as { value: { id: string; name: string; size?: number; webUrl?: string; lastModifiedDateTime?: string; file?: { mimeType?: string } }[] };
        return r.value.filter((f) => f.file).map((f) => ({ id: f.id, name: f.name, type: f.file?.mimeType, changed: f.lastModifiedDateTime, link: f.webUrl }));
      },
    }),
  };
  if (permission === "read") return { tools, asks: [] };
  Object.assign(tools, {
    outlook_draft: tool({ description: "Save a draft in the customer's Outlook. Nothing is sent.", inputSchema: mail, execute: async (m) => ({ saved: true, draft: ((await call(`${me}/messages`, { body: message(m) })) as Mail).id }) }),
    outlook_send: tool({ description: "Send an email from the customer's Outlook. The customer sees it first and must approve.", inputSchema: mail, execute: async (m) => (await call(`${me}/sendMail`, { body: { message: message(m) }, as: "text" }), { sent: true }) }),
    outlook_event: tool({
      description: "Add an event to the customer's Outlook calendar. Guests get an invitation. The customer must approve.",
      inputSchema: z.object({ title: z.string().max(200), start: times.from, end: times.to, details: z.string().max(4000).optional(), guests: z.array(z.email()).max(20).optional() }),
      execute: async (e) => ({ added: true, id: ((await call(`${me}/events`, { body: { subject: e.title, start: utc(e.start), end: utc(e.end), ...(e.details && { body: { contentType: "Text", content: e.details } }), attendees: (e.guests ?? []).map((address) => ({ emailAddress: { address }, type: "required" })) } })) as { id: string }).id }),
    }),
  });
  return { tools, asks: ["outlook_draft", "outlook_send", "outlook_event"] };
}

export const appLabels: Record<string, string> = {
  shopify_sales: "Add up Shopify sales", shopify_orders: "Look up Shopify orders", shopify_products: "Look up Shopify products", shopify_customers: "Look up Shopify customers",
  quickbooks_report: "Read a QuickBooks report", quickbooks_find: "Look in QuickBooks", quickbooks_people: "Look up people in QuickBooks",
  drive_search: "Search Google Drive", drive_read: "Read a file in Google Drive",
  analytics_websites: "List websites in Google Analytics", analytics_report: "Check Google Analytics",
  outlook_search: "Search Outlook", outlook_read: "Read an email", outlook_calendar: "Check the Outlook calendar", onedrive_search: "Search OneDrive",
  outlook_draft: "Save an Outlook draft", outlook_send: "Send an email from Outlook", outlook_event: "Add an event in Outlook",
};

/** Tools of every connected app of this kind. `asks` lists the ones that wait for approval. */
export function appTools(conns: AppConnection[]) {
  const tools: ToolSet = {};
  const asks: string[] = [];
  for (const conn of conns) {
    let now: Promise<Saved> | undefined;
    const signIn = () => (now ??= fresh(conn).catch((e) => ((now = undefined), Promise.reject(e))));
    const call: Call = async (url, init = {}) => {
      const go = async (s: Saved) =>
        fetch(at(url), {
          method: init.body ? "POST" : "GET",
          headers: { Accept: init.as === "text" ? "*/*" : "application/json", ...(conn.app === "shopify" ? { "X-Shopify-Access-Token": s.access } : { Authorization: `Bearer ${s.access}` }), ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
          body: init.body ? JSON.stringify(init.body) : undefined,
          signal: AbortSignal.timeout(30_000),
        });
      let s = await signIn();
      let res = await go(s);
      if (res.status === 401) {
        now = fresh(conn, s.access);
        s = await now;
        res = await go(s);
      }
      if (!res.ok) {
        // The service's own words can hold customers' details, so only the number is kept.
        await res.body?.cancel();
        await logError(`app ${conn.app}`, new Error(`answered ${res.status}`), conn.account_id);
        throw new Error(res.status === 403 ? `${conn.name} doesn't allow this for the account that was connected.` : res.status === 429 ? `${conn.name} is asking for a pause. Try again in a minute.` : `${conn.name} answered with an error (${res.status}).`);
      }
      return init.as === "text" ? res.text() : res.json();
    };
    const place = async () => (await signIn()).place;
    if (conn.app === "microsoft") {
      const m = microsoftTools(call, conn.permission);
      Object.assign(tools, m.tools);
      asks.push(...m.asks);
    } else Object.assign(tools, conn.app === "shopify" ? shopifyTools(call, place) : conn.app === "quickbooks" ? quickbooksTools(call, place) : conn.app === "drive" ? driveTools(call) : conn.app === "analytics" ? analyticsTools(call) : {});
  }
  return { tools, asks };
}
