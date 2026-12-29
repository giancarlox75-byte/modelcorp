// Stand-ins for the outside services, so the whole app can be tested without accounts or cost.
// The database is real: Postgres with PostgREST in front, as on Supabase.
import { createHash, createHmac } from "node:crypto";
import http from "node:http";
import { execFileSync } from "node:child_process";

export const PORT = Number(process.env.SERVICES_PORT || 54400);
export const JWT_SECRET = "test-secret-that-is-at-least-32-characters";
const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
export const jwt = (claims) => {
  const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ exp: Math.floor(Date.now() / 1000) + 36000, ...claims })}`;
  return `${body}.${createHmac("sha256", JWT_SECRET).update(body).digest("base64url")}`;
};
export const sql = (q) => execFileSync("psql", ["-qtAX", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;

export const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
/** Supabase's file storage. */
export const stored = new Map();
export const log = { mail: [], ai: [], google: [], stripe: [], mcp: [], apps: [], texts: [] };
/** What the shop, accounts and Microsoft stand-ins do. */
export const apps = { key: 1, refuse: false, down: 0, tamper: false };
/** Set by tests: decides what the "model" does. */
export const ai = { reply: null, status: null, delay: 0 };
export const stripeState = { subs: [], failCancel: false, ready: false, sessions: new Map(), keys: new Map() };
export const web = { txt: {}, hosts: new Map(), active: false };

const read = (q) => new Promise((r) => { let b = ""; q.on("data", (d) => (b += d)); q.on("end", () => r(b)); });
const json = (r, o, s = 200, h = {}) => { r.writeHead(s, { "content-type": "application/json", ...h }); r.end(JSON.stringify(o)); };
const users = () => JSON.parse(sql("select coalesce(json_object_agg(id, email), '{}') from auth.users"));
export const meta = {};
const userObj = (id, email) => ({ id, aud: "authenticated", role: "authenticated", email, created_at: new Date().toISOString(), app_metadata: {}, user_metadata: meta[email] ?? {} });

function auth(q, r, path, body) {
  if (path === "/otp") {
    const { email, data } = JSON.parse(body);
    meta[email] = { ...meta[email], ...data };
    sql(`insert into auth.users (email) select ${lit(email)} where not exists (select 1 from auth.users where email = ${lit(email)})`);
    return json(r, {});
  }
  if (path.startsWith("/token")) {
    const { auth_code: email } = JSON.parse(body);
    const id = sql(`select id from auth.users where email = ${lit(email)}`);
    if (!id) return json(r, { msg: "bad" }, 400);
    return json(r, { access_token: jwt({ sub: id, role: "authenticated", email, amr: [{ method: meta[email]?.password ? "password" : "otp" }] }), refresh_token: "r", token_type: "bearer", expires_in: 36000, expires_at: Math.floor(Date.now() / 1000) + 36000, user: userObj(id, email) });
  }
  // The code in the email. The real one is random; here it's always 123456.
  if (path === "/verify") {
    const { email, token } = JSON.parse(body);
    if (token !== "123456") return json(r, { code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" }, 403);
    return auth(q, r, "/token", JSON.stringify({ auth_code: email }));
  }
  // Signing in with Google: says yes at once, as the person in ai.google.
  if (path.startsWith("/authorize")) {
    const to = new URL(new URL("http://x" + q.url).searchParams.get("redirect_to"));
    if (!ai.google) to.searchParams.set("error", "access_denied");
    else {
      sql(`insert into auth.users (email) select ${lit(ai.google)} where not exists (select 1 from auth.users where email = ${lit(ai.google)})`);
      to.searchParams.set("code", ai.google);
    }
    return r.writeHead(302, { location: to.href }).end();
  }
  if (path === "/user" && q.method === "PUT") {
    const { sub, email } = JSON.parse(Buffer.from(q.headers.authorization.split(".")[1], "base64url"));
    meta[email] = { ...meta[email], ...JSON.parse(body).data };
    return json(r, userObj(sub, email));
  }
  if (path === "/user") {
    const { sub } = JSON.parse(Buffer.from(q.headers.authorization.split(".")[1], "base64url"));
    const email = users()[sub];
    return email ? json(r, userObj(sub, email)) : json(r, { msg: "no user" }, 403);
  }
  if (path.startsWith("/admin/users/")) {
    sql(`delete from auth.users where id = ${lit(path.slice(13).split("?")[0])}`);
    return json(r, {});
  }
  json(r, {});
}

/** Speaks Anthropic's streaming format. `ai.reply(body)` returns text and tool calls. */
async function anthropic(q, r, body) {
  const b = JSON.parse(body);
  log.ai.push({ at: "anthropic", ...b });
  if (ai.status) return json(r, { type: "error", error: { type: "overloaded_error", message: "Overloaded" } }, ai.status);
  const quick = b.model.includes("haiku");
  const out = quick ? { text: ai.title ?? "Named by AI" } : await ai.reply(b);
  const usage = { input_tokens: 1000, output_tokens: 200, cache_read_input_tokens: 500, cache_creation_input_tokens: 0 };
  const content = [...(out.text ? [{ type: "text", text: out.text }] : []), ...(out.tools ?? []).map((t, i) => ({ type: "tool_use", id: `toolu_${log.ai.length}_${i}`, name: t.name, input: t.input }))];
  const stop_reason = out.tools?.length ? "tool_use" : "end_turn";
  if (!b.stream) return json(r, { id: "msg", type: "message", role: "assistant", model: b.model, content, stop_reason, stop_sequence: null, usage });
  r.writeHead(200, { "content-type": "text/event-stream" });
  const ev = (type, o) => r.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...o })}\n\n`);
  ev("message_start", { message: { id: "msg", type: "message", role: "assistant", model: b.model, content: [], stop_reason: null, stop_sequence: null, usage: { ...usage, output_tokens: 1 } } });
  for (const [index, c] of content.entries()) {
    if (c.type === "text") {
      ev("content_block_start", { index, content_block: { type: "text", text: "" } });
      for (const w of c.text.match(/\S+\s*/g) ?? []) {
        if (ai.delay) await new Promise((x) => setTimeout(x, ai.delay));
        if (r.destroyed) return;
        ev("content_block_delta", { index, delta: { type: "text_delta", text: w } });
      }
    } else {
      ev("content_block_start", { index, content_block: { type: "tool_use", id: c.id, name: c.name, input: {} } });
      ev("content_block_delta", { index, delta: { type: "input_json_delta", partial_json: JSON.stringify(c.input) } });
    }
    ev("content_block_stop", { index });
  }
  ev("message_delta", { delta: { stop_reason, stop_sequence: null }, usage: { output_tokens: 200 } });
  ev("message_stop", {});
  r.end();
}

