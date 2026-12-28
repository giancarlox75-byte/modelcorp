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
  page.on("console", (m) => m.type() === "error" && !m.text().includes("404") && problems.push(`${path}: ${m.text()}`));
  page.on("pageerror", (e) => problems.push(`${path}: ${e.message}`));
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
  const p = await open("/");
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

  const m = await open("/", { w: 390, h: 844, hasTouch: true });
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
  const p = await open("/");
  await p.locator(".signal").scrollIntoViewIfNeeded();
  await p.locator(".sheet button").nth(3).click();
  ok("choosing a finding shows its evidence", (await p.locator(".thread").count()) > 0 && (await p.locator(".sheet button").nth(3).getAttribute("aria-pressed")) === "true");
  ok("choosing a finding stops the rotation", await p.getByRole("button", { name: "Play" }).isVisible());
  await p.locator(".hero .btn-line").click();
  await p.waitForFunction(() => Math.abs(document.querySelector("#demo").getBoundingClientRect().top) < 200);
  ok("See it work goes to the demo", true);
  const e = await events(p);
  ok("hero events are recorded", e.includes("finding_open") && e.includes("hero_cta_click"));
  await p.locator(".models-list button", { hasText: "Sonnet" }).click();
  ok("choosing a model sets it in the ask box", (await p.locator(".hero .picker select").inputValue()) === "claude-sonnet-5-6" && (await p.locator("#ask-hero").evaluate((e) => e === document.activeElement)));
  await p.waitForFunction(() => scrollY < 5);
  ok("the background is drawn", (await p.locator(".engraving").getAttribute("data-on")) === "true");
  await p.getByRole("button", { name: "Pause motion" }).click();
  ok("the motion can be paused", await p.getByRole("button", { name: "Play motion" }).isVisible());
  await p.getByRole("button", { name: "Build me a website" }).click();
  ok("an example fills the box", (await p.locator("#ask-hero").inputValue()) === "Build me a website.");
  await p.locator("#ask-hero").press("Enter");
  await p.waitForURL("**/signup");
  ok("a request leads to sign-up and is kept", (await p.evaluate(() => localStorage.getItem("mc-ask"))) === "Build me a website.");
  const sent = await p.evaluate(() => JSON.stringify(window.dataLayer));
  ok("analytics never contain the request", sent.includes("ask_submit") && !sent.includes("website"), sent);
  await p.context().close();
}

async function demo(i, approve) {
  const p = await open("/", { w: 1200 });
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

async function pricingAndControl() {
  const p = await open("/");
  await p.locator("#security").scrollIntoViewIfNeeded();
  await p.locator(".perms li").nth(3).getByRole("radio", { name: "Ask first" }).check();
  await p.getByRole("button", { name: "Pause everything" }).click();
  const log = await p.locator(".log").innerText();
  ok("control panel logs changes", log.includes("PayPal") && log.includes("paused everything"));
  await p.locator("#pricing .billing input").nth(1).check();
  ok("annual prices show", /\$290/.test(await p.locator("#pricing .plan").nth(1).innerText()));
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
  const p = await open("/", { reducedMotion: "reduce" });
  await p.locator("#demo .goals button").nth(1).click();
  ok("reduced motion goes straight to the decision", await p.locator("#demo .decision .btn-solid").isVisible());
  await p.locator("#demo .decision .btn-solid").click();
  ok("reduced motion shows the result at once", await p.locator("#demo .done").isVisible());
  ok("reduced motion joins the tiles", (await p.locator(".tile").first().getAttribute("data-joined")) === "true");
  await p.context().close();
}

const checks = { crawl, header, hero, pricingAndControl, reducedMotion, "demo 0": () => demo(0, true), "demo 1": () => demo(1, true), "demo 2": () => demo(2, false), "demo 3": () => demo(3, false), "demo 4": () => demo(4, true) };
await Promise.all(Object.entries(checks).map(([n, f]) => f().catch((e) => ok(n, false, e.message))));
await browser.close();

ok("no console errors", !problems.length, [...new Set(problems)].join("\n"));
const failed = results.filter((r) => !r.pass);
failed.forEach((r) => console.log(`FAIL ${r.name} ${r.detail}`));
console.log(`${results.length - failed.length} passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
