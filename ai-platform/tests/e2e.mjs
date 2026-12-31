// Browser checks for the whole site. Start it first (npm run build && npm start), then: npm run test:e2e
// Needs Playwright: npm i --no-save playwright && npx playwright install chromium
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const results = [];
const problems = [];
const ok = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });

const browser = await chromium.launch();
async function open(path, { w = 1440, h = 900, ...opts } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...opts });
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && !/404|503/.test(m.text()) && problems.push(`${page.url()} (opened on ${path}): ${m.text()}`));
  page.on("pageerror", (e) => problems.push(`${page.url()} (opened on ${path}): ${e.message}`));
  await page.goto(BASE + path);
  return page;
}
const events = (page) => page.evaluate(() => (window.dataLayer ?? []).map((e) => e.event));

async function crawl() {
  const seen = new Set();
  const queue = ["/"];
  const anchors = [];
  const ids = {};
  const page = await open("/");
  const titles = {};
  while (queue.length) {
    const path = queue.shift();
    if (seen.has(path)) continue;
    seen.add(path);
    const res = await page.goto(BASE + path, { waitUntil: "domcontentloaded" });
    ok(`GET ${path}`, res.status() === 200, res.status());
    const info = await page.evaluate(() => ({
      links: [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")),
      ids: [...document.querySelectorAll("[id]")].map((e) => e.id),
      h1: document.querySelectorAll("h1").length,
      title: document.title,
      desc: document.querySelector("meta[name=description]")?.content,
    }));
    ids[path] = info.ids;
    ok(`${path} has one h1, a title and a description`, info.h1 === 1 && info.title && info.desc, JSON.stringify([info.h1, info.title]));
    const key = path.split("?")[0];
    ok(`${path} has its own title`, !titles[info.title] || titles[info.title] === key, info.title);
    titles[info.title] = key;
    for (const href of info.links) {
      if (/^(https?:|mailto:)/.test(href)) continue;
      const u = new URL(href, BASE + path);
      const p = u.pathname + u.search;
      if (u.hash) anchors.push([p, u.hash.slice(1), path]);
      if (!/^\/app(\/|$|\?)/.test(p)) queue.push(p);
    }
  }
  for (const [p, id, from] of anchors) if (!ids[p]?.includes(id)) ok(`${from} links to ${p}#${id}`, false, "no such id");
  ok("missing page returns 404", (await page.goto(BASE + "/nope")).status() === 404);
  await page.context().close();

  // No sideways scrolling at any size
  await Promise.all(
    [320, 390, 768, 1024, 1440, 1920].map(async (w) => {
      const p = await open("/", { w });
      for (const path of seen) {
        await p.goto(BASE + path, { waitUntil: "domcontentloaded" });
        const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (over > 0) ok(`${path} fits ${w}px`, false, `${over}px too wide`);
      }
      ok(`${seen.size} pages checked at ${w}px`, true);
      await p.context().close();
    }),
  );
}

async function header() {
  const p = await open("/platform");
  const btn = p.getByRole("button", { name: "Platform" });
  // React has to take over the page before a key press can count.
  await btn.evaluate(async (e) => { while (!Object.keys(e).some((k) => k.startsWith("__react"))) await new Promise((r) => setTimeout(r, 20)); });
  await btn.focus();
  await p.keyboard.press("Enter");
  await p.locator(".dropdown").waitFor({ timeout: 3000 }).catch(() => {});
  ok("dropdown opens from the keyboard", await p.locator(".dropdown").isVisible());
  const box = await p.locator(".dropdown").boundingBox();
  ok("dropdown stays on screen", box.x >= 0 && box.x + box.width <= 1440);
  await p.keyboard.press("Escape");
  ok("Escape closes it and returns focus", !(await p.locator(".dropdown").count()) && (await btn.evaluate((e) => e === document.activeElement)));
  await p.getByRole("button", { name: "Resources" }).click();
  await p.locator(".dropdown a", { hasText: "Help Center" }).click();
  await p.waitForURL("**/help");
  ok("dropdown link navigates and closes", !(await p.locator(".dropdown").count()));
  await p.context().close();

  const m = await open("/pricing", { w: 390, h: 844, hasTouch: true });
  await m.getByRole("button", { name: "Open menu" }).tap();
  ok("mobile menu opens", await m.locator("#mobile-menu").isVisible());
  await m.locator("#mobile-menu summary", { hasText: "Platform" }).tap();
  await m.locator("#mobile-menu a", { hasText: "Model Execution" }).tap();
  await m.waitForURL("**/platform/execution");
  ok("mobile menu navigates and closes", !(await m.locator("#mobile-menu").count()));
  ok("page scrolls again after the menu closes", (await m.evaluate(() => document.documentElement.style.overflow)) === "");
  await m.context().close();
}

async function hero() {
  for (const [w, h] of [[1440, 900], [1280, 720], [390, 844]]) {
    const v = await open("/", { w, h });
    const tall = await v.evaluate(() => document.documentElement.scrollHeight - innerHeight * 2);
    ok(`the home page is under two ${w}x${h} screens`, tall <= 0, `${tall}px too tall`);
    await v.context().close();
  }
  const m = await open("/", { w: 390, h: 844, hasTouch: true });
  await m.getByRole("button", { name: "Menu" }).tap();
  ok("on a phone the sidebar opens from Menu", await m.getByRole("link", { name: "Sign in" }).isVisible());
  await m.getByRole("button", { name: "New chat" }).tap();
  ok("and New chat puts you in the box", await m.locator("#ask").evaluate((e) => e === document.activeElement));
  await m.context().close();
  const p = await open("/");
  await p.getByRole("button", { name: "Watch it work" }).click();
  await p.locator(".film video").evaluate((v) => (v.play().catch(() => {}), 0));
  ok("the demo opens and its film loads", await p.waitForFunction(() => document.querySelector(".film[open] video")?.readyState >= 2).then(() => true, () => false));
  await p.getByRole("button", { name: "Win a job" }).click();
  ok("another film can be chosen", await p.waitForFunction(() => document.querySelector(".film video").currentSrc.endsWith("quote.mp4")).then(() => true, () => false));
  await p.getByRole("button", { name: "Close", exact: true }).click();
  ok("closing it stops the film", await p.waitForFunction(() => { const v = document.querySelector(".film video"); return v.paused && !v.closest("dialog").open; }, null, { timeout: 3000 }).then(() => true, () => false));
  const wa = await open("/website-assistant");
  ok("the website assistant page says what it can't do", (await wa.innerText("main")).includes("answer phone calls"));
  await wa.context().close();
  const home = await open("/home-services");
  ok("the home services page names the trades and what it can't do", await home.innerText("main").then((t) => ["Plumber", "Electrician", "Roofer", "answer phone calls"].every((x) => t.includes(x))));
  ok("its film loads", await home.locator(".film-one video").evaluate((v) => new Promise((r) => { v.onloadeddata = () => r(true); v.onerror = () => r(false); v.preload = "auto"; v.load(); setTimeout(() => r(false), 8000); })));
  await home.context().close();
  const fba = await open("/amazon-fba");
  await fba.fill("#price_cents", "17.99");
  ok("the FBA calculator works out a sale", (await fba.innerText(".calc dl")).includes("$1.19"));
  await fba.fill("#fees_cents", "");
  ok("and doesn't guess what's missing", (await fba.innerText(".calc dl")).includes("–"));
  await fba.context().close();
  await p.locator(".offers button[aria-label=More]").click();
  ok("the offers move sideways", await p.waitForFunction(() => document.querySelector(".offers-row").scrollLeft > 200).then(() => true));
  await p.locator(".offers-row button").first().click();
  ok("an offer starts a request in the chat", (await p.locator("#ask").inputValue()) === "Write a quote for a customer: ");
  await p.getByRole("button", { name: "Add files" }).click();
  ok("adding a file asks for an account and leaves the chat open", (await p.innerText(".gate h2")).includes("files") && (await p.locator("#ask").isVisible()));
  await p.getByRole("button", { name: "Not now" }).click();
  ok("which can be put away", !(await p.locator(".gate").count()));
  await p.getByRole("button", { name: "Write my website" }).click();
  ok("an example fills the box", (await p.locator("#ask").inputValue()) === "Write my website: ");
  await p.locator("#ask").pressSequentially("a bakery");
  await p.locator("#ask").press("Enter");
  await p.waitForURL("**/signup");
  ok("while the AI is off, a request leads to sign-up and is kept", (await p.evaluate(() => localStorage.getItem("mc-ask"))) === "Write my website: a bakery");
  const sent = await p.evaluate(() => JSON.stringify(window.dataLayer));
  ok("analytics never contain the request", sent.includes("ask_submit") && !sent.includes("bakery"), sent);
  await p.context().close();
}

async function demo(i, approve) {
  const p = await open("/platform", { w: 1200 });
  await p.locator("#demo .goals button").nth(i).click();
  await p.locator("#demo .stage").scrollIntoViewIfNeeded();
  if (approve && i === 0) {
    await p.locator("#demo").getByRole("button", { name: "Pause" }).click();
    const t = () => p.locator("#demo .stage").evaluate((e) => e.style.getPropertyValue("--t"));
    const a = await t();
    await p.waitForTimeout(400);
    ok("demo pauses", a === (await t()));
    await p.locator("#demo").getByRole("button", { name: "Resume" }).click();
  }
  const yes = p.locator("#demo .decision .btn-solid");
  await yes.waitFor({ timeout: 30000 });
  ok(`demo ${i} waits for approval`, (await p.locator("#demo .lane-state").first().innerText()) === "Waiting for you");
  const clipped = await p.locator("#demo .bar-text").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
  ok(`demo ${i} labels fit`, !clipped.length, clipped.join());
  if (approve) {
    await yes.click();
    await p.locator("#demo .done").waitFor({ timeout: 15000 });
    ok(`demo ${i} ends with what was done`, /Did[\s\S]*Saved[\s\S]*Next/.test(await p.locator("#demo .decision").innerText()));
  } else {
    await p.locator("#demo .decision .btn-line").click();
    ok(`demo ${i} can be declined`, /Stopped/.test(await p.locator("#demo .decision").innerText()));
    const last = await p.locator("#demo .lane").first().locator(".bar").last().getAttribute("data-state");
    ok(`demo ${i} does nothing after a no`, last === "queued", last);
  }
  const e = await events(p);
  ok(`demo ${i} events`, ["demo_start", "demo_approval", "demo_complete"].every((x) => e.includes(x)));
  await p.context().close();
}

async function pricing() {
  const p = await open("/platform");
  await p.locator(".models-list button", { hasText: "Sonnet" }).click();
  ok("a model can be chosen", (await p.evaluate(() => localStorage.getItem("mc-model"))) === "claude-sonnet-5-6");
  await p.goto(BASE + "/pricing");
  await p.locator(".billing input").nth(1).check();
  ok("annual prices show", /\$290/.test(await p.locator(".plan").nth(1).innerText()));
  await p.getByRole("link", { name: "Choose Pro" }).click();
  await p.waitForURL("**/signup?plan=pro&billing=annual");
  ok("plan choice reaches sign-up", /You chose Pro, \$290 a year/.test(await p.locator("main").innerText()));
  const e = await events(p);
  ok("pricing events", ["pricing_view", "billing_select", "plan_select"].every((x) => e.includes(x)), e.join());
  await p.goto(BASE + "/app");
  ok("the app needs a sign-in", p.url().includes("/login"));
  await p.context().close();
}

async function reducedMotion() {
  const p = await open("/platform", { reducedMotion: "reduce" });
  await p.locator("#demo .goals button").nth(1).click();
  ok("reduced motion goes straight to the decision", await p.locator("#demo .decision .btn-solid").isVisible());
  await p.locator("#demo .decision .btn-solid").click();
  ok("reduced motion shows the result at once", await p.locator("#demo .done").isVisible());
  await p.context().close();
}

const checks = { crawl, header, hero, pricing, reducedMotion, "demo 0": () => demo(0, true), "demo 1": () => demo(1, true), "demo 2": () => demo(2, false), "demo 3": () => demo(3, false), "demo 4": () => demo(4, true) };
await Promise.all(Object.entries(checks).map(([n, f]) => f().catch((e) => ok(n, false, e.message))));
await browser.close();

ok("no console errors", !problems.length, [...new Set(problems)].join("\n"));
const failed = results.filter((r) => !r.pass);
failed.forEach((r) => console.log(`FAIL ${r.name} ${r.detail}`));
console.log(`${results.length - failed.length} passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