/** OpenAI's Responses streaming format, only text. Used as the backup provider. */
function openai(r, body) {
  const b = JSON.parse(body);
  log.ai.push({ at: "openai", ...b });
  r.writeHead(200, { "content-type": "text/event-stream" });
  const ev = (type, o) => r.write(`data: ${JSON.stringify({ type, ...o })}\n\n`);
  const response = { id: "resp", created_at: 1, model: b.model, object: "response", output: [], usage: null };
  ev("response.created", { response });
  ev("response.output_item.added", { output_index: 0, item: { type: "message", id: "m1", role: "assistant", status: "in_progress", content: [] } });
  ev("response.output_text.delta", { item_id: "m1", output_index: 0, content_index: 0, delta: "Answered by the backup." });
  ev("response.output_item.done", { output_index: 0, item: { type: "message", id: "m1", role: "assistant", status: "completed", content: [{ type: "output_text", text: "Answered by the backup.", annotations: [] }] } });
  ev("response.completed", { response: { ...response, status: "completed", usage: { input_tokens: 100, output_tokens: 10, total_tokens: 110, input_tokens_details: { cached_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 } } } });
  r.end("data: [DONE]\n\n");
}

function google(q, r, path, body) {
  log.google.push({ method: q.method, path, body });
  if (path.startsWith("/auth")) {
    const u = new URL("http://x" + path).searchParams;
    r.writeHead(302, { location: `${u.get("redirect_uri")}?code=g-code&state=${encodeURIComponent(u.get("state"))}` });
    return r.end();
  }
  if (path === "/token") {
    const p = new URLSearchParams(body);
    if (p.get("grant_type") === "refresh_token") return json(r, { access_token: "g-access" });
    return json(r, { access_token: "g-access", refresh_token: "g-refresh", scope: ["gmail.readonly", "calendar.readonly", "gmail.compose", "calendar.events"].map((s) => `https://www.googleapis.com/auth/${s}`).join(" ") });
  }
  if (q.headers.authorization !== "Bearer g-access") return json(r, {}, 401);
  if (path.includes("/messages/send")) return json(r, { id: "sent1" });
  if (path.includes("/messages?")) return json(r, { messages: [{ id: "m1" }] });
  if (path.includes("/messages/m2")) return json(r, { id: "m2", payload: { mimeType: "text/html", body: { data: b64(`<p>Hello</p><style>p{}</style><b>there</b>${"<style ".repeat(300_000)}`) } } });
  if (path.includes("/messages/m1")) return json(r, { id: "m1", snippet: "Is the quote still good?", payload: { headers: [{ name: "From", value: "Ana <ana@example.com>" }, { name: "Subject", value: "Quote" }], mimeType: "text/plain", body: { data: b64("Is the quote still good?") } } });
  json(r, {}, 404);
}

