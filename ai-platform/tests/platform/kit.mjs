// What both test files share: a browser, people with accounts, and checks.
import { createRequire } from "node:module";
import { jwt, log, PORT, server, sql } from "./services.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

export const BASE = `http://localhost:${process.env.APP_PORT || 3101}`;
export const results = [];
export const ok = (name, pass, detail = "") => {
  results.push(pass);
  console.log(pass ? "  ok  " : " FAIL ", name, pass ? "" : detail);
};
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function until(f, ms = 15000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) if (await f()) return true;
  return false;
}
server.listen(PORT);
await until(() => fetch(BASE + "/login").then((r) => r.ok, () => false), 30000);

export const browser = await chromium.launch();
export const problems = [];
export async function person(email, plan = "", ask = "") {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number(process.env.SCALE || 2), timezoneId: process.env.ZONE || "America/New_York" });
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => problems.push(`${email} ${p.url()}: ${e.message}`));
  p.on("console", (m) => m.type() === "error" && !/status of 4\d\d|Blocked script execution|Refused to execute the redirect/.test(m.text()) && problems.push(`${email} ${p.url()}: ${m.text()}`));
  // What the home page keeps when it can't answer.
  if (ask) await p.addInitScript((a) => { try { sessionStorage.ran || (localStorage.setItem("mc-ask", a), (sessionStorage.ran = 1)); } catch {} }, ask);
  await p.goto(`${BASE}/signup${plan}`);
  await p.fill("#email", email);
  await p.click("form:has(#email) button[type=submit]");
  await p.waitForSelector(".notice");
  await p.goto(`${BASE}/auth/callback?code=${encodeURIComponent(email)}`);
  return p;
}
export const shot = (p, name) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
export const settled = (p) => until(async () => !["Working", "Stopping"].includes(await p.innerText(".chat .working").catch(() => "Working")));
export const lastText = (b) => { const m = b.messages.at(-1); return typeof m.content === "string" ? m.content : m.content.map((c) => c.text ?? c.type).join(" "); };
export const last = () => log.ai.filter((x) => x.at === "anthropic" && !x.model.includes("haiku")).at(-1);
export async function say(p, text) {
  await p.fill(".composer textarea", text);
  await p.click(".composer button[type=submit]");
}

/** Tries to reach every table of every other account, straight at the database, as a signed-in customer and as nobody. */
export async function apart(email, least) {
  const uid = sql(`select id from auth.users where email='${email}'`);
  const own = sql(`select account_id from members where email='${email}'`);
  const tables = sql("select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where nspname='public' and relkind in ('r','p','v','m') order by 1").split("\n");
  const call = (path, init, token) => fetch(`http://localhost:${PORT}/rest/v1/${path}`, { ...init, headers: { "Content-Type": "application/json", Prefer: "return=representation", ...(token && { Authorization: `Bearer ${token}` }) } });
  const token = jwt({ sub: uid, role: "authenticated" });
  const leaks = [];
  let full = 0;
  for (const t of tables) {
    const col = t === "accounts" ? "id" : sql(`select count(*) from information_schema.columns where table_schema='public' and table_name='${t}' and column_name='account_id'`) === "1" ? "account_id" : null;
    if (sql(col ? `select exists(select 1 from ${t} where ${col} <> '${own}')` : `select exists(select 1 from ${t})`) === "t") full++;
    const read = await call(`${t}?select=${col ?? "*"}`, {}, token);
    if (read.ok) {
      const rows = await read.json();
      if (!col || rows.some((r) => r[col] !== own)) leaks.push(`${t}: a customer read ${rows.length} rows`);
    } else if (read.status !== 403) leaks.push(`${t}: read gave ${read.status}`);
    const nobody = await call(`${t}?select=*`, {});
    if (![401, 403].includes(nobody.status)) leaks.push(`${t}: anyone can read (${nobody.status})`);
    for (const method of ["POST", "PATCH", "DELETE"]) {
      const s = (await call(t, { method, ...(method !== "DELETE" && { body: JSON.stringify(col ? { [col]: own } : {}) }) }, token)).status;
      if (s !== 403) leaks.push(`${t}: ${method} gave ${s}`);
    }
  }
  const open = sql("select string_agg(p.proname, ', ') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where nspname='public' and p.proname <> 'my_accounts' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))");
  ok(`no table lets one customer reach another (${tables.length} tried, ${full} with others' rows in them)`, !leaks.length && full >= least, leaks.join(" | ") || `only ${full} had rows`);
  ok("no function that skips the rules is open to customers", !open, open);
}

/** Chat turns in the page `p`, where the "model" does what the test says. */
export const tools = (...t) => (b) => (JSON.stringify(b.messages.at(-1)).includes("tool_result") ? { text: `All set ${log.ai.length}.` } : { tools: t });
export const result = () => JSON.stringify(last().messages.at(-1));
export async function finish() {
  await browser.close();
  server.close();
  server.closeAllConnections();
  console.log(`\n${results.filter(Boolean).length} passed, ${results.filter((x) => !x).length} failed`);
  process.exitCode = results.every(Boolean) ? 0 : 1;
}
export async function failed(e) {
  ok("the run finished", false, `${e.stack}\n${problems.join("\n")}`);
  for (const c of browser.contexts()) for (const pg of c.pages()) if (process.env.SHOTS) await pg.screenshot({ path: `${process.env.SHOTS}/fail-${browser.contexts().indexOf(c)}.png` });
}
