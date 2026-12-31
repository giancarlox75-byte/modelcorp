// Films the demos. PART=film makes the wide ones for the site (public/films).
// PART=film SHAPE=tall SCALE=2.5 makes the upright ones for social media (brand/videos). FILMS=start,app makes only those.
// Everything shown is the real app. The businesses are made up, and the AI's answers are written here.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { BASE, browser, failed, finish, ok, person, settled, sleep, until } from "./kit.mjs";
import { ai, sql } from "./services.mjs";

const tall = process.env.SHAPE === "tall";
const view = tall ? { width: 432, height: 624 } : { width: 1280, height: 720 };
const out = tall ? "brand/videos" : "public/films";
const dir = `${process.env.SHOTS || "/tmp"}/film`;
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
mkdirSync(out, { recursive: true });

/** The film being made: pictures of the page as it changes, and what was said when. */
let reel = null;
async function record(page) {
  const cdp = await page.context().newCDPSession(page);
  cdp.on("Page.screencastFrame", ({ data, sessionId }) => {
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    if (!reel) return;
    const f = `${dir}/${reel.id}-${String(reel.frames.length).padStart(5, "0")}.jpg`;
    writeFileSync(f, Buffer.from(data, "base64"));
    reel.frames.push([f, Date.now()]);
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: tall ? 1080 : 1600, maxHeight: tall ? 1560 : 900 });
  return () => cdp.send("Page.stopScreencast");
}

/** A pointer, drawn over the page. */
const layer = (tall) => {
  const put = () => {
    if (window !== top || document.getElementById("film")) return;
    const d = document.createElement("div");
    d.id = "film";
    d.innerHTML = `${tall ? '<i id="film-dot"></i>' : '<svg id="film-dot" width="26" height="26" viewBox="0 0 24 24"><path d="M5 3l14 8-6 1.500L10 19z" fill="#fff" stroke="#000" stroke-width="1.500"/></svg>'}`;
    const css = document.createElement("style");
    css.textContent = `#film{position:fixed;inset:0;z-index:2147483647;pointer-events:none}#film-dot{position:absolute;left:0;top:0;transform:translate(var(--x,300px),var(--y,400px));transition:transform .6s cubic-bezier(.3,.7,.2,1)}i#film-dot{width:30px;height:30px;margin:-15px;border-radius:50%;background:#58a6ff99;border:2px solid #fff}`;
    d.append(css);
    document.body.append(d);
    let s = {}; // A published website is sealed off and has no storage.
    try { s = JSON.parse(sessionStorage.getItem("film") || "{}"); } catch {}
    if (s.x) d.style.setProperty("--x", s.x), d.style.setProperty("--y", s.y);
  };
  const go = () => { put(); new MutationObserver(put).observe(document.body, { childList: true }); };
  document.body ? go() : addEventListener("DOMContentLoaded", go);
};
const keep = (p, o) => p.evaluate((o) => { try { sessionStorage.setItem("film", JSON.stringify({ ...JSON.parse(sessionStorage.getItem("film") || "{}"), ...o })); } catch {} }, o);
/** The words are added afterwards, so that they also show on published websites, which are sealed off. */
const caption = async (p, say) => void reel?.said.push([Date.now(), say]);
const point = async (p, at) => {
  await at.scrollIntoViewIfNeeded();
  const b = await at.boundingBox();
  const o = { x: `${b.x + Math.min(b.width / 2, 120)}px`, y: `${b.y + b.height / 2}px` };
  await keep(p, o);
  await p.evaluate(({ x, y }) => {
    const d = document.getElementById("film");
    d?.style.setProperty("--x", x);
    d?.style.setProperty("--y", y);
  }, o);
  await sleep(750);
};
const press = async (p, at) => { await point(p, at); await at.click(); };
const write = async (p, at, words) => { await point(p, at); await at.pressSequentially(words, { delay: 26 }); };
const ask = async (p, words) => {
  await write(p, p.locator(".composer textarea"), words);
  await sleep(400);
  await press(p, p.locator(".composer button[type=submit]"));
  await p.waitForSelector(".turn");
};
const approve = async (p) => {
  await p.waitForSelector(".approve", { timeout: 30000 });
  await settled(p);
  await sleep(1500);
  await press(p, p.locator(".approve button", { hasText: "Approve" }));
};
const fresh = async (p) => { await p.goto(`${BASE}/app`); await p.waitForSelector(".newchat"); };
const glide = async (p, y, ms = 1400) => {
  await p.evaluate(([y, ms]) => new Promise((done) => { const a = scrollY, t0 = performance.now(); const f = (t) => { const k = Math.min(1, (t - t0) / ms); scrollTo(0, a + (y - a) * (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2)); k < 1 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); }), [y, ms]);
};
/** What the "AI" does, one step for each time it's asked. */
const script = (title, ...steps) => {
  ai.title = title;
  ai.reply = async (b) => {
    const n = b.messages.filter((m) => m.role === "assistant").length;
    await sleep(800);
    const s = steps[Math.min(n, steps.length - 1)];
    return typeof s === "string" ? { text: s } : { tools: s() };
  };
};
const plan = (titles, at) => ({ name: "set_plan", input: { steps: titles.map((title, i) => ({ title, status: i < at ? "done" : i === at ? "doing" : "todo" })) } });