/** An app registered by hand must prove itself with its secret. */
const u2 = (p, name) => p.get("client_id") === `${name}-id` && p.get("client_secret") !== `${name}-secret`;

/** Shopify, QuickBooks and Microsoft. Keys change on every refresh, and an old one stops working. */
function connected(q, r, path, body) {
  const u = new URL("http://x" + path);
  const [, host, ...rest] = u.pathname.split("/");
  const at = "/" + rest.join("/");
  const type = q.headers["content-type"] ?? "";
  const sent = !body ? {} : type.includes("json") ? JSON.parse(body) : Object.fromEntries(new URLSearchParams(body));
  log.apps.push({ host, at, method: q.method, query: Object.fromEntries(u.searchParams), sent, headers: q.headers });
  if (/oauth\/authorize|connect\/oauth2|v2.0\/authorize/.test(at)) {
    log.appChallenge = u.searchParams.get("code_challenge");
    const back = new URLSearchParams({ code: "a+b c", state: u.searchParams.get("state") });
    if (host.endsWith("myshopify.com")) {
      back.set("shop", host), back.set("host", "YWRtaW4=="), back.set("timestamp", "1");
      const sorted = new URLSearchParams([...back].sort(([a], [b]) => a.localeCompare(b))).toString().replace(/\+/g, "%20");
      back.set("hmac", createHmac("sha256", apps.tamper ? "wrong" : "SHOPIFY-secret").update(sorted).digest("hex"));
    }
    if (host.includes("intuit")) back.set("realmId", "9130");
    r.writeHead(302, { location: `${u.searchParams.get("redirect_uri")}?${back}` });
    return r.end();
  }
  if (/access_token$|tokens\/bearer$|v2.0\/token$/.test(at)) {
    if (apps.down) return apps.down--, json(r, {}, 503);
    const name = host.endsWith("myshopify.com") ? "SHOPIFY" : host.includes("intuit") ? "QUICKBOOKS" : "MICROSOFT";
    const proven = name === "QUICKBOOKS" ? q.headers.authorization === `Basic ${Buffer.from("QUICKBOOKS-id:QUICKBOOKS-secret").toString("base64")}` : sent.client_id === `${name}-id` && sent.client_secret === `${name}-secret`;
    if (!proven || apps.refuse) return json(r, { error: "invalid_client" }, 401);
    if (sent.code && sent.code !== "a+b c") return json(r, { error: "invalid_grant" }, 400);
    if (sent.code && name === "MICROSOFT" && createHash("sha256").update(sent.code_verifier).digest("base64url") !== log.appChallenge) return json(r, { error: "invalid_grant" }, 400);
    if (sent.refresh_token && sent.refresh_token !== `r${apps.key}`) return json(r, { error: "invalid_grant" }, 400);
    apps.key++;
    return json(r, { access_token: `k${apps.key}`, refresh_token: `r${apps.key}`, expires_in: 3600 });
  }
  if ((q.headers["x-shopify-access-token"] ?? q.headers.authorization?.slice(7)) !== `k${apps.key}`) return json(r, {}, 401);
  if (at.endsWith("graphql.json")) {
    const money = (amount) => ({ shopMoney: { amount, currencyCode: "USD" } });
    if (/pageInfo/.test(sent.query)) return json(r, { data: { orders: sent.variables.after ? { nodes: [{ createdAt: "2026-05-02T10:00:00Z", cancelledAt: null, test: false, currentTotalPriceSet: money("0.10") }], pageInfo: { hasNextPage: false, endCursor: null } } : { nodes: [{ createdAt: "2026-05-01T10:00:00Z", cancelledAt: null, test: false, currentTotalPriceSet: money("100.20") }, { createdAt: "2026-05-01T11:00:00Z", cancelledAt: "2026-05-01T12:00:00Z", test: false, currentTotalPriceSet: money("999.00") }], pageInfo: { hasNextPage: true, endCursor: "c1" } } } });
    return json(r, { errors: [{ message: "Access denied for customers field" }] });
  }
  if (at.includes("/reports/")) return json(r, { Header: { Currency: "USD", ReportBasis: "Accrual" }, Columns: { Column: [{ ColTitle: "" }, { ColTitle: "Total" }] }, Rows: { Row: [{ Header: { ColData: [{ value: "Income" }, { value: "" }] }, Rows: { Row: [{ ColData: [{ value: "Shelves" }, { value: "820.00" }], type: "Data" }] }, Summary: { ColData: [{ value: "Total Income" }, { value: "820.00" }] } }] } });
  if (at.endsWith("/query")) return json(r, { QueryResponse: { Customer: [{ DisplayName: "O'Brien", Balance: 40 }], Invoice: [{ DocNumber: "1041", TxnDate: "2026-04-01", DueDate: "2026-05-01", CustomerRef: { name: "Bell Ltd" }, TotalAmt: 300, Balance: 120 }] } });
  if (at.endsWith("/sendMail")) return r.writeHead(202).end();
  if (at.endsWith("/me/messages")) return json(r, { value: [{ id: "AAMk=", subject: "Delivery", from: { emailAddress: { name: "Ana", address: "ana@example.com" } }, bodyPreview: "When will it arrive?" }] });
  json(r, {}, 404);
}

