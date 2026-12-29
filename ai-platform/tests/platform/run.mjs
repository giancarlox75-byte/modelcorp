import { createRequire } from "node:module";
import { createHmac } from "node:crypto";
import { strToU8, zipSync } from "fflate";
import { calculate } from "../../src/lib/platform/calc.ts";
import * as clock from "../../src/lib/platform/clock.ts";
import { request } from "node:http";
import { ai, jwt, log, meta, PNG, PORT, server, sql, stored, stripeState, web } from "./services.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = "http://localhost:3101";
const results = [];
const ok = (name, pass, detail = "") => {
  results.push(pass);
  console.log(pass ? "  ok  " : " FAIL ", name, pass ? "" : detail);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(f, ms = 15000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) if (await f()) return true;
  return false;
}
server.listen(PORT);
await until(() => fetch(BASE + "/login").then((r) => r.ok, () => false), 30000);

const browser = await chromium.launch();
const problems = [];
async function person(email, plan = "", ask = "") {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, timezoneId: "America/New_York" });
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => problems.push(`${email} ${p.url()}: ${e.message}`));
  p.on("console", (m) => m.type() === "error" && !/status of 4\d\d|Blocked script execution|Refused to execute the redirect/.test(m.text()) && problems.push(`${email} ${p.url()}: ${m.text()}`));
  // What the home page keeps when it can't answer.
  if (ask) await p.addInitScript((a) => { try { sessionStorage.ran || (localStorage.setItem("mc-ask", a), (sessionStorage.ran = 1)); } catch {} }, ask);
  await p.goto(`${BASE}/signup${plan}`);
  await p.fill("#email", email);
  await p.click(".auth-form button[type=submit]");
  await p.waitForSelector(".notice");
  await p.goto(`${BASE}/auth/callback?code=${encodeURIComponent(email)}`);
  return p;
}
const shot = (p, name) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
const settled = (p) => until(async () => !["Working", "Stopping"].includes(await p.innerText(".chat .working").catch(() => "Working")));
const lastText = (b) => { const m = b.messages.at(-1); return typeof m.content === "string" ? m.content : m.content.map((c) => c.text ?? c.type).join(" "); };
const last = () => log.ai.filter((x) => x.at === "anthropic" && !x.model.includes("haiku")).at(-1);
async function say(p, text) {
  await p.fill(".composer textarea", text);
  await p.click(".composer button[type=submit]");
}