const css = (bg, ink, main) => `*{box-sizing:border-box}body{margin:0;font:17px/1.55 system-ui,sans-serif;color:${ink};background:${bg}}header{padding:64px 7vw 52px;background:${main};color:#fff}h1{font-size:clamp(38px,6vw,60px);line-height:1.05;margin:0 0 14px;max-width:14ch}a{display:inline-block;margin-top:24px;padding:14px 26px;background:#fff;color:${main};text-decoration:none;border-radius:10px;font-weight:700}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:28px;padding:44px 7vw}h2{margin:0 0 6px;font-size:22px}p{margin:0}`;
const site = (title, main, head, line, button, parts) => `<!DOCTYPE html><html lang="en"><head><meta name="viewport" content="width=device-width"><title>${title}</title><style>${css("#f6f9fc", "#15222e", main)}</style></head><body><header><h1>${head}</h1><p>${line}</p><a href="#ask">${button}</a></header><section>${parts.map(([a, b]) => `<div><h2>${a}</h2><p>${b}</p></div>`).join("")}</section></body></html>`;
const calculator = `<!DOCTYPE html><html lang="en"><head><meta name="viewport" content="width=device-width"><title>Cleaning price</title><style>*{box-sizing:border-box}body{margin:0;padding:22px;font:17px/1.5 system-ui,sans-serif;background:#eef6f3;color:#12302a}main{max-width:460px;margin:auto;padding:24px;background:#fff;border-radius:18px}h1{font-size:25px;margin:0 0 16px}.row{display:flex;justify-content:space-between;align-items:center;padding:11px 0;border-bottom:1px solid #dbe8e3}.n{display:flex;align-items:center;gap:14px}button{width:42px;height:42px;border:0;border-radius:12px;background:#12806a;color:#fff;font-size:22px}input{width:26px;height:26px;accent-color:#12806a}output{font-weight:700;min-width:20px;text-align:center}#t{font-size:42px;font-weight:800;margin:16px 0 0}</style></head><body><main><h1>What will your clean cost?</h1><div class="row"><span>Hours</span><span class="n"><button id="less" aria-label="Fewer hours">−</button><output id="h">2</output><button id="more" aria-label="More hours">+</button></span></div><label class="row"><span>Inside the oven, $25</span><input type="checkbox" id="oven"></label><label class="row"><span>Windows, $40</span><input type="checkbox" id="win"></label><p id="t"></p></main><script>let h=2;const $=i=>document.getElementById(i);const show=()=>{$("h").textContent=h;$("t").textContent="$"+(h*30+($("oven").checked?25:0)+($("win").checked?40:0));mc.save({h})};$("less").onclick=()=>{h=Math.max(1,h-1);show()};$("more").onclick=()=>{h++;show()};$("oven").onchange=$("win").onchange=show;show()</script></body></html>`;