function mcp(q, r, path, body) {
  const base = `http://localhost:${PORT}`;
  if (path.startsWith("/.well-known/oauth-protected-resource")) return json(r, { resource: `${base}${path.split("oauth-protected-resource")[1] || "/mcp"}`, authorization_servers: [base] });
  if (path.startsWith("/.well-known/")) return json(r, { issuer: base, authorization_endpoint: `${base}/authorize`, token_endpoint: `${base}/mcp-token`, registration_endpoint: `${base}/register`, response_types_supported: ["code"], grant_types_supported: ["authorization_code", "refresh_token"], code_challenge_methods_supported: ["S256"], token_endpoint_auth_methods_supported: ["none", "client_secret_post"] });
  if (path === "/register") return json(r, { ...JSON.parse(body), client_id: "client1" }, 201);
  if (path.startsWith("/authorize")) {
    const u = new URL("http://x" + path).searchParams;
    log.challenge = u.get("code_challenge");
    r.writeHead(302, { location: `${u.get("redirect_uri")}?code=mcp-code&state=${encodeURIComponent(u.get("state"))}` });
    return r.end();
  }
  if (path === "/mcp-token") {
    const p = new URLSearchParams(body);
    if (p.get("code") && createHash("sha256").update(p.get("code_verifier")).digest("base64url") !== log.challenge) return json(r, { error: "invalid_grant" }, 400);
    if (u2(p, "HUBSPOT")) return json(r, { error: "invalid_client" }, 401);
    return json(r, { access_token: "mcp-access", refresh_token: "mcp-refresh", token_type: "bearer", expires_in: 3600 });
  }
  if (q.headers.authorization !== "Bearer mcp-access") return json(r, {}, 401, { "www-authenticate": `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource${path}"` });
  if (q.method !== "POST") return r.writeHead(405).end();
  const m = JSON.parse(body);
  log.mcp.push(m);
  const done = (result) => json(r, { jsonrpc: "2.0", id: m.id, result });
  if (m.method === "initialize") return done({ protocolVersion: m.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "shop", version: "1" } });
  if (m.method === "tools/list") {
    const inputSchema = { type: "object", properties: { id: { type: "string" } } };
    return done({ tools: [{ name: "list_orders", description: "List orders", inputSchema, annotations: { readOnlyHint: true } }, { name: "refund_order", description: "Refund an order", inputSchema }] });
  }
  if (m.method === "tools/call") return done({ content: [{ type: "text", text: `ran ${m.params.name}` }] });
  if (m.id === undefined) return r.writeHead(202).end();
  json(r, { jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "Method not found" } });
}

