import { createRequire } from "node:module";
import { createHmac } from "node:crypto";
import { ai, jwt, log, PORT, server, sql, stripeState } from "./services.mjs";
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
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => problems.push(`${email} ${p.url()}: ${e.message}`));
  p.on("console", (m) => m.type() === "error" && !/status of 4\d\d|Blocked script execution/.test(m.text()) && problems.push(`${email} ${p.url()}: ${m.text()}`));
  if (ask) {
    await p.goto(BASE);
    await p.fill("#ask-hero", ask);
    await p.press("#ask-hero", "Enter");
    await p.waitForURL(/signup/);
  }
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
  const busy = await p.evaluate(async (id) => (await fetch("/api/chat", { method: "POST", body: JSON.stringify({ chatId: id, ask: { text: "second" } }) })).status, chat);
  ok("one reply at a time in a chat", busy === 409, String(busy));
  await p.click(".composer >> text=Stop");
  const t0 = Date.now();
  await p.waitForSelector(".composer >> text=Send");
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
  await p.click(".composer >> text=Stop");
  await p.waitForSelector(".composer >> text=Send");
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
  ok("the choice is remembered", (await p.inputValue(".picker select")) === "claude-sonnet-5-6");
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

  if (process.env.AXE) {
    console.log("Accessibility and small screens");
    const pages = ["/app", `/app/c/${chat}`, "/app/projects", "/app/documents", "/app/connections", "/app/activity", "/app/settings", "/app/admin"];
    for (const w of [1440, 390, 320]) {
      await p.setViewportSize({ width: w, height: 844 });
      for (const path of pages) {
        await p.goto(BASE + path);
        const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        ok(`${path.slice(0, 16)} fits ${w}px`, over <= 0, `${over}px too wide`);
        if (w === 320) continue;
        await p.addScriptTag({ path: process.env.AXE });
        const v = await p.evaluate(async () => (await window.axe.run()).violations.map((x) => `${x.id}: ${x.nodes[0].target}`));
        ok(`${path.slice(0, 16)} passes axe at ${w}px`, !v.length, v.join(" | "));
        if (w === 390) await shot(p, `m-${path.split("/")[2] ?? "new"}`);
      }
    }
    await p.setViewportSize({ width: 1440, height: 900 });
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
  ok("deleting cancels billing and removes everything", stripeState.subs[0].status === "canceled" && sql(`select count(*) from accounts where id='${acct}'`) === "0" && sql(`select count(*) from messages where account_id='${acct}'`) === "0" && sql("select count(*) from auth.users where email='owner@example.com'") === "0");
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