const films = {
  // An idea becomes a plan and a website.
  async start(p, id, one) {
    const steps = ["Write the plan", "Make the website", "Put it online, once you approve"];
    script("Mobile car wash",
      () => [plan(steps, 0), { name: "create_document", input: { title: "Car wash: first two weeks", kind: "document", content: "# Car wash: your first two weeks\n\n## This week\n\n- Choose three packages: outside, inside, and both\n- Check what three nearby car washes charge, then set your prices\n- Ask your city if you need a permit or water rules apply\n- Get a quote for insurance\n\n## Next week\n\n- Wash five cars for people you know, and take photos\n- Put the photos on your website\n- Share your booking link with your neighborhood\n\n## What to buy first\n\n| Item | Why |\n| --- | --- |\n| Pressure washer and hose | The main tool |\n| Water tank | Not every driveway has a tap |\n| Vacuum | For inside cleaning |" } }],
      () => [plan(steps, 1), { name: "create_document", input: { title: "Shine Mobile Car Wash", kind: "website", content: site("Shine Mobile Car Wash", "#0b5cad", "Your car, clean, in your driveway.", "Shine Mobile Car Wash comes to you, anywhere in Dayton.", "Book a wash", [["Outside", "Hand wash, wheels, windows and a proper dry."], ["Inside", "Seats, carpets and dashboard, vacuumed and wiped."], ["Both", "The full clean, while you get on with your day."]]) } }],
      () => [plan(steps, 2), { name: "publish_website", input: { document_id: one("select id from documents where kind='website'"), title: "Shine Mobile Car Wash", address: `shine-${id}` } }],
      () => [plan(steps, 3)],
      "Your plan is saved, and your website is **online**. Next, tell me your prices and I'll add them.");
    await caption(p, "Got a business idea? Say it.");
    await ask(p, "I want to start a mobile car wash. Plan it and make me a website.");
    await caption(p, "It writes the plan and builds the site.");
    await p.waitForSelector(".approve", { timeout: 30000 });
    await caption(p, "You approve. It goes online.");
    await approve(p);
    await p.waitForSelector("text=Next, tell me");
    await settled(p);
    await sleep(1200);
    await p.goto(`${BASE}/s/shine-${id}`);
    await caption(p, "Your new website");
    reel.poster = Date.now() + 1200;
    await sleep(2600);
    await caption(p, "And your plan for the first two weeks");
    await p.goto(`${BASE}/app/documents/${one("select id from documents where kind='document'")}`);
    await sleep(1200);
    await glide(p, 420);
    await sleep(1500);
  },

  // Someone writes at night, and the owner finds a booked visit.
  async frontdesk(p, id, one, acct) {
    sql(`update accounts set name='Harbor Plumbing', booking_on=true, booking_slug='harbor-${id}', booking_timezone='America/New_York', timezone='America/New_York', booking_notice_hours=0, booking_hours='{"0":[["08:00","18:00"]],"1":[["08:00","18:00"]],"2":[["08:00","18:00"]],"3":[["08:00","18:00"]],"4":[["08:00","18:00"]],"5":[["08:00","18:00"]],"6":[["08:00","18:00"]]}' where id='${acct}'`);
    sql(`insert into services (account_id, name, minutes, price_cents, about) values ('${acct}', 'Repair visit', 60, 9500, 'We find the problem and tell you the price before we start.')`);
    const key = sql(`insert into assistants (account_id, is_on, name, greeting, about, color, urgent_phone) values ('${acct}', true, 'Harbor Plumbing', 'Hi! What do you need help with?', 'Plumbing repairs in Dayton. A repair visit is $95.', '#0b5cad', '555 010 0142') returning key`).split("\n")[0];
    let slot;
    // Someone else's browser, so the page isn't the owner's test.
    const jar = await p.context().cookies();
    await p.context().clearCookies();
    ai.title = "Quote for Maya";
    ai.reply = async (b) => {
      await sleep(700);
      const res = b.messages.at(-1).content?.find?.((c) => c.type === "tool_result");
      const said = b.messages.filter((m) => m.role === "user" && !m.content?.find?.((c) => c.type === "tool_result")).length;
      if (said < 2) return { text: "Sorry to hear that. Turn the valve under the sink clockwise to stop the water. A repair visit is $95. Shall I find you a time tomorrow? I just need your name and email." };
      if (!res) return { tools: [{ name: "free_times", input: { service: "Repair visit", day: null } }] };
      const r = JSON.parse(typeof res.content === "string" ? res.content : res.content[0].text);
      if (r.days) return (slot = r.days[1]), { tools: [{ name: "book_time", input: { service: "Repair visit", day: slot.day, time: slot.times[1].time, name: "Maya Cole", email: "maya@example.com", phone: "", note: "Kitchen sink leaks from the pipe underneath. She has turned the water off." } }] };
      return { text: `Booked: ${slot.reads} at ${slot.times[1].reads}. Leave the valve closed until then, Maya.` };
    };
    await p.goto(`${BASE}/assist/${key}`);
    await caption(p, "It's evening. Someone's sink is leaking.");
    await sleep(700);
    const send = async (words) => { await write(p, p.locator("#text"), words); await sleep(300); await press(p, p.locator("#ask button")); };
    await send("My kitchen sink is leaking. Can someone come tomorrow?");
    await p.waitForSelector("text=name and email");
    await caption(p, "Your assistant answers.");
    await sleep(2300);
    await send("Yes please. Maya Cole, maya@example.com");
    await p.waitForSelector("text=Booked:");
    await caption(p, "It books the visit.");
    reel.poster = Date.now() + 900;
    await sleep(2400);
    await p.context().addCookies(jar);
    await p.goto(`${BASE}/app/bookings`);
    await p.evaluate(() => { const w = document.createTreeWalker(document.body, 4); while (w.nextNode()) if (/localhost/.test(w.currentNode.data)) w.currentNode.data = w.currentNode.data.replace(/https?:\/\/localhost(:\d+)?/, ""); });
    await caption(p, "You see it when you're ready.");
    await point(p, p.locator(".app-page li", { hasText: "Maya Cole" }).first());
    await sleep(2000);
    script("Quote for Maya",
      () => [{ name: "find_customers", input: { search: "Maya" } }],
      () => [{ name: "save_invoice", input: { kind: "quote", customer_id: one("select id from contacts where true"), items: [{ description: "Repair visit", quantity: 1, unit_price: 95 }, { description: "New trap and pipe under the sink", quantity: 1, unit_price: 140 }] } }],
      "Your quote for Maya is ready to check: **$235.00**. Say the word and I'll finish it.");
    await fresh(p);
    await caption(p, "After the visit, say what it needs.");
    await ask(p, "Quote Maya $95 for the visit and $140 for a new trap and pipe.");
    await p.waitForSelector("text=ready to check");
    await settled(p);
    await caption(p, "The quote is written.");
    await sleep(2200);
  },

  // One sentence becomes a quote, and a yes.
  async quote(p, id, one, acct) {
    sql(`update accounts set name='Birchwood Joinery', business_details='12 Mill Lane, Dayton, Ohio', pay_details='Bank transfer' where id='${acct}'`);
    sql(`insert into contacts (account_id, name, email, stage) values ('${acct}', 'Ana Ortiz', 'ana@example.com', 'lead')`);
    const steps = ["Find Ana in your customers", "Write the quote", "Finish it, once you approve"];
    script("Quote for Ana",
      () => [plan(steps, 0), { name: "find_customers", input: { search: "Ana" } }],
      () => [plan(steps, 1), { name: "save_invoice", input: { kind: "quote", customer_id: one("select id from contacts where true"), items: [{ description: "Oak shelf, cut and oiled", quantity: 2, unit_price: 240 }, { description: "Fitting, half a day", quantity: 1, unit_price: 180 }] } }],
      () => [plan(steps, 2), { name: "issue_invoice", input: { id: one("select id from invoices where true"), title: "Quote 0001", customer: "Ana Ortiz", total: "$660.00" } }],
      () => [plan(steps, 3)],
      "Ana's quote for **$660.00** is ready. Send Ana the link to see it and accept.");
    await caption(p, "Say it in one sentence.");
    await ask(p, "Quote Ana for two oak shelves at $240 each, plus $180 for fitting.");
    await caption(p, "It does the work.");
    await p.waitForSelector(".approve", { timeout: 30000 });
    await caption(p, "Nothing goes out until you approve.");
    await approve(p);
    await p.waitForSelector("text=is ready.");
    await settled(p);
    await sleep(1300);
    await p.goto(`${BASE}/i/${one("select token from invoices where true")}`);
    await caption(p, "Your customer opens the link.");
    reel.poster = Date.now() + 1000;
    await sleep(2000);
    await press(p, p.locator("text=Accept this quote"));
    await p.waitForSelector(".bill-state");
    await caption(p, "One tap, and it's a yes.");
    await p.evaluate(() => scrollTo({ top: 0 }));
    await sleep(2000);
    await caption(p, "You see it at once.");
    await p.goto(`${BASE}/app/today`);
    await sleep(2400);
  },

  // A customer books a time by themselves.
  async booking(p, id, one, acct) {
    sql(`update accounts set name='Luna Hair Studio', booking_intro='Free parking behind the studio.', booking_slug='luna-${id}', booking_timezone='America/New_York', timezone='America/New_York' where id='${acct}'`);
    sql(`insert into services (account_id, name, minutes, price_cents, about) values ('${acct}', 'Haircut', 45, 4500, 'Wash, cut and dry.'), ('${acct}', 'Color consultation', 20, null, 'We talk through what you would like.')`);
    await p.goto(`${BASE}/app/bookings`);
    // The address of this test copy isn't part of the story.
    await p.evaluate(() => { const w = document.createTreeWalker(document.body, 4); while (w.nextNode()) if (/localhost/.test(w.currentNode.data)) w.currentNode.data = w.currentNode.data.replace(/https?:\/\/localhost(:\d+)?/, ""); });
    await caption(p, "Switch on online booking.");
    await sleep(900);
    await press(p, p.locator("[name=on]"));
    await sleep(500);
    await press(p, p.locator(".app-page .stack button[type=submit]").first());
    await p.waitForSelector("text=People can book.");
    await sleep(1000);
    await p.goto(`${BASE}/book/luna-${id}`);
    await caption(p, "Customers pick a time themselves.");
    await sleep(1300);
    const haircut = p.locator("a", { hasText: "Haircut" }).first();
    if (await haircut.count()) await press(p, haircut);
    await p.waitForSelector("nav[aria-label=Days] a");
    await press(p, p.locator("nav[aria-label=Days] a").nth(2));
    await sleep(700);
    reel.poster = Date.now();
    await press(p, p.locator("nav[aria-label=Times] a").nth(3));
    await p.waitForSelector("#email");
    await write(p, p.locator("#name"), "Sam Reed");
    await write(p, p.locator("#email"), "sam@example.com");
    await press(p, p.locator("text=Book it"));
    await p.waitForURL(/new=1/);
    await caption(p, "Booked, day or night.");
    await p.evaluate(() => scrollTo({ top: 0 }));
    await sleep(2000);
    await p.goto(`${BASE}/app/bookings`);
    await caption(p, "It's in your bookings.");
    await sleep(700);
    const row = p.locator(".app-page li", { hasText: "Sam Reed" }).first();
    await point(p, row);
    await sleep(2000);
  },

  // It finds what the owner is missing.
  async checkup(p, id, one, acct) {
    sql(`update accounts set name='Birchwood Joinery' where id='${acct}'`);
    sql(`insert into contacts (account_id, name, email, stage, next_contact_on) values ('${acct}', 'Priya Shah', 'priya@example.com', 'lead', current_date - 9), ('${acct}', 'Tom Kim', 'tom@example.com', 'lead', current_date - 6)`);
    sql(`insert into invoices (account_id, kind, number, status, customer_name, customer_email, currency, items, total_cents, issued_on, due_on) values ('${acct}', 'quote', 0, 'sent', 'Priya Shah', 'priya@example.com', 'USD', '[{"description":"Pantry","quantity":1,"unit_cents":240000}]', 240000, current_date - 12, current_date + 18), ('${acct}', 'quote', 0, 'sent', 'Tom Kim', 'tom@example.com', 'USD', '[{"description":"Desk","quantity":1,"unit_cents":95000}]', 95000, current_date - 9, current_date + 21)`);
    script("What am I missing?",
      () => [{ name: "business_overview", input: {} }],
      () => [{ name: "save_findings", input: { findings: [{ title: "$3,350 in quotes has gone quiet", source: "Your quotes", impact: 3350, impact_how: "The two quotes added up. Not all quotes are accepted.", happened: "Priya and Tom got quotes and haven't answered.", evidence: "Quote 0001 for $2,400.00 and quote 0002 for $950.00, both over a week old.", matters: "The work is priced already. A short message may be all it takes.", importance: "high", basis: "verified", action: "Write the messages", request: "Write a short, friendly message to Priya and Tom about their quotes.", metric: "quiet_quotes" }] } }],
      "Two people have your price and haven't answered: **Priya, $2,400** and **Tom, $950**. That's **$3,350** waiting. I put it on your Check-up page.");
    await caption(p, "Ask what you're missing.");
    await ask(p, "Look at my business and find what I'm missing.");
    await caption(p, "It checks your real records.");
    await p.waitForSelector("text=waiting. I put it");
    await settled(p);
    await sleep(2200);
    await p.goto(`${BASE}/app/checkup`);
    await caption(p, "What's wrong, and why it matters");
    const card = p.locator(".findings li", { hasText: "gone quiet" }).first();
    await card.waitFor();
    reel.poster = Date.now() + 900;
    await sleep(1600);
    await press(p, card.locator("button", { hasText: "Write the messages" }));
    await p.waitForURL(/ask=/);
    await caption(p, "Then it fixes it with you.");
    script("Messages to Priya and Tom", "**To Priya**\n\nHi Priya, did the pantry quote arrive? Happy to change anything, or hold a date for you.\n\n**To Tom**\n\nHi Tom, just checking the desk quote reached you. Any questions, ask me.\n\nShall I send them?");
    await sleep(900);
    await press(p, p.locator(".composer button[type=submit]"));
    await p.waitForSelector("text=Shall I send them?");
    await settled(p);
    await sleep(2400);
  },

  // A tool made to order.
  async app(p, id, one, acct) {
    sql(`update accounts set name='Bright Side Cleaning' where id='${acct}'`);
    script("Price calculator",
      () => [{ name: "create_document", input: { title: "Cleaning price", kind: "app", content: calculator } }],
      () => [{ name: "publish_website", input: { document_id: one("select id from documents where kind='app'"), title: "Cleaning price", address: `clean-${id}` } }],
      "Your calculator is **online**. Share the link with customers.");
    await caption(p, "Need a tool? Describe it.");
    await ask(p, "Make a price calculator for my customers. $30 an hour, $25 for the oven, $40 for windows. Put it online.");
    await caption(p, "It builds it.");
    await approve(p);
    await p.waitForSelector("text=Share the link");
    await settled(p);
    await sleep(900);
    await p.goto(`${BASE}/s/clean-${id}`);
    const f = p.frameLocator("iframe");
    await f.locator("#t").waitFor();
    await caption(p, "Your customers can use it right away.");
    await sleep(900);
    reel.poster = Date.now() + 2500;
    await press(p, f.locator("#more"));
    await press(p, f.locator("#oven"));
    await press(p, f.locator("#win"));
    await sleep(2200);
  },

  // And everything that has nothing to do with customers.
  async slides(p) {
    script("Garden club talk",
      () => [{ name: "create_document", input: { title: "Growing tomatoes at home", kind: "presentation", content: "# Growing tomatoes at home\n\nGarden club, Saturday\n\n---\n\n# Pick a sunny spot\n\n- Six hours of sun or more\n- Out of strong wind\n- Close to a tap\n\nNotes: Ask who has a balcony.\n\n---\n\n# Water deeply, not often\n\n- Water the soil, not the leaves\n- Mornings are best\n- Mulch keeps it in\n\n---\n\n# Your first month\n\n| Week | Do this |\n|---|---|\n| 1 | Plant deep, up to the first leaves |\n| 2 | Add a stake |\n| 3 | Pinch out side shoots |\n| 4 | Start feeding |" } }],
      "Your talk is ready: **four slides**, with a note to help you speak.");
    await caption(p, "Not only for business.");
    await ask(p, "Make slides for my garden club talk about growing tomatoes. Keep it simple.");
    await p.waitForSelector("text=Your talk is ready");
    await settled(p);
    await sleep(1200);
    await caption(p, "Slides, ready to present");
    await press(p, p.locator("a.made").first());
    await p.waitForSelector(".slides");
    await sleep(1300);
    await press(p, p.locator("button", { hasText: "Present" }));
    await p.waitForSelector(".present[open]");
    reel.poster = Date.now() + 2600;
    for (let i = 0; i < 3; i++) {
      await sleep(1700);
      await p.keyboard.press("ArrowRight");
    }
    await sleep(2200);
    await caption(p, "Research, writing, plans: just ask.");
    await p.click(".present >> text=End");
    await fresh(p);
    await sleep(2200);
  },
};