function stripe(q, r, path, body) {
  const p = new URLSearchParams(body);
  const payee = q.headers["stripe-account"];
  log.stripe.push({ method: q.method, path, payee, body: Object.fromEntries(p) });
  if (path === "/v1/accounts") return json(r, { id: "acct_1", object: "account", charges_enabled: false });
  if (path === "/v1/accounts/acct_1") return json(r, { id: "acct_1", object: "account", charges_enabled: stripeState.ready });
  if (path === "/v1/account_links") return json(r, { object: "account_link", url: `http://localhost:${PORT}/v1/hosted?to=${encodeURIComponent(p.get("return_url"))}` });
  if (payee && path.startsWith("/v1/checkout/sessions")) {
    const [, id, act] = /sessions\/([^/?]+)\/?(\w*)/.exec(path) ?? [];
    if (!id) {
      const key = q.headers["idempotency-key"];
      if (!stripeState.keys.has(key)) {
        const s = { id: `cs_${stripeState.sessions.size + 1}`, object: "checkout.session", status: "open", payment_status: "unpaid", payment_intent: null, amount_total: Number(p.get("line_items[0][price_data][unit_amount]")), metadata: { invoice: p.get("metadata[invoice]") } };
        s.url = `http://localhost:${PORT}/v1/hosted?to=${encodeURIComponent(p.get("success_url"))}`;
        stripeState.sessions.set(s.id, s);
        stripeState.keys.set(key, s.id);
      }
      return json(r, stripeState.sessions.get(stripeState.keys.get(key)));
    }
    const s = stripeState.sessions.get(id);
    if (!s) return json(r, { error: { message: "No such session", type: "invalid_request_error" } }, 404);
    if (act === "expire") s.status = "expired";
    return json(r, s);
  }
  if (path.startsWith("/v1/hosted")) return r.writeHead(302, { location: new URL("http://x" + path).searchParams.get("to") }).end();
  if (path === "/v1/customers") return json(r, { id: `cus_${log.stripe.filter((x) => x.path === path).length}`, object: "customer" });
  if (path === "/v1/checkout/sessions") return json(r, { id: "cs_1", object: "checkout.session", url: `http://localhost:${PORT}/v1/hosted?to=${encodeURIComponent(p.get("success_url"))}` });
  if (path === "/v1/billing_portal/sessions") return json(r, { id: "bps_1", url: `http://localhost:${PORT}/v1/hosted?to=${encodeURIComponent(p.get("return_url") + "?portal=1")}` });
  if (path.startsWith("/v1/subscriptions?")) return json(r, { object: "list", data: stripeState.subs, has_more: false, url: "/v1/subscriptions" });
  if (q.method === "DELETE") {
    if (stripeState.failCancel) return json(r, { error: { message: "no", type: "api_error" } }, 400);
    stripeState.subs = stripeState.subs.map((s) => ({ ...s, status: "canceled" }));
    return json(r, stripeState.subs[0]);
  }
  json(r, { error: { message: "unknown" } }, 404);
}