try {
  console.log("Setting up");
  const p = await person("owner@example.com", "?plan=pro", "Find what I'm missing");
  ok("a new person lands in setup", p.url() === `${BASE}/app/welcome`, p.url());
  await p.goto(`${BASE}/app`);
  ok("the app waits for setup", p.url().includes("/welcome"));
  await shot(p, "setup-1");
  await p.click("button[value=business]");
  await p.fill("#name", "Acme Kitchens");
  await p.fill("#goals", "Remodel kitchens. Win more of the quotes we send.");
  await p.click("text=Continue");
  await p.waitForURL(/step=3/);
  await p.click("button:has-text('Connect Gmail')");
  await p.waitForURL(/result=connected/);
  ok("Google connects during setup", (await p.innerText(".conns")).includes("Connected"));
  await shot(p, "setup-3");
  ok("the saved sign-in is encrypted", sql("select secret from connections").startsWith("v1.") && !sql("select secret from connections").includes("refresh"));
  await p.click("a:has-text('Continue')");
  await p.fill("#project", "Spring quotes");
  await p.fill("#goal", "Win three more jobs");
  await p.click("text=Open ModelCorp");
  await p.waitForURL(/settings/);
  ok("someone who chose Pro is shown the paid plans", (await p.innerText(".upgrades")).includes("$29 a month"));

  console.log("Chat");
  await p.click("text=Projects");
  await p.click("text=Spring quotes");
  await p.click("text=New chat in this project");
  await p.waitForSelector(".newchat");
  ok("the request typed before signing up is waiting", (await p.inputValue(".composer textarea")) === "Find what I'm missing");
  await shot(p, "new-chat");
  ai.reply = (b) => {
    const t = lastText(b);
    if (t.includes("tool_result")) return { text: "Here is **what I found**. ![x](https://evil.example/leak.png)\n\n| Quote | Value |\n|---|---|\n| Ana | $18,400 |" };
    return { tools: [
      { name: "set_plan", input: { steps: [{ title: "Search your inbox", status: "doing" }, { title: "Save a report", status: "todo" }] } },
      { name: "gmail_search", input: { query: "subject:quote" } },
      { name: "remember", input: { fact: "Acme sells kitchens", only_this_project: false } },
      { name: "create_document", input: { title: "Open quotes", kind: "document", content: "# Open quotes\n\nAna is waiting for a reply." } },
    ] };
  };
  await say(p, "Find what I'm missing");
  await p.waitForURL(/\/app\/c\//);
  const chat = p.url().split("/").pop();
  await p.waitForSelector(".md table");
  await settled(p);
  await shot(p, "chat");
  const seen = await p.innerText(".turns");
  ok("the reply shows its plan, steps and finished document", ["Search your inbox", "Search Gmail", "Open quotes", "$18,400"].every((x) => seen.includes(x)), seen);
  ok("pictures from the AI are never loaded", (await p.locator(".turns img").count()) === 0);
  const first = log.ai.find((x) => x.at === "anthropic" && !x.model.includes("haiku"));
  const sys = JSON.stringify(first.system);
  ok("the AI knows the workspace, goal, project and connections", ["Acme Kitchens", "Win more of the quotes", "Win three more jobs", "Gmail"].every((x) => sys.includes(x)), sys.slice(-900));
  ok("it uses the current Claude model with search and fallbacks", first.model === "claude-opus-5-6" && first.tools.some((t) => t.type === "web_search_20260318") && first.fallbacks === "default", JSON.stringify([first.model, first.fallbacks, first.tools.map((t) => t.type ?? t.name)]));
  ok("email content came back to the AI", JSON.stringify(last().messages).includes("ana@example.com"));
  await until(() => sql(`select title from chats where id='${chat}'`) === "Named by AI");
  ok("the chat is named", sql(`select title from chats where id='${chat}'`) === "Named by AI");
  ok("cost is recorded per call", Number(sql("select sum(cost_micros) from usage")) > 0 && sql("select count(*) from usage where purpose='chat'") === "2");
  // (1000 uncached... the provider reports 1000 new + 500 cached input, 200 output) at $4 / $0.20 / $20
  ok("the cost is right", sql("select distinct cost_micros from usage where purpose='chat'") === String(1000 * 4 + 500 * 0.2 + 200 * 20), sql("select distinct cost_micros from usage where purpose='chat'"));

  console.log("Approvals");
  const mail = { to: "ana@example.com", subject: "Your quote", body: "Hi Ana, yes, it still stands." };
  ai.reply = (b) => (JSON.stringify(b.messages.at(-1)).includes("tool_result") ? { text: "Finished." } : { tools: [{ name: "gmail_send", input: mail }] });
  const sends = () => log.google.filter((g) => g.path.includes("/messages/send")).length;
  await say(p, "Reply to Ana");
  await p.waitForSelector(".approve");
  await shot(p, "approval");
  ok("an email waits for approval, shown in full", sends() === 0 && (await p.innerText(".approve")).includes(mail.body));
  await p.reload();
  await p.waitForSelector(".approve");
  await p.click(".approve >> text=Decline");
  await p.waitForSelector("text=Finished.");
  await settled(p);
  ok("declining sends nothing, and the AI is told", sends() === 0 && /declined|denied/i.test(JSON.stringify(last().messages.at(-1))), JSON.stringify(last().messages.at(-1)));

  await say(p, "Try again");
  await p.waitForSelector(".approve");
  await settled(p);
  const bad = await p.evaluate(async (id) => (await fetch("/api/chat", { method: "POST", body: JSON.stringify({ chatId: id, ask: { approvals: [{ id: "made-up", approved: true }] } }) })).status, chat);
  ok("a made-up approval is refused", bad === 409 && sends() === 0, String(bad));
  const aid = sql(`select p->'approval'->>'id' from messages, json_array_elements(parts) p where chat_id='${chat}' and p->>'state'='approval-requested'`);
  await p.click(".approve >> text=Approve");
  await until(() => sends() === 1);
  await until(async () => (await p.locator("text=Finished.").count()) === 2);
  await settled(p);
  const raw = Buffer.from(JSON.parse(log.google.find((g) => g.path.includes("/send")).body).raw, "base64url").toString();
  ok("approving sends exactly what was shown", raw.includes("To: ana@example.com") && raw.includes(Buffer.from(mail.body).toString("base64")), raw);
  const again = await p.evaluate(async ([id, a]) => (await fetch("/api/chat", { method: "POST", body: JSON.stringify({ chatId: id, ask: { approvals: [{ id: a, approved: true }] } }) })).status, [chat, aid]);
  await sleep(500);
  ok("an approval can't be used twice", again === 409 && sends() === 1, `${again} ${sends()}`);
  ok("decisions are in the activity log", sql("select string_agg(outcome, ',' order by id) from activity where action='Send an email'") === "declined,approved,done", sql("select string_agg(outcome, ',' order by id) from activity where action='Send an email'"));

  await say(p, "Once more");
  await p.waitForSelector(".approve");
  await settled(p);
  ai.reply = () => ({ text: "Moving on." });
  await say(p, "Never mind");
  await p.waitForSelector("text=Moving on.");
  ok("moving on counts as a no", (await p.locator(".approve").count()) === 0 && sends() === 1);

  console.log("Stop, pause, backup and limits");
  await settled(p);
  ai.delay = 150;
  ai.reply = () => ({ text: "word ".repeat(400) });
  await say(p, "Write a lot");
  await p.waitForSelector("text=word word word");
  const busy = await p.evaluate(async (id) => (await fetch("/api/chat", { method: "POST", body: JSON.stringify({ chatId: id, timezone: "Not/AZone", ask: { text: "second" } }) })).status, chat);
  ok("one reply at a time in a chat", busy === 409, String(busy));
  await p.click(".composer button[aria-label=Stop]");
  const t0 = Date.now();
  await p.waitForSelector(".composer button[aria-label=Send]");
  ok("Stop works within a few seconds", Date.now() - t0 < 9000, String(Date.now() - t0));
  await until(() => sql("select count(*) from usage where purpose='stopped'") === "1");
  ok("a stopped reply is kept and still counted", sql("select count(*) from usage where purpose='stopped'") === "1" && sql(`select parts::text from messages where chat_id='${chat}' order by seq desc limit 1`).includes("word word"));

  await say(p, "Another long one");
  await sleep(2000);
  await p.goto("about:blank");
  await sleep(1000);
  ok("closing the page doesn't stop the work", sql(`select busy_until > now() from chats where id='${chat}'`) === "t");
  await p.goto(`${BASE}/app/c/${chat}`);
  ok("coming back shows it still working", (await p.innerText(".chat .working")) === "Working");
  await p.click(".composer button[aria-label=Stop]");
  await p.waitForSelector(".composer button[aria-label=Send]");
  ai.delay = 0;

  ai.status = 529;
  await say(p, "Is anyone there?");
  await p.waitForSelector("text=Answered by the backup.");
  ok("a second provider takes over when the first is down", log.ai.at(-1).at === "openai" || log.ai.some((x) => x.at === "openai"));
  ok("it is charged at its own price", sql("select cost_micros from usage where model='backup'") === "140", sql("select cost_micros from usage where model='backup'"));
  ai.status = null;
  await settled(p);

  ok("Claude Fable is offered but kept for paid plans", (await p.locator(".picker option[value=claude-fable-5-2]").isDisabled()) && (await p.locator(".picker option").count()) === 6);
  await p.selectOption(".picker select", "claude-sonnet-5-6");
  ai.reply = () => ({ text: "Sonnet here." });
  await say(p, "Use my model");
  await p.waitForSelector("text=Sonnet here.");
  ok("the customer's chosen model answers", last().model === "claude-sonnet-5-6", last().model);
  await settled(p);
  await p.reload();
  ok("the choice is remembered", await until(async () => (await p.inputValue(".picker select")) === "claude-sonnet-5-6"));
  const sneaky = await p.evaluate(async (chatId) => { const r = await fetch("/api/chat", { method: "POST", body: JSON.stringify({ chatId, model: "claude-fable-5-2", ask: { text: "hi" } }) }); return [r.status, (await r.json()).error]; }, chat);
  ok("the server refuses a model the plan doesn't include", sneaky[0] === 402 && sneaky[1].includes("Pro and Business"), JSON.stringify(sneaky));
  await p.selectOption(".picker select", "auto");

  const acct = sql("select account_id from members where email='owner@example.com'");
  ai.reply = (b) => (JSON.stringify(b.messages.at(-1)).includes("tool_result") ? { text: "Combined." } : JSON.stringify(b.system).includes("You research") ? { text: "Specialist says so." } : { tools: [{ name: "ask_specialist", input: { role: "researcher", brief: "Find the three largest competitors nearby." } }] });
  await say(p, "Use a specialist");
  await p.waitForSelector("text=Combined.");
  ok("specialists run on the cheaper model", sql("select model from usage where purpose like 'specialist%' limit 1") === "claude-sonnet-5-6");
  await settled(p);

  sql(`insert into usage (account_id, model, purpose, cost_micros) values ('${acct}', 'x', 'test', 1000000)`);
  const calls = log.ai.length;
  await p.reload();
  ok("out of credits: the box says so", (await p.innerText(".composer")).includes("used this month"));
  const limited = await p.evaluate(async (id) => (await fetch("/api/chat", { method: "POST", body: JSON.stringify({ chatId: id, ask: { text: "hi" } }) })).status, chat);
  ok("out of credits: the server refuses too", limited === 402 && log.ai.length === calls, String(limited));

  console.log("Billing");
  const hook = async (type, object, secret = "whsec_test") => {
    const body = JSON.stringify({ id: "evt", object: "event", type, data: { object } });
    const t = Math.floor(Date.now() / 1000);
    const v1 = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
    return (await fetch(`${BASE}/api/stripe`, { method: "POST", body, headers: { "stripe-signature": `t=${t},v1=${v1}` } })).status;
  };
  await p.goto(`${BASE}/app/settings`);
  await p.click("text=$99 a month");
  await p.waitForURL(/billing=done/);
  const cs = log.stripe.find((s) => s.path === "/v1/checkout/sessions").body;
  ok("checkout asks for the right price", cs["line_items[0][price]"] === "price_bm" && cs.mode === "subscription", JSON.stringify(cs));
  ok("returning from checkout doesn't unlock anything by itself", sql(`select plan from accounts where id='${acct}'`) === "starter");
  const sub = { id: "sub_1", object: "subscription", status: "active", created: 1, cancel_at: null, cancel_at_period_end: false, customer: "cus_1", items: { data: [{ price: { id: "price_bm" }, current_period_end: 1900000000 }] } };
  stripeState.subs = [sub];
  ok("a forged webhook is refused", (await hook("customer.subscription.created", sub, "wrong")) === 400 && sql(`select plan from accounts where id='${acct}'`) === "starter");
  await hook("customer.subscription.created", sub);
  ok("a real one turns the plan on", sql(`select plan||billing_period from accounts where id='${acct}'`) === "businessmonthly");
  await p.reload();
  await shot(p, "settings");
  ok("credits rise at once", (await p.innerText("#plan")).includes("5,000"));
  await p.click("text=Change plan, card or cancel");
  await p.waitForURL(/portal=1/);

  console.log("Team");
  await p.fill("#email", "mate@example.com");
  await p.click(".inline button:has-text('Add')");
  await p.waitForSelector("text=joins this workspace");
  const m = await person("mate@example.com");
  await m.goto(`${BASE}/app/c/${chat}`);
  const joined = await m.innerText("body");
  ok("an invited teammate joins and sees shared chats", joined.includes("Moving on."), `${m.url()} ${joined.slice(0, 300)}`);
  await m.goto(`${BASE}/app/connections`);
  ok("teammates can't change connections", (await m.innerText(".app-page")).includes("Only the workspace owner"));
  await m.goto(`${BASE}/app/settings`);
  ok("teammates can't see billing or deletion", (await m.locator("text=Change plan").count()) === 0 && (await m.locator("text=Delete this workspace").count()) === 0);
  ok("teammates can't export", (await m.evaluate(async () => (await fetch("/api/export")).status)) === 403);

  console.log("Keeping customers apart");
  const x = await person("stranger@example.com");
  await x.goto(`${BASE}/app`);
  await x.click("button[value=individual]");
  for (const path of [`/app/c/${chat}`, `/app/documents/${sql("select id from documents limit 1")}`, `/app/projects/${sql("select id from projects limit 1")}`]) {
    sql("update accounts set onboarded_at = now()");
    const res = await x.goto(BASE + path);
    const told = await x.waitForSelector("text=This page is missing", { timeout: 5000 }).then(() => true, () => false);
    ok(`a stranger can't open ${path.split("/")[2]}`, res.status() === 404 && told, `${res.status()} ${(await x.innerText("body")).slice(0, 200)}`);
  }
  const theft = await x.evaluate(async (id) => (await fetch("/api/chat", { method: "POST", body: JSON.stringify({ chatId: id, ask: { text: "hi" } }) })).status, chat);
  ok("a stranger can't write in another chat", theft === 409 && !sql(`select string_agg(parts::text,'') from messages where chat_id='${chat}'`).includes('"text":"hi"'), String(theft));
  ok("the admin page is hidden from customers", (await (await x.goto(`${BASE}/app/admin`)).text()).includes("This page is missing"));
  const direct = (token, path, init = {}) => fetch(`http://localhost:${PORT}/rest/v1${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "return=representation", ...init.headers } });
  const sid = sql("select id from auth.users where email='stranger@example.com'");
  const oid = sql("select id from auth.users where email='owner@example.com'");
  const mine = jwt({ sub: oid, role: "authenticated" });
  const theirs = jwt({ sub: sid, role: "authenticated" });
  ok("the database itself hides other accounts", (await (await direct(theirs, "/messages")).json()).length === 0 && (await (await direct(theirs, "/accounts")).json()).length === 1);
  ok("an owner can read their own rows", (await (await direct(mine, "/messages?limit=1")).json()).length === 1);
  const cheat = await direct(theirs, `/accounts?id=neq.${acct}`, { method: "PATCH", body: '{"plan":"business"}' });
  ok("nobody can change their own plan in the database", cheat.status === 403, String(cheat.status));
  ok("nobody can read a saved sign-in", (await direct(mine, "/connections?select=secret")).status === 403);
  ok("server functions are closed to customers", (await direct(mine, "/rpc/admin_summary", { method: "POST", body: "{}" })).status === 403 && (await fetch(`http://localhost:${PORT}/rest/v1/accounts`)).status === 401);

  console.log("Other apps (MCP)");
  await p.goto(`${BASE}/app/connections`);
  await p.click(".custom summary");
  await p.fill("#c-name", "Shop");
  await p.fill("#c-url", "http://192.168.0.1/mcp");
  await p.click(".custom button[type=submit]");
  await p.waitForSelector("text=Enter a public address");
  ok("private addresses are refused", sql("select count(*) from connections where kind='mcp'") === "0");
  await p.fill("#c-name", "Shop");
  await p.fill("#c-url", `http://localhost:${PORT}/mcp`);
  await p.click(".custom button[type=submit]");
  await p.waitForURL(/result=connected/);
  await shot(p, "connections");
  ok("an MCP app connects by signing in there", sql("select status from connections where kind='mcp'") === "connected");
  const forged = await p.goto(`${BASE}/app/connections/callback?code=x&state=${sql("select id from connections where kind='mcp'")}.forged`);
  ok("a forged sign-in return is refused", forged.url().includes("result=error"));
  sql("update connections set status='connected' where kind='mcp'");
  const shop = () => last().tools.find((t) => t.name?.endsWith("list_orders"))?.name;
  ai.reply = (b) => (JSON.stringify(b.messages.at(-1)).includes("tool_result") ? { text: "Orders read." } : { tools: [{ name: b.tools.find((t) => t.name?.endsWith("list_orders")).name, input: { id: "7" } }] });
  await p.goto(`${BASE}/app/c/${chat}`);
  await say(p, "Any new orders?");
  await p.waitForSelector(".approve");
  ok("an app you added yourself asks even to read", !log.mcp.some((c) => c.method === "tools/call") && (await p.innerText(".approve")).includes("Shop: list orders"), await p.innerText(".approve"));
  await settled(p);
  await p.click(".approve >> text=Approve");
  await p.waitForSelector("text=Orders read.");
  ok("once approved, it runs", log.mcp.some((c) => c.method === "tools/call" && c.params.name === "list_orders") && Boolean(shop()));
  await settled(p);
  await p.goto(`${BASE}/app/connections`);
  const row = p.locator(".conns > li", { hasText: "Shop" });
  await row.locator("input[value=read]").check();
  await row.locator("text=Save").click();
  await until(() => sql("select permission from connections where kind='mcp'") === "read");
  ai.reply = () => ({ text: "Looked." });
  await p.goto(`${BASE}/app/c/${chat}`);
  await say(p, "Look again");
  await p.waitForSelector("text=Looked.");
  ok("read only removes everything that can change things", !last().tools.some((t) => t.name?.endsWith("refund_order")) && last().tools.some((t) => t.name?.endsWith("list_orders")));
  await settled(p);

  console.log("Routines");
  ai.reply = (b) => (JSON.stringify(b.messages.at(-1)).includes("tool_result") ? { text: "Routine saved." } : { tools: [{ name: "create_routine", input: { title: "Weekly review", request: "Review my inbox and list open quotes.", every: "week" } }] });
  await say(p, "Do this every week");
  await p.waitForSelector(".approve");
  await settled(p);
  await p.click(".approve >> text=Approve");
  await p.waitForSelector("text=Routine saved.");
  await settled(p);
  ok("a routine is made only after approval", sql("select every from routines") === "week");
  const cron = (s) => fetch(`${BASE}/api/cron`, { method: "POST", headers: { authorization: `Bearer ${s}` } });
  ok("the scheduler is locked", (await cron("wrong")).status === 401);
  sql("update routines set next_run_at = now() - interval '1 minute'");
  ai.reply = () => ({ text: "Weekly review done." });
  const [a, b] = await Promise.all([cron("cron-test"), cron("cron-test")].map(async (r) => (await r).json()));
  ok("a due routine runs once, even if two schedulers call", a.started + b.started === 1, JSON.stringify([a, b]));
  await until(() => sql(`select parts::text from messages where chat_id='${chat}' order by seq desc limit 1`).includes("Weekly review done."));
  ok("its result is in the chat", sql(`select parts::text from messages where chat_id='${chat}' order by seq desc limit 1`).includes("Weekly review done.") && sql("select next_run_at > now() + interval '6 days' from routines") === "t");

  await p.goto(`${BASE}/app/settings`);
  await p.click("button:has-text('Pause ModelCorp')");
  await p.waitForSelector(".paused");
  const paused = await p.evaluate(async (id) => (await fetch("/api/chat", { method: "POST", body: JSON.stringify({ chatId: id, ask: { text: "hi" } }) })).status, chat);
  ok("Pause stops everything", paused === 423, String(paused));
  await p.click(".paused button");

  console.log("Documents, activity and admin");
  sql(`insert into documents (account_id, title, kind, content) values ('${acct}', 'My site', 'website', '<h1>Hi</h1><script>parent.document.title="hacked"</script>')`);
  await p.goto(`${BASE}/app/documents`);
  await p.click("text=My site");
  await p.waitForSelector("iframe");
  await sleep(300);
  ok("a generated website can't run scripts", (await p.title()) !== "hacked");
  await p.goto(`${BASE}/app/documents`);
  await p.click("text=Open quotes");
  await p.waitForSelector(".doc");
  await shot(p, "document");
  await p.goto(`${BASE}/app/activity`);
  await shot(p, "activity");
  const acts = await p.innerText(".acts");
  ok("activity lists what happened, in words", acts.includes("Declined by you") && acts.includes("Your quote") && !acts.includes("{"), acts.slice(0, 500));
  await p.goto(`${BASE}/app/settings`);
  await p.fill("#message", "Love it, but add Shopify.");
  await p.click("form:has(#message) button");
  await p.waitForSelector("text=Thank you.");
  await p.goto(`${BASE}/app/admin`);
  const admin = await p.innerText(".admin");
  ok("admin shows revenue, cost, errors and feedback", ["$99", "claude-opus-5-6", "add Shopify", "Set up"].every((t) => admin.includes(t)), admin);
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/admin.png`, fullPage: true });
  const dump = await p.evaluate(async () => (await fetch("/api/export")).json());
  ok("export has the data and no secrets", dump.messages.length > 5 && !JSON.stringify(dump).includes("v1."));

  console.log("Files");
  const tools = (...t) => (b) => (JSON.stringify(b.messages.at(-1)).includes("tool_result") ? { text: `All set ${log.ai.length}.` } : { tools: t });
  const turn = async (text, reply, approve) => {
    ai.reply = reply;
    const n = await p.locator(".turn-assistant").count();
    await say(p, text);
    if (approve !== undefined) {
      await p.waitForSelector(".approve");
      await settled(p);
      const card = await p.innerText(".approve");
      await p.click(`.approve >> text=${approve ? "Approve" : "Decline"}`);
      await until(async () => (await p.locator(".approve").count()) === 0);
      await p.waitForSelector(".composer button[aria-label=Send]");
      await settled(p);
      return card;
    }
    await until(async () => (await p.locator(".turn-assistant").count()) > n);
    await p.waitForSelector(".composer button[aria-label=Send]");
    await settled(p);
  };
  const result = () => JSON.stringify(last().messages.at(-1));
  await p.goto(`${BASE}/app`);
  const sheet = Buffer.from(zipSync({
    "xl/workbook.xml": strToU8('<workbook><sheets><sheet name="People &amp; prices" sheetId="1"/></sheets></workbook>'),
    "xl/sharedStrings.xml": strToU8("<sst><si><t>Name</t></si><si><r><t>Bo </t></r><r><t>Bell</t></r></si></sst>"),
    "xl/styles.xml": strToU8('<styleSheet><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>'),
    "xl/worksheets/sheet1.xml": strToU8('<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Since, roughly</t></is></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2"><v>12.5</v></c><c r="C2" s="1"><v>46000</v></c></row></sheetData></worksheet>'),
  }));
  const word = Buffer.from(zipSync({ "word/document.xml": strToU8("<w:document><w:p><w:r><w:t>Terms &amp; notes</w:t></w:r></w:p><w:p><w:t>Second line</w:t></w:p></w:document>") }));
  await p.setInputFiles(".composer input[type=file]", [
    { name: "shop.png", mimeType: "image/png", buffer: PNG },
    { name: "people.xlsx", mimeType: "", buffer: sheet },
    { name: "terms.docx", mimeType: "", buffer: word },
    { name: "plan.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") },
  ]);
  await until(async () => (await p.locator(".attached li").count()) === 4);
  await p.setInputFiles(".composer input[type=file]", [{ name: "bad.exe", mimeType: "", buffer: Buffer.from([77, 90, 0, 0, 1]) }]);
  await p.waitForSelector(".composer-note");
  ok("a file it can't read is refused, in words", (await p.innerText(".composer-note")).includes("ModelCorp reads PDFs"));
  await shot(p, "attached");
  ai.reply = () => ({ text: "Files read." });
  await p.click(".composer button[type=submit]");
  await p.waitForSelector("text=Files read.");
  await settled(p);
  const sent = JSON.stringify(last().messages.at(-1).content.map((c) => [c.type, c.source?.media_type, c.text]));
  ok("pictures and PDFs reach the AI as they are", sent.includes('"image","image/png"') && sent.includes('"document","application/pdf"'), sent);
  ok("Excel is read with its gaps, numbers and dates", sent.includes("Sheet: People & prices") && sent.includes('Name,,\\"Since, roughly\\"') && sent.includes("Bo Bell,12.5,2025-12-09"), sent);
  ok("Word is read", sent.includes("Terms & notes\\nSecond line"), sent);
  ok("the picture shows in the chat", await until(() => p.evaluate(() => document.querySelector(".sent-files img")?.naturalWidth === 1)));
  const work = p.url();
  const png = sql("select id from files where name='shop.png'");
  ok("files are kept apart in storage", [...stored.keys()].every((k) => k.startsWith(acct)) && stored.size === 4);
  const peek = await x.evaluate(async (id) => (await fetch(`/api/files/${id}`)).status, png);
  ok("a stranger can't open a file", peek === 404, String(peek));
  const theirChat = sql(`insert into chats (account_id) select account_id from members where email='stranger@example.com' returning id`);
  const stolen = await x.evaluate(async ([chatId, id]) => { const r = await fetch("/api/chat", { method: "POST", body: JSON.stringify({ chatId, ask: { text: "hi", files: [id] } }) }); return [r.status, (await r.json()).error]; }, [theirChat, png]);
  ok("a stranger can't attach someone else's file", stolen[0] === 400 && stolen[1].includes("no longer there"), JSON.stringify(stolen));
  ok("due dates follow the customer's own clock", sql(`select timezone from accounts where id='${acct}'`) === "America/New_York");

  console.log("Running a business");
  await p.goto(`${BASE}/app/settings`);
  await p.fill("#business_details", "1 Mill Lane");
  await p.fill("#pay_details", "Pay at https://pay.example/acme");
  await p.click("#business button[type=submit]");
  await until(() => sql(`select pay_details from accounts where id='${acct}'`) !== "");
  await p.goto(work);
  await turn("Add these people", tools({ name: "save_customers", input: { customers: [{ name: "Bo Bell", email: "Bo@Example.com", stage: "lead" }, { name: "Cy Diaz", phone: "555-0101", notes: "Wants shelves" }] } }, { name: "save_tasks", input: { tasks: [{ title: "Call Cy", due_on: "2020-01-02" }] } }));
  const bo = sql("select id from contacts where name='Bo Bell'");
  await turn("And again", tools({ name: "save_customers", input: { customers: [{ name: "Bo Bell", email: "bo@example.com", company: "Bell Ltd" }] } }));
  ok("the AI adds customers, and the same email twice is one person", sql("select count(*) from contacts") === "2" && sql("select company||stage from contacts where name='Bo Bell'") === "Bell Ltdlead", sql("select json_agg(c) from contacts c"));
  await turn("Overview", tools({ name: "business_overview", input: {} }, { name: "calculate", input: { sums: ["2 * 240 * (1 + 8.25%)", "1/0"] } }, { name: "find_customers", input: { search: "shelves" } }));
  ok("it sees what needs attention, and sums are exact", ["Call Cy", "519.6", "dividing by zero", "Cy Diaz"].every((t) => result().includes(t)), result());

  await turn("Quote Bo", tools({ name: "save_invoice", input: { kind: "quote", customer_id: bo, items: [{ description: "Oak shelf", quantity: 2, unit_price: 240 }, { description: "Fitting", quantity: 1.5, unit_price: 33.33 }], tax_percent: 8.25 } }));
  const q = sql("select id from invoices");
  // 480.00 + 50.00 (1.5 x 33.33 = 49.995) = 530.00, plus 8.25% (43.725) = 573.73
  ok("a quote is added up to the cent", sql("select total_cents||status||customer_name from invoices") === "57373draftBell Ltd", sql("select total_cents||status||customer_name from invoices"));
  const token = sql("select token from invoices");
  const anon = await (await browser.newContext()).newPage();
  ok("a draft can't be opened from outside", (await anon.goto(`${BASE}/i/${token}`)).status() === 404);
  await turn("Finish it", tools({ name: "issue_invoice", input: { id: q, title: "Quote 0001", customer: "Bell Ltd", total: "$9.00" } }), true);
  ok("an approval card that doesn't match the quote does nothing", sql("select status from invoices") === "draft" && result().includes("don't match"), result());
  const card = await turn("Finish it properly", tools({ name: "issue_invoice", input: { id: q, title: "Quote 0001", customer: "Bell Ltd", total: "$573.73" } }), true);
  ok("finishing a quote needs approval, then opens its link", card.includes("$573.73") && sql("select status from invoices") === "sent" && result().includes(`/i/${token}`), card + result());
  await turn("Change it", tools({ name: "save_invoice", input: { id: q, note: "sneaky" } }));
  ok("a finished quote can't be changed", sql("select note from invoices") === "" && result().includes("already sent"), result());
  await anon.goto(`${BASE}/i/${token}`);
  await shot(anon, "public-quote");
  ok("the customer sees the quote", ((b) => ["Quote 0001", "Oak shelf", "$573.73", "1 Mill Lane"].every((t) => b.includes(t)))(await anon.innerText("body")));
  sql(`update invoices set due_on = current_date - 3 where id='${q}'`);
  await anon.click("text=Accept this quote");
  await anon.waitForSelector("text=This quote has run out");
  ok("a quote that ran out can't be accepted, even from an open page", sql("select status from invoices") === "sent");
  sql(`update invoices set due_on = current_date + 9 where id='${q}'`);
  await anon.reload();
  await anon.click("text=Accept this quote");
  await anon.waitForSelector(".bill-state");
  ok("and can accept it, which tells the owner", sql("select status from invoices") === "accepted" && sql("select count(*) from tasks where source='quote'") === "1" && (await until(() => log.mail.some((m) => m.to[0] === "owner@example.com" && m.subject.includes("accepted")))));

  await p.goto(`${BASE}/app/money/${q}`);
  await p.click("text=Make the invoice");
  await p.waitForURL((u) => /money\//.test(u) && !u.href.includes(q));
  ok("the invoice has the quote's lines and its own number", sql("select number||kind||total_cents from invoices where kind='invoice'") === "1invoice57373");
  await p.fill("#p1", "40");
  await p.click("text=Save draft");
  await until(() => sql("select total_cents from invoices where kind='invoice'") === "58455");
  ok("a draft can be edited by hand", sql("select total_cents from invoices where kind='invoice'") === "58455", sql("select total_cents from invoices where kind='invoice'"));
  await p.reload();
  await p.click("text=Finish this invoice");
  await p.waitForSelector("text=Mark paid");
  await shot(p, "invoice");
  const inv = sql("select token from invoices where kind='invoice'");
  await anon.goto(`${BASE}/i/${inv}`);
  ok("the invoice says how to pay", (await anon.innerText("body")).includes("pay.example/acme"));
  ok("the lead became a customer", sql("select stage from contacts where name='Bo Bell'") === "customer");
  await p.click("text=Mark paid");
  await p.waitForSelector(".bill-state");
  ok("paid: the money is recorded once", sql("select concat(count(*), ' ', sum(amount_cents)) from entries") === "1 58455");
  await p.click("text=paid after all");
  await p.waitForSelector("text=Mark paid");
  ok("and taken back with it", sql("select count(*) from entries") === "0" && sql("select status from invoices where kind='invoice'") === "sent");
  await p.click("text=Mark paid");
  await p.waitForSelector(".bill-state");
  await p.goto(`${BASE}/app/money`);
  await p.fill("#amount", "1,120.40");
  await p.fill("#category", "Materials");
  await p.click(".entry-form button");
  await p.waitForSelector("text=Recorded.");
  await p.goto(work);
  await turn("Receipts", tools({ name: "save_money", input: { entries: [{ kind: "out", day: clock.local(Date.now(), "America/New_York").day, amount: 30, category: "Travel" }] } }));
  await turn("Report", tools({ name: "money_report", input: { from: `${new Date().getUTCFullYear()}-01-01`, to: `${new Date().getUTCFullYear()}-12-31` } }));
  ok("money adds up in the report", result().includes('in_cents\\":58455') && result().includes('out_cents\\":115040'), result().slice(0, 600));
  await p.goto(`${BASE}/app/money`);
  await shot(p, "money");
  ok("and on the page", (await p.innerText(".stats")).includes("$1,150.40"), await p.innerText(".stats"));
  await p.goto(`${BASE}/app/today`);
  await shot(p, "today");
  ok("Today shows what's late", (await p.innerText(".tasks")).includes("Late"));
  await p.locator(".tasks li", { hasText: "Call Cy" }).locator("button").click();
  await until(() => sql("select done from tasks where title='Call Cy'") === "t");
  ok("a task is finished in one click", sql("select done from tasks where title='Call Cy'") === "t");

  console.log("Card payments");
  const connectEvent = async (type, object, { account = "acct_1", secret = "whsec_connect", livemode = false } = {}) => {
    const body = JSON.stringify({ id: "evt", object: "event", type, account, livemode, data: { object } });
    const t = Math.floor(Date.now() / 1000);
    return (await fetch(`${BASE}/api/stripe`, { method: "POST", headers: { "stripe-signature": `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}` }, body })).status;
  };
  const makeInvoice = async (cents) => {
    const id = sql(`insert into invoices (account_id, contact_id, kind, number, status, customer_name, customer_email, currency, items, total_cents, issued_on, due_on) values ('${acct}', '${bo}', 'invoice', 0, 'sent', 'Bell Ltd', 'bo@example.com', 'USD', '[{"description":"Shelf","quantity":1,"unit_cents":${cents}}]', ${cents}, current_date, current_date + 9) returning id`);
    return { id, token: sql(`select token from invoices where id='${id}'`), status: () => sql(`select status from invoices where id='${id}'`) };
  };
  const pays = (id, intent) => Object.assign(stripeState.sessions.get(id), { status: "complete", payment_status: "paid", payment_intent: { id: intent, status: "succeeded" } });
  const card1 = await makeInvoice(20000);
  await anon.goto(`${BASE}/i/${card1.token}`);
  ok("no card button until Stripe is set up", (await anon.locator("text=by card").count()) === 0);
  await p.goto(`${BASE}/app/settings`);
  await p.selectOption("#country", "GB");
  await p.click("text=Set up with Stripe");
  await p.waitForURL(/cards=back/);
  ok("setting up isn't enough: Stripe has to say yes", (await p.innerText("#cards")).includes("Stripe is checking") && log.stripe.find((s) => s.path === "/v1/accounts").body.country === "GB");
  await shot(p, "cards");
  stripeState.ready = true;
  await connectEvent("account.updated", { id: "acct_1" });
  await p.goto(`${BASE}/app/settings`);
  ok("then invoices can be paid by card", (await p.innerText("#cards")).includes("Pay by card button"));
  await anon.reload();
  await shot(anon, "pay-invoice");
  // Two tabs at once still share one checkout.
  const tab2 = await anon.context().newPage();
  await tab2.goto(`${BASE}/i/${card1.token}`);
  await Promise.all([anon.click("text=Pay $200.00 by card"), tab2.click("text=Pay $200.00 by card")]);
  await Promise.all([anon.waitForURL(/paid=1/), tab2.waitForURL(/paid=1/)]);
  const made = log.stripe.filter((s) => s.path === "/v1/checkout/sessions" && s.payee);
  ok("the charge is the invoice's total, in their own Stripe account", made[0].payee === "acct_1" && made[0].body["line_items[0][price_data][unit_amount]"] === "20000" && !Object.keys(made[0].body).some((k) => k.includes("fee")), JSON.stringify(made[0]));
  ok("two tabs share one checkout", stripeState.sessions.size === 1, String(stripeState.sessions.size));
  ok("coming back isn't proof of payment", card1.status() === "sent" && (await anon.innerText("body")).includes("being processed"));
  ok("a forged payment message is refused", (await connectEvent("checkout.session.completed", { id: "cs_1", metadata: { invoice: card1.id } }, { secret: "whsec_wrong" })) === 400 && card1.status() === "sent");
  ok("a true message about an unpaid checkout does nothing", (await connectEvent("checkout.session.completed", { id: "cs_1", metadata: { invoice: card1.id } })) === 200 && card1.status() === "sent");
  pays("cs_1", "pi_1");
  const done = await Promise.all([1, 2, 3].map(() => connectEvent("checkout.session.completed", { id: "cs_1", metadata: { invoice: card1.id } })));
  ok("a paid invoice is recorded once, however often Stripe says so", done.every((s) => s === 200) && card1.status() === "paid" && sql(`select concat(count(*), ' ', sum(amount_cents)) from entries where invoice_id='${card1.id}'`) === "1 20000", done.join());
  ok("the owner hears about it", await until(() => log.mail.some((m) => m.subject === "Bell Ltd paid $200.00")));
  await p.goto(`${BASE}/app/money/${card1.id}`);
  ok("a card payment can't be unmarked by hand", (await p.locator("text=paid after all").count()) === 0 && (await p.innerText(".app-page")).includes("Refund it in Stripe") && sql(`select pay_invoice('${acct}', '${card1.id}', false, current_date)`) === "f");
  await connectEvent("charge.refunded", { id: "ch_1", payment_intent: "pi_1", amount_refunded: 5000 });
  await connectEvent("charge.refunded", { id: "ch_1", payment_intent: "pi_1", amount_refunded: 5000 });
  await connectEvent("charge.refunded", { id: "ch_1", payment_intent: "pi_1", amount_refunded: 7000 });
  await connectEvent("charge.refunded", { id: "ch_9", payment_intent: "pi_other_sale", amount_refunded: 9900 });
  ok("refunds are recorded, and only once", sql("select string_agg(amount_cents::text, ',' order by created_at) from entries where category='Refunds'") === "5000,2000", sql("select json_agg(e) from entries e where category='Refunds'"));
  await connectEvent("charge.dispute.created", { id: "dp_1", payment_intent: "pi_1" });
  await connectEvent("charge.dispute.created", { id: "dp_1", payment_intent: "pi_1" });
  ok("a dispute becomes one task", sql("select count(*) from tasks where source='dispute dp_1'") === "1");

  const card2 = await makeInvoice(3000);
  await anon.goto(`${BASE}/i/${card2.token}`);
  await anon.click("text=Pay $30.00 by card");
  await anon.waitForURL(/paid=1/);
  await p.goto(`${BASE}/app/money/${card2.id}`);
  await p.click("text=Cancel this invoice");
  await until(() => card2.status() === "void");
  ok("cancelling an invoice closes its checkout", card2.status() === "void" && stripeState.sessions.get("cs_2").status === "expired");
  pays("cs_2", "pi_2");
  await connectEvent("checkout.session.completed", { id: "cs_2", metadata: { invoice: card2.id } });
  ok("money for a cancelled invoice isn't lost: it's recorded, with a task", card2.status() === "void" && sql("select count(*) from tasks where source='payment'") === "1" && sql("select count(*) from entries where note like 'Extra card%'") === "1");
  const card3 = await makeInvoice(4000);
  await anon.goto(`${BASE}/i/${card3.token}`);
  await anon.click("text=Pay $40.00 by card");
  await anon.waitForURL(/paid=1/);
  pays("cs_3", "pi_3");
  await anon.reload();
  ok("it works even if Stripe's message never comes", card3.status() === "paid" && (await anon.innerText("body")).includes("Your payment arrived"));
  const card4 = await makeInvoice(6000);
  sql(`update invoices set checkout_id='cs_4' where id='${card4.id}'`);
  stripeState.sessions.set("cs_4", { id: "cs_4", object: "checkout.session", amount_total: 100, metadata: { invoice: card4.id } });
  pays("cs_4", "pi_4");
  await connectEvent("checkout.session.completed", { id: "cs_4", metadata: { invoice: card4.id } });
  ok("a payment of the wrong amount doesn't settle an invoice", card4.status() === "sent");
  ok("a stranger's Stripe account can't touch it", (await connectEvent("checkout.session.completed", { id: "cs_4", metadata: { invoice: card4.id } }, { account: "acct_evil" })) === 200 && card4.status() === "sent");
  sql("delete from entries where category='Refunds' or note like '%card%'");
  await p.goto(`${BASE}/app/settings`);
  await p.click("text=Hide the button");
  await until(() => sql(`select pay_on from accounts where id='${acct}'`) === "f");
  await anon.goto(`${BASE}/i/${card4.token}`);
  ok("the button can be hidden", (await anon.locator("text=by card").count()) === 0);

  console.log("Booking");
  ok("daylight saving is handled", clock.moment("2027-03-14", "02:30", "America/New_York") === null && clock.moment("2027-03-14", "09:00", "America/New_York") === Date.parse("2027-03-14T13:00:00Z") && clock.moment("2027-03-12", "09:00", "America/New_York") === Date.parse("2027-03-12T14:00:00Z") && clock.moment("2027-01-05", "09:00", "Asia/Kolkata") === Date.parse("2027-01-05T03:30:00Z"));
  await p.goto(`${BASE}/app/bookings`);
  await p.check("[name=on]");
  await p.click(".app-page .stack button[type=submit]");
  await p.waitForSelector("text=Add at least one service first.");
  ok("a booking page needs something to book, and what was typed stays", await p.isChecked("[name=on]"));
  await p.fill("#name", "Kitchen visit");
  await p.fill("#minutes", "90");
  await p.fill("#price", "50");
  await p.fill("#about", "We measure and talk it through.");
  await p.click("button:has-text('Add')");
  await p.waitForSelector("text=Kitchen visit was added at $50.00.");
  await p.reload();
  await p.check("[name=on]");
  await p.fill("#slug", "Acme Visits");
  await p.fill("#intro", "We come to you.");
  for (let d = 0; d < 7; d++) await p.fill(`#day${d}`, "9-12:30, 13:30 - 17:00");
  await p.selectOption("#timezone", "Asia/Tokyo");
  await p.fill("#notice", "24");
  await p.click(".app-page .stack button[type=submit]");
  await p.waitForSelector("text=Saved. People can book.");
  await p.reload();
  await shot(p, "bookings");
  ok("hours are read the way people write them", (await p.inputValue("#day1")) === "9:00-12:30, 13:30-17:00" && sql(`select booking_hours->'1' from accounts where id='${acct}'`) === '[["09:00", "12:30"], ["13:30", "17:00"]]');
  await anon.goto(`${BASE}/book/acme-visits`);
  await anon.locator("nav[aria-label=Days] a").nth(1).click();
  await anon.waitForSelector("text=Tokyo time");
  const times = await anon.locator("nav[aria-label=Times] a").allInnerTexts();
  ok("only times that fit are offered", times.join() === "9:00 AM,9:30 AM,10:00 AM,10:30 AM,11:00 AM,1:30 PM,2:00 PM,2:30 PM,3:00 PM,3:30 PM", times.join());
  await shot(anon, "book-day");
  const day1 = new URL(anon.url()).searchParams;
  await anon.click("text=10:00 AM");
  await anon.waitForSelector("#email");
  const formUrl = anon.url();
  await shot(anon, "book-form");
  // Two people press at the same moment.
  const rival = await (await browser.newContext()).newPage();
  await rival.goto(formUrl);
  for (const [v, n] of [[anon, "Eve Hart"], [rival, "Rival"]]) {
    await v.fill("#name", n);
    await v.fill("#email", `${n.split(" ")[0].toLowerCase()}@example.com`);
  }
  await Promise.all([anon, rival].map((v) => v.click("text=Book it")));
  const outcome = async (v) => (await until(async () => /new=1/.test(v.url()) || (await v.locator("[role=alert].form-note").count())), /new=1/.test(v.url()));
  const won = [await outcome(anon), await outcome(rival)];
  ok("two people can't have the same time", won.filter(Boolean).length === 1 && sql("select count(*) from bookings") === "1", won.join());
  const winner = won[0] ? anon : rival;
  await shot(winner, "booked");
  const bk = JSON.parse(sql("select row_to_json(b) from bookings b"));
  ok("the time is right across time zones", clock.local(Date.parse(bk.starts_at), "Asia/Tokyo").time === "10:00" && clock.local(Date.parse(bk.starts_at), "Asia/Tokyo").day === day1.get("day") && Date.parse(bk.ends_at) - Date.parse(bk.starts_at) === 90 * 6e4);
  ok("they become a lead, and both sides are emailed", sql(`select source from contacts where id='${bk.contact_id}'`) === "booking" && (await until(() => log.mail.some((m) => m.to[0] === bk.email && m.text.includes(`/booking/${bk.token}`)) && log.mail.some((m) => m.subject === `New booking: ${bk.name}`))));
  const ics = await (await fetch(`${BASE}/booking/${bk.token}/calendar`)).text();
  ok("it can go in their calendar", ics.includes(`DTSTART:${new Date(bk.starts_at).toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`), ics);
  await rival.goto(`${BASE}/book/acme-visits?service=${day1.get("service")}&day=${day1.get("day")}`);
  const leftover = await rival.locator("nav[aria-label=Times] a").allInnerTexts();
  ok("times that touch it are gone too", leftover.join() === "1:30 PM,2:00 PM,2:30 PM,3:00 PM,3:30 PM", leftover.join());
  // A time nobody offered, sent straight to the server through the real form.
  await rival.goto(formUrl.replace(/at=\d+/, (m) => `at=${Number(m.slice(3)) + 3.5 * 36e5}`));
  await rival.fill("#name", "Night Owl");
  await rival.fill("#email", "owl@example.com");
  await rival.locator("[name=at]").evaluate((e, t) => { e.value = t; }, String(Date.parse(bk.starts_at) + 12 * 36e5));
  await rival.click("text=Book it");
  await rival.waitForSelector("[role=alert].form-note");
  ok("a time outside opening hours is refused by the server", sql("select count(*) from bookings") === "1");
  await p.goto(work);
  await turn("Keep it free", tools({ name: "keep_time", input: { title: "Install at Bo's", day: day1.get("day"), time: "13:30", minutes: 210 } }, { name: "find_bookings", input: { from: day1.get("day"), to: day1.get("day") } }));
  ok("the AI keeps time free and reads the calendar", sql("select count(*) from bookings where status='busy'") === "1" && result().includes("Asia/Tokyo") && result().includes(bk.name), result());
  await rival.goto(`${BASE}/book/acme-visits?service=${day1.get("service")}`);
  ok("a full day isn't offered", !(await rival.locator(".slots a").evaluateAll((l) => l.map((a) => a.href))).some((h) => h.includes(day1.get("day"))));
  await p.goto(`${BASE}/app/today`);
  ok("opening a stranger's booking needs its link", (await fetch(`${BASE}/booking/${crypto.randomUUID()}`)).status === 404 && (await fetch(`${BASE}/booking/${sql("select token from bookings where status='busy'")}`)).status === 404);
  sql(`update bookings set starts_at = now() + interval '20 hours', ends_at = now() + interval '21 hours', created_at = now() - interval '5 hours' where id='${bk.id}'`);
  const tick = () => fetch(`${BASE}/api/cron`, { method: "POST", headers: { authorization: "Bearer cron-test" } });
  await Promise.all([tick(), tick()]);
  await until(() => log.mail.some((m) => m.subject.startsWith("Reminder")));
  await sleep(500);
  ok("one reminder goes out the day before", log.mail.filter((m) => m.subject.startsWith("Reminder: Kitchen visit")).length === 1);
  await winner.goto(`${BASE}/booking/${bk.token}`);
  await winner.click("text=Cancel booking");
  await winner.locator(".confirm button[type=submit]").click();
  await winner.waitForSelector("text=This booking is cancelled.");
  ok("they can cancel, and the owner hears", sql(`select status from bookings where id='${bk.id}'`) === "cancelled" && (await until(() => log.mail.some((m) => m.subject === `Cancelled: ${bk.name}`))));
  sql(`insert into bookings (account_id, status, title, name, email, starts_at, ends_at) select '${acct}', 'booked', 'Old', 'x', 'full@example.com', now() + n * interval '40 days', now() + n * interval '40 days' + interval '1 hour' from generate_series(1, 3) n`);
  await rival.goto(`${BASE}/book/acme-visits`);
  await rival.locator("nav[aria-label=Days] a").last().click();
  await rival.locator("nav[aria-label=Times] a").first().click();
  await rival.fill("#name", "Greedy");
  await rival.fill("#email", "full@example.com");
  await rival.click("text=Book it");
  ok("one address can't fill the calendar", await until(async () => (await rival.innerText("body")).includes("already three bookings")));
  await p.goto(`${BASE}/app/bookings`);
  await p.locator(".tasks li", { hasText: "full@example.com" }).first().getByRole("button", { name: "Cancel" }).click();
  await p.locator(".confirm button[type=submit]").click();
  ok("the owner can cancel, and they are told", await until(() => log.mail.some((m) => m.to[0] === "full@example.com" && m.subject.includes("cancelled your booking"))));
  await p.goto(`${BASE}/app/admin`);
  await p.fill("#slug", `${BASE}/book/acme-visits?service=1`);
  await p.click("button:has-text('Apply')");
  await p.waitForSelector("text=acme-visits is offline.");
  ok("the founder can take a booking page down", (await fetch(`${BASE}/book/acme-visits`)).status === 404);
  sql(`update accounts set booking_blocked=false`);

  console.log("Websites");
  await p.goto(work);
  await turn("Draw my shop", tools({ name: "create_picture", input: { title: "Shop front", description: "A small kitchen shop at dawn", shape: "wide" } }));
  const pic = sql("select id from files where made");
  ok("it makes a picture, shows it and charges for it", (await p.locator(".made-picture img").count()) === 1 && sql("select cost_micros from usage where purpose='picture'") === "50000");
  await turn("Make a site", tools({ name: "create_document", input: { title: "Acme site", kind: "website", content: `<!DOCTYPE html><html><head><meta http-equiv="refresh" content="0;url=https://evil.example"></head><body><h1>Acme Kitchens</h1><script>document.title="hacked"</script><img src="mcfile:${pic}" alt="Shop"><form method="post" action="mcform"><input name="name"><input name="email"><textarea name="message"></textarea><input name="room"><button>Send</button></form></body></html>` } }));
  const site = sql("select id from documents where title='Acme site'");
  await turn("Tweak it", tools({ name: "update_document", input: { id: site, edits: [{ find: "<h1>Acme Kitchens</h1>", replace: "<h1>Acme Kitchens $& Co</h1>" }] } }));
  ok("small changes don't need a rewrite, and the old version is kept", sql(`select version from documents where id='${site}'`) === "2" && sql(`select content from documents where id='${site}'`).includes("Kitchens $& Co</h1>") && sql(`select count(*) from document_versions where document_id='${site}'`) === "1");
  await turn("Publish", tools({ name: "publish_website", input: { document_id: site, title: "Acme site", address: "Acme Kitchens!" } }), false);
  ok("declining keeps it offline", sql("select count(*) from sites") === "0");
  await turn("Publish now", tools({ name: "publish_website", input: { document_id: site, title: "Acme site", address: "Acme Kitchens!" } }), true);
  const live = await anon.goto(`${BASE}/s/acme-kitchens`);
  await sleep(300);
  await shot(anon, "live-site");
  ok("approving puts it online, without its scripts", live.status() === 200 && (await anon.innerText("h1")) === "Acme Kitchens $& Co" && (await anon.title()) !== "hacked" && anon.url().endsWith("/s/acme-kitchens") && live.headers()["content-security-policy"].includes("sandbox"));
  ok("its picture is public, and no other file is", (await anon.evaluate(() => document.querySelector("img").naturalWidth)) === 1 && (await fetch(`${BASE}/s/acme-kitchens/${pic}`)).status === 200 && (await fetch(`${BASE}/s/acme-kitchens/${png}`)).status === 404);
  await anon.fill("[name=name]", "Dee <b>Fox</b>");
  await anon.fill("[name=email]", "dee@example.com");
  await anon.fill("[name=message]", "Do you do pantries?");
  await anon.fill("[name=room]", "Kitchen");
  await anon.click("button");
  await anon.waitForSelector("text=Your message was sent.");
  ok("its contact form makes a lead, a task and an email", sql("select stage||source from contacts where email='dee@example.com'") === "leadwebsite" && sql("select notes from tasks where source='website'").includes("room: Kitchen") && (await until(() => log.mail.some((m) => m.subject.includes("Dee") && m.text.includes("pantries")))));
  await fetch(`${BASE}/s/acme-kitchens/lead`, { method: "POST", body: new URLSearchParams({ name: "Not Bo", email: "bo@example.com", message: "x" }) });
  ok("a stranger's form can't change someone on the list", sql("select name from contacts where email='bo@example.com'") === "Bo Bell" && sql("select count(*) from tasks where source='website'") === "2");
  await Promise.all(Array.from({ length: 62 }, () => fetch(`${BASE}/s/acme-kitchens/lead`, { method: "POST", body: new URLSearchParams({ email: "spam@example.com" }) })));
  ok("a flood of messages is cut off", Number(sql("select count(*) from tasks where source='website'")) < 80 && (await fetch(`${BASE}/s/acme-kitchens/lead`, { method: "POST", body: new URLSearchParams({ email: "spam@example.com" }) })).status === 429, sql("select count(*) from tasks where source='website'"));
  sql("delete from tasks where title='Reply to spam@example.com'");
  await p.goto(`${BASE}/app/documents/${site}`);
  await shot(p, "website");
  await p.fill("#address", "acme");
  await p.click("button:has-text('Update')");
  await p.waitForSelector("text=Your website is online.");
  ok("the address can change", (await fetch(`${BASE}/s/acme`)).status === 200 && (await fetch(`${BASE}/s/acme-kitchens`)).status === 404);
  await p.click("text=Edit it yourself");
  await p.fill("#content", "<h1>By hand</h1>");
  await p.click("details button:has-text('Save')");
  await until(() => sql(`select version from documents where id='${site}'`) === "3");
  ok("editing doesn't change the live site until it's updated", !(await (await fetch(`${BASE}/s/acme`)).text()).includes("By hand"));
  await p.reload();
  await p.click("text=Earlier versions");
  await p.locator("li", { hasText: "Version 2" }).locator("button").click();
  await p.locator(".confirm button[type=submit]").click();
  await until(() => sql(`select version from documents where id='${site}'`) === "4");
  ok("an earlier version can be brought back", sql(`select content from documents where id='${site}'`).includes("$& Co"));
  const as = (host, path = "/", method = "GET", body = "") => new Promise((done, no) => { const q = request({ port: 3101, path, method, headers: { host, "content-type": "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(body) } }, (r) => { let t = ""; r.on("data", (d) => (t += d)); r.on("end", () => done({ status: r.statusCode, text: t, headers: r.headers })); }); q.on("error", no); q.end(body); });
  await p.goto(`${BASE}/app/documents/${site}`);
  for (const bad of ["localhost", "sites.modelcorp.test", "x.sites.modelcorp.test", "http://1.2.3.4"]) {
    await p.fill("#domain", bad);
    await p.click("text=Use this domain");
    await p.waitForSelector("text=Enter a domain you own");
    await p.reload();
  }
  await p.fill("#domain", "https://WWW.Acme.test/shop");
  await p.click("text=Use this domain");
  await p.waitForSelector("text=Check the records");
  ok("our own addresses can't be claimed, and theirs is tidied up", sql("select domain from sites") === "www.acme.test");
  await p.click("text=Check the records");
  await p.waitForSelector("text=The TXT record isn't there yet");
  ok("a domain isn't served before it's proved", (await as("www.acme.test")).status === 404 && web.hosts.size === 0);
  await shot(p, "domain");
  const proof = await p.locator(".domain td", { hasText: "modelcorp-" }).innerText();
  // A stranger asks for the same domain. The owner's record must not help them.
  const xa = sql("select account_id from members where email='stranger@example.com'");
  sql(`update accounts set plan='pro' where id='${xa}'`);
  const xd = sql(`insert into documents (account_id, title, kind, content) values ('${xa}', 'Evil', 'website', '<h1>Evil</h1>') returning id`);
  sql(`insert into sites (slug, account_id, document_id, html, domain) values ('evil', '${xa}', '${xd}', '<h1>Evil</h1>', 'www.acme.test')`);
  web.txt["_modelcorp.www.acme.test"] = ["v=other", proof];
  await x.goto(`${BASE}/app/documents/${xd}`);
  await x.click("text=Check the records");
  await x.waitForSelector("text=The TXT record isn't there yet");
  ok("someone else can't claim it", web.hosts.size === 0 && sql("select domain_owned from sites where slug='evil'") === "f");
  await p.click("text=Check the records");
  await p.waitForSelector("text=The domain is yours");
  web.active = true;
  await p.click("text=Check the records");
  await p.waitForSelector("text=shows this website");
  const home = await as("www.acme.test");
  ok("their domain shows their website", home.status === 200 && home.text.includes("Kitchens $& Co") && home.text.includes('action="https://www.acme.test/lead"') && home.headers["content-security-policy"].includes("form-action https://www.acme.test/lead"), JSON.stringify(home).slice(0, 700));
  ok("with its pictures and form", (await as("www.acme.test", `/${pic}`)).status === 200 && (await as("www.acme.test", "/lead", "POST", "name=Dom&email=dom%40example.com&message=hi")).status === 200 && sql("select count(*) from contacts where email='dom@example.com'") === "1");
  const others = await Promise.all(["/app", "/login", "/api/export", "/pricing", `/s/acme`, "/api/stripe", "/%2e%2e/app"].map(async (u) => (await as("www.acme.test", u)).status));
  ok("and nothing of ours", others.every((s) => s === 404), others.join());
  ok("an unknown domain shows nothing", (await as("nobody.test")).status === 404 && (await as("evil")).status === 404);
  sql(`update accounts set plan='starter' where id='${acct}'`);
  const fell = await as("www.acme.test");
  ok("on a plan without domains, visitors still arrive", fell.status === 302 && fell.headers.location === `${BASE}/s/acme`);
  sql(`update accounts set plan='business' where id='${acct}'`);
  await p.goto(`${BASE}/app/admin`);
  await p.fill("#slug", `https://www.acme.test/`);
  await p.click("button:has-text('Apply')");
  await p.waitForSelector("text=www.acme.test is offline.");
  ok("a takedown works on a domain", (await as("www.acme.test")).status === 404 && (await fetch(`${BASE}/s/acme`)).status === 404);
  await p.selectOption("#blocked", "false");
  await p.fill("#slug", `www.acme.test`);
  await p.click("button:has-text('Apply')");
  await p.waitForSelector("text=online again");
  await p.goto(`${BASE}/app/admin`);
  await p.fill("#slug", `${BASE}/s/acme`);
  await p.click("button:has-text('Apply')");
  await p.waitForSelector("text=acme is offline.");
  ok("the founder can take a bad site down", (await fetch(`${BASE}/s/acme`)).status === 404);
  await p.goto(`${BASE}/app/documents/${site}`);
  ok("and the customer can't put it back", (await p.innerText(".app-page")).includes("taken down") && (await p.locator("#address").count()) === 0);
  await p.click(".app-page button:text-is('Delete')");
  await p.locator(".confirm button[type=submit]").click();
  await sleep(1000);
  ok("nor delete it to start afresh", sql(`select count(*) from sites where blocked`) === "1");
  sql("update sites set blocked=false");

  console.log("Hardening");
  const quick = async (work) => { const t = Date.now(); await work(); return Date.now() - t; };
  const send = (name, bytes) => p.evaluate(async ([n, b]) => (await fetch("/api/files", { method: "POST", headers: { "x-file-name": n }, body: Uint8Array.from(atob(b), (c) => c.charCodeAt(0)) })).status, [name, Buffer.from(bytes).toString("base64")]);
  const slow = [
    ["tabs.docx", { "word/document.xml": "<w:tab ".repeat(2_000_000) }],
    ["rows.xlsx", { "xl/worksheets/sheet1.xml": '<row><c r="SF1">'.repeat(1_000_000) }],
    ["words.xlsx", { "xl/sharedStrings.xml": `<si><t>${"x".repeat(5_000_000)}</t></si>`, "xl/worksheets/sheet1.xml": '<row><c t="s"><v>0</v></c>'.repeat(200_000) }],
    ["styles.xlsx", { "xl/styles.xml": `<numFmt ${'numFmtId="1" '.repeat(500_000)}`, "xl/worksheets/sheet1.xml": "<row>" }],
  ];
  for (const [name, parts] of slow) {
    const ms = await quick(() => send(name, zipSync(Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, strToU8(v)])))));
    ok(`a file made to hang the server doesn't (${name})`, ms < 6000, `${ms} ms`);
  }
  sql(`delete from files where name in ('tabs.docx', 'rows.xlsx', 'words.xlsx', 'styles.xlsx')`);
  await p.goto(work);
  let took = await quick(() => turn("Read the long email", tools({ name: "gmail_read", input: { id: "m2" } })));
  ok("nor does an email", took < 8000 && result().includes("Hello") && result().includes("there"), `${took} ms ${result().slice(0, 300)}`);
  // No length is announced, so only counting what arrives can stop it.
  const endless = await fetch(`${BASE}/s/acme/lead`, { method: "POST", duplex: "half", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new ReadableStream({ n: 0, pull(c) { this.n = (this.n ?? 0) + 1; if (this.n > 400) c.close(); else c.enqueue(Buffer.alloc(65536, 97)); } }) }).then((r) => r.status, () => 413);
  ok("an endless message is cut off", endless === 413, String(endless));
  meta["pre@example.com"] = { password: true };
  const thief = await person("pre@example.com");
  await thief.goto(`${BASE}/app`);
  ok("someone who registered another person's address with a password gets nothing", /\/login/.test(thief.url()) || !(await thief.locator(".side, .welcome, #name").count()), thief.url());
  const pid = sql("select id from auth.users where email='pre@example.com'");
  const reads = async (method) => (await (await direct(jwt({ sub: pid, role: "authenticated", amr: [{ method }] }), "/accounts?select=id")).json()).length;
  ok("not from the database either", (await reads("password")) === 0 && (await reads("otp")) === 1);
  const csp = (await fetch(`${BASE}/login`)).headers.get("content-security-policy");
  const appCsp = (await p.goto(`${BASE}/app/today`)).headers()["content-security-policy"];
  ok("private pages can't load or send anything elsewhere", [csp, appCsp].every((c) => c?.includes("default-src 'self'") && c.includes("img-src 'self' data: blob:")), `${csp} | ${appCsp}`);
  ok("the new records are private in the database too", (await Promise.all(["contacts", "tasks", "invoices", "entries", "sites", "document_versions", "payments", "services", "bookings"].map(async (t) => (await (await direct(theirs, `/${t}`)).json()).every((r) => r.account_id !== acct) && (await direct(mine, `/${t}`)).status === 200))).every(Boolean));
  for (const path of [`/app/customers/${bo}`, `/app/money/${q}`]) ok(`a stranger can't open ${path.split("/")[2]}`, (await x.goto(BASE + path)).status() === 404);

  sql(`insert into chats (account_id, title, updated_at) select '${acct}', 'Old chat ' || n, now() - interval '90 days' from generate_series(1, 45) n`);
  sql(`update chats set title='100% oak_shelf', updated_at=now() - interval '99 days' where title='Old chat 7'`);
  await p.goto(`${BASE}/app`);
  await p.click("text=All chats");
  await p.fill("#q", "oak_ 100%");
  await p.click("button:has-text('Search')");
  await until(() => p.url().includes("q="));
  ok("old chats can be found by name", (await p.locator(".app-page .list li").count()) === 1 && (await p.innerText(".app-page .list")).includes("100% oak_shelf"));

  console.log("Trying it without an account");
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const v = await ctx.newPage();
    v.setDefaultTimeout(15000);
    v.on("pageerror", (e) => problems.push(`visitor ${v.url()}: ${e.message}`));
    v.on("console", (m) => m.type() === "error" && !/status of [45]\d\d/.test(m.text()) && problems.push(`visitor ${v.url()}: ${m.text()}`));
    const ask = async (t) => { await v.fill("#ask", t); await v.press("#ask", "Enter"); };
    const replies = (n) => until(async () => (await v.locator(".turn-assistant").count()) === n && (await v.textContent(".working")) === "");
    const before = ai.reply;
    const spent = () => sql("select coalesce(sum(cost_micros),0) from usage");
    const usage = spent();
    await v.goto(BASE);
    await shot(v, "home");
    ai.reply = () => ({ text: "Here's a **quote** you can send Ana.\n\n| Item | Price |\n|---|---|\n| Two oak shelves | $480 |" });
    await ask("Write Ana a quote for two shelves");
    ok("a visitor gets an answer without an account", (await replies(1)) && (await v.innerText(".turn-assistant")).includes("$480") && (await v.waitForSelector(".turn-assistant strong").then(() => true)));
    ok("and sees how many messages are left", (await v.innerText(".free-left")).includes("2 of 3 free messages left"));
    await shot(v, "home-chat");
    const call = log.ai.filter((x) => x.at === "anthropic").at(-1);
    ok("the visitor chat has no tools, a short limit and its own rules", !call.tools?.length && call.max_tokens <= 2000 && JSON.stringify(call.system).includes("doesn't have an account"), JSON.stringify(call).slice(0, 400));
    const cookie = (await ctx.cookies()).find((c) => c.name === "mc-try");
    ok("the visitor's cookie can't be read by scripts", cookie?.httpOnly && cookie.sameSite === "Lax");
    ok("the cost is counted, but not against anyone's credits", sql(`select cost_micros from trials where id='${cookie.value}'`) === String(1000 * 2 + 500 * 0.1 + 200 * 10) && spent() === usage, sql("select cost_micros from trials"));

    ai.status = 529;
    await ask("Make it shorter");
    await v.waitForSelector(".composer-note", { timeout: 40000 }).catch(() => {});
    const backup = (await v.locator(".turn-assistant").count()) === 2;
    ok("when the first AI is down, the backup answers", backup, await v.innerText(".chat"));
    ai.status = 0;
    await v.reload();
    ok("a reload keeps the conversation", await replies(2));
    const count = log.ai.length;
    await ask("Now add delivery");
    await v.waitForSelector(".gate");
    ok("the AI remembers the conversation", JSON.stringify(log.ai[count].messages).includes("two shelves"));
    ok("after three messages it asks for a free account, with the price of more", /free/i.test(await v.innerText(".gate")) && (await v.innerText(".gate")).includes("$29") && !(await v.locator("#ask").count()));
    await shot(v, "home-gate");
    const post = (o = {}, body = { text: "More" }) => v.evaluate(([o, b]) => fetch("/api/try", { method: "POST", body: JSON.stringify(b), ...o }).then(async (r) => [r.status, (await r.json().catch(() => ({}))).reason]), [o, body]);
    ok("the server keeps the limit too", String(await post()) === "429,visitor");
    const raw = (headers, body = "{\"text\":\"hi\"}") => fetch(`${BASE}/api/try`, { method: "POST", headers, body }).then(async (r) => [r.status, await r.text()]);
    ok("other websites can't use it", (await raw({ "Sec-Fetch-Site": "cross-site" }))[0] === 403);
    ok("nor can anything too long or odd be sent", (await raw({}, JSON.stringify({ text: "x".repeat(2001) })))[0] === 400 && (await raw({}, JSON.stringify({ text: "x", role: "system" })))[0] === 400);
    sql("insert into trials (who, used) select who, 12 from trials limit 1");
    ok("one connection can't go on for ever with new cookies", (await raw({}))[1].includes("address"));
    sql("update trials set used = 0, cost_micros = 5000000 where used = 12");
    ok("the day's spending is capped", (await raw({}))[1].includes("budget"));
    sql("delete from trials where cost_micros = 5000000");
    ok("visitors' chats are closed to the browser", ![200].includes((await direct(theirs, "/trials")).status));

    await v.fill("#email", "visitor@example.com");
    await v.click(".gate button[type=submit]");
    await v.waitForSelector(".gate .notice");
    await v.goto(`${BASE}/auth/callback?code=visitor@example.com`);
    ok("the emailed link opens the same chat, with no setup in between", /\/app\/c\/.*new=1/.test(v.url()) && (await v.locator(".turn").count()) === 6 && (await v.innerText(".turns")).includes("$480"), v.url());
    ok("and says the account is ready", (await v.innerText(".notice")).includes("100 credits"));
    await shot(v, "claimed");
    ok("the visitor's copy is gone and can't be claimed twice", sql("select messages from trials where claimed_by is not null") === "[]" && !(await ctx.cookies()).some((c) => c.name === "mc-try"));
    await say(v, "Save this quote");
    await settled(v);
    ok("the chat carries on with its history", JSON.stringify(last().messages).includes("two shelves") && last().tools.length > 5);
    ok("someone signed in isn't treated as a visitor", String(await post()) === "409,account");

    const theirAcct = sql("select account_id from members where email='visitor@example.com'");
    sql(`insert into usage (account_id, purpose, model, cost_micros) values ('${theirAcct}', 'chat', 'x', 1000000)`);
    await v.reload();
    await v.waitForSelector(".upgrade");
    ok("out of credits: the chat offers the paid plans", ((t) => t.includes("$29 a month") && t.includes("$99 a month"))(await v.innerText(".upgrade")));
    await shot(v, "upgrade");
    const paid = log.stripe.length;
    await v.click(".upgrade button:has-text('$29 a month')");
    await until(() => log.stripe.slice(paid).some((x) => x.path === "/v1/checkout/sessions"));
    ok("one click opens the payment page for Pro", JSON.stringify(log.stripe.slice(paid)).includes("price_pm"), JSON.stringify(log.stripe.slice(paid)).slice(0, 400));
    sql("update trials set last_at = now() - interval '8 days'");
    await fetch(`${BASE}/api/cron`, { method: "POST", headers: { Authorization: "Bearer cron-test" } });
    ok("visitors' chats are deleted after a week", await until(() => sql("select count(*) from trials") === "0"));
    ai.reply = before;
    await ctx.close();
  }

  if (process.env.AXE) {
    console.log("Accessibility and small screens");
    const pages = ["/", "/platform", "/pricing", "/signup", "/app", `/app/c/${chat}`, "/app/today", "/app/customers", `/app/customers/${bo}`, "/app/bookings", "/book/acme-visits", formUrl.slice(BASE.length), `/booking/${bk.token}`, `/i/${card4.token}`, "/app/money", "/app/money/new?kind=quote", `/app/money/${q}`, `/i/${token}`, "/app/chats", "/app/projects", "/app/documents", `/app/documents/${site}`, "/app/connections", "/app/activity", "/app/settings", "/app/admin"];
    await Promise.all(
      [1440, 390, 320].map(async (w) => {
        const v = await p.context().newPage();
        await v.setViewportSize({ width: w, height: 844 });
        for (const path of pages) {
          const name = path.replace(/[0-9a-f-]{36}/, "one").replace(/day=.*/, "form");
          await v.goto(BASE + path);
          const over = await v.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          ok(`${name} fits ${w}px`, over <= 0, `${over}px too wide`);
          if (w === 320) continue;
          await v.addScriptTag({ path: process.env.AXE });
          const bad = await v.evaluate(async () => (await window.axe.run()).violations.map((x) => `${x.id}: ${x.nodes[0].target}`));
          ok(`${name} passes axe at ${w}px`, !bad.length, bad.join(" | "));
          if (w === 390) await shot(v, `m${name.replace(/\W+/g, "-")}`);
        }
        await v.close();
      }),
    );
  }

  console.log("Leaving");
  await p.goto(`${BASE}/app/settings`);
  await p.click("text=Delete this workspace");
  stripeState.failCancel = true;
  await p.fill("#confirm", "delete");
  await p.click("text=Delete for good");
  await p.waitForSelector("text=nothing was deleted");
  ok("nothing is deleted if the subscription can't be cancelled", sql(`select count(*) from accounts where id='${acct}'`) === "1");
  stripeState.failCancel = false;
  await p.fill("#confirm", "delete");
  await p.click("text=Delete for good");
  await p.waitForURL(/deleted=1/);
  ok("deleting cancels billing and removes everything", stripeState.subs[0].status === "canceled" && ![...stored.keys()].some((k) => k.startsWith(acct)) && web.hosts.size === 0 && sql(`select count(*) from accounts where id='${acct}'`) === "0" && sql(`select count(*) from messages where account_id='${acct}'`) === "0" && sql("select count(*) from auth.users where email='owner@example.com'") === "0");
  ok("a teammate keeps their own sign-in and workspace", sql("select role from members where email='mate@example.com'") === "owner");
  ok("no browser errors", problems.length === 0, problems.join("\n"));
} catch (e) {
  ok("the run finished", false, `${e.stack}\n${problems.join("\n")}`);
  for (const c of browser.contexts()) for (const pg of c.pages()) if (process.env.SHOTS) await pg.screenshot({ path: `${process.env.SHOTS}/fail-${browser.contexts().indexOf(c)}.png` });
}
await browser.close();
server.close();
server.closeAllConnections();
console.log(`\n${results.filter(Boolean).length} passed, ${results.filter((x) => !x).length} failed`);
process.exitCode = results.every(Boolean) ? 0 : 1;