/** Words and end cards as pictures, in the site's own type. */
const cards = await (await browser.newContext({ viewport: tall ? { width: 1080, height: 1920 } : { width: 1600, height: 900 } })).newPage();
await cards.goto(`${BASE}/login`);
await cards.evaluate(() => document.fonts.ready);
const card = async (file, words) => {
  await cards.evaluate(([words, tall]) => {
    window.mark ??= document.querySelector(".wordmark").cloneNode(true);
    const e = document.createElement("div");
    e.id = "card";
    const type = "font-weight:500;line-height:1.12;text-align:center;";
    if (words && !tall) e.style.cssText = `${type}position:fixed;right:30px;top:24px;padding:16px 28px;border-radius:18px;background:#58a6ff;color:#0a0a0a;font-size:28px;white-space:nowrap`;
    else e.style.cssText = `${type}position:fixed;left:0;top:0;width:100%;height:${words ? "360px" : "100%"};background:#0a0a0a;color:#ececec;display:grid;place-content:center;justify-items:center;gap:34px;padding:0 60px;font-size:${words ? 74 : tall ? 66 : 54}px`;
    if (!words) {
      const m = window.mark.cloneNode(true);
      m.style.fontSize = "78px";
      e.append(m);
    }
    const p = document.createElement("p");
    p.style.cssText = "margin:0;max-width:20ch;text-wrap:balance";
    if (!tall && words) p.style.maxWidth = "none";
    if (words) p.textContent = words;
    else p.append("Say what you want done.", document.createElement("br"), "ModelCorp does it."), (p.style.maxWidth = "none");
    e.append(p);
    document.documentElement.style.background = document.body.style.background = "transparent";
    document.body.replaceChildren(e);
  }, [words, tall]);
  await cards.screenshot({ path: file, omitBackground: true });
  return file;
};