function cloudflare(q, r, path, body) {
  const [, id] = /custom_hostnames\/(\w+)/.exec(path) ?? [];
  const show = (h) => ({ ...h, status: web.active ? "active" : "pending", ssl: { status: web.active ? "active" : "pending_validation" } });
  if (q.method === "POST") {
    const { hostname } = JSON.parse(body);
    if ([...web.hosts.values()].some((h) => h.hostname === hostname)) return json(r, { success: false, result: null, errors: [{ code: 1406 }] }, 409);
    const h = { id: `h${web.hosts.size + 1}`, hostname };
    web.hosts.set(h.id, h);
    return json(r, { success: true, result: show(h) }, 201);
  }
  if (q.method === "DELETE") return web.hosts.delete(id), json(r, { id });
  if (id) return json(r, { success: true, result: web.hosts.has(id) ? show(web.hosts.get(id)) : null }, web.hosts.has(id) ? 200 : 404);
  const name = new URL("http://x" + path).searchParams.get("hostname");
  json(r, { success: true, result: [...web.hosts.values()].filter((h) => h.hostname === name).map(show) });
}

async function storage(q, r, path) {
  const parts = [];
  for await (const d of q) parts.push(d);
  const body = Buffer.concat(parts);
  if (!q.headers.authorization?.includes(".")) return json(r, {}, 401);
  if (path === "/object/list/files") return json(r, [...stored.keys()].filter((k) => k.startsWith(JSON.parse(body).prefix + "/")).map((k) => ({ name: k.split("/")[1] })));
  if (q.method === "DELETE") return JSON.parse(body).prefixes.forEach((k) => stored.delete(k)), json(r, []);
  const key = path.replace(/^\/object\/files\//, "").split("?")[0];
  if (q.method === "POST") return stored.set(key, { body, type: q.headers["content-type"] }), json(r, { Id: "x", Key: `files/${key}` });
  const f = stored.get(key);
  if (!f) return json(r, { statusCode: "404", error: "not_found", message: "Object not found" }, 400);
  r.writeHead(200, { "content-type": f.type }).end(f.body);
}

export const server = http.createServer(async (q, r) => {
  if (q.url.startsWith("/storage/v1")) return storage(q, r, q.url.slice(11));
  const body = q.url.startsWith("/rest/") ? "" : await read(q);
  const cut = (p) => q.url.slice(p.length);
  try {
    if (q.url.startsWith("/rest/v1")) {
      const up = http.request({ port: Number(process.env.REST_PORT || 54401), method: q.method, path: cut("/rest/v1"), headers: q.headers }, (x) => { r.writeHead(x.statusCode, x.headers); x.pipe(r); });
      up.on("error", () => r.destroy());
      return void q.pipe(up);
    }
    if (q.url.startsWith("/auth/v1")) return auth(q, r, cut("/auth/v1").split("?redirect")[0], body);
    if (q.url.startsWith("/anthropic/")) return await anthropic(q, r, body);
    if (q.url.startsWith("/cloudflare/")) return cloudflare(q, r, q.url, body);
    if (q.url.startsWith("/dns?")) return json(r, { Status: 0, Answer: (web.txt[new URL("http://x" + q.url).searchParams.get("name")] ?? []).map((data) => ({ type: 16, data: `"${data}"` })) });
    if (q.url.startsWith("/resend/")) return log.mail.push(JSON.parse(body)), json(r, { id: "mail" });
    if (q.url.startsWith("/twilio/")) return log.texts.push(Object.fromEntries(new URLSearchParams(body))), json(r, { sid: "SM1" }, 201);
    if (q.url.startsWith("/openai/images")) return json(r, { created: 1, data: [{ b64_json: PNG.toString("base64") }] });
    if (q.url.startsWith("/openai/")) return openai(r, body);
    if (q.url.startsWith("/apps/") && !q.url.startsWith("/apps/mcp-")) return connected(q, r, cut("/apps"), body);
    if (q.url.startsWith("/google")) return google(q, r, cut("/google"), body);
    if (q.url.startsWith("/v1/")) return stripe(q, r, q.url, body);
    return mcp(q, r, q.url, body);
  } catch (e) {
    console.error("stand-in failed", q.url, e);
    if (!r.headersSent) json(r, { error: String(e) }, 500);
  }
});