try {
  const chosen = (process.env.FILMS || Object.keys(films).join()).split(",");
  const work = [];
  for (const id of chosen) {
    const email = `${id}@example.com`;
    const p = await person(email);
    const acct = sql(`select account_id from members where email='${email}'`);
    const one = (q) => sql(`${q} and account_id='${acct}' order by created_at limit 1`);
    sql(`update accounts set use_case='business', onboarded_at=now(), plan='pro' where id='${acct}'`);
    await p.context().addInitScript(layer, tall);
    await p.setViewportSize(view);
    ai.delay = 25;
    await fresh(p);
    await sleep(500);
    reel = { id, frames: [], said: [], poster: 0 };
    const stop = await record(p);
    await sleep(700);
    await films[id](p, id, one, acct);
    const { frames, said, poster } = reel;
    const end = Date.now();
    reel = null;
    await stop();
    await p.context().close();
    ok(`filmed ${id}`, frames.length > 60 && poster > 0, String(frames.length));

    // Pages that don't change send no pictures, so each one is held until the next. The end card gets its time from the last.
    const t0 = frames[0][1];
    const lines = frames.map(([f, t], i) => `file '${f}'\nduration ${(((frames[i + 1]?.[1] ?? end + 2600) - t) / 1000).toFixed(3)}`).join("\n");
    writeFileSync(`${dir}/${id}.txt`, `${lines}\nfile '${frames.at(-1)[0]}'\n`);
    const stop2 = (end - t0) / 1000;
    const pics = [];
    let chain = tall ? "[0]fps=30,scale=1080:1560:flags=lanczos,pad=1080:1920:0:360:0x0a0a0a[v0]" : "[0]fps=30,scale=1600:900:flags=lanczos[v0]";
    for (const [i, [at, say]] of said.entries()) pics.push([await card(`${dir}/${id}-say${i}.png`, say), Math.max(0, (at - t0) / 1000), said[i + 1] ? (said[i + 1][0] - t0) / 1000 : stop2]);
    pics.push([await card(`${dir}/${id}-end.png`, ""), stop2, stop2 + 60]);
    pics.forEach(([, a, b], i) => (chain += `;[v${i}][${i + 1}]overlay=0:0:enable='gte(t,${(i === 0 ? 0 : a).toFixed(2)})*lt(t,${b.toFixed(2)})'[v${i + 1}]`));
    work.push([id, `${chain};[v${pics.length}]format=yuv420p[v]`, pics, (poster - t0) / 1000]);
  }
  for (const [id, chain, pics, at] of work) {
    const file = `${out}/${id}.mp4`;
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", `${dir}/${id}.txt`, ...pics.flatMap(([f]) => ["-i", f]), "-filter_complex", chain, "-map", "[v]", "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-movflags", "+faststart", file]);
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", String(at), "-i", file, "-frames:v", "1", "-q:v", "4", `${tall ? dir : out}/${id}.jpg`]);
  }
} catch (e) {
  await failed(e);
}
await finish();
