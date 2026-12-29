// Films the demo on the home page: PART=film tests/platform/start.sh, then public/demo.mp4 and demo.jpg are new.
// Everything shown is the real app. The business is made up, and the AI's answers are written here.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { BASE, browser, failed, finish, ok, person, settled, sleep, until } from "./kit.mjs";
import { ai, sql } from "./services.mjs";

const dir = `${process.env.SHOTS || "/tmp"}/film`;
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const frames = [];
let on = false;

/** Takes pictures of whatever page is in front, as it changes. */
async function film(page) {
  const cdp = await page.context().newCDPSession(page);
  cdp.on("Page.screencastFrame", ({ data, sessionId }) => {
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    if (!on) return;
    const f = `${dir}/${String(frames.length).padStart(5, "0")}.jpg`;
    writeFileSync(f, Buffer.from(data, "base64"));
    frames.push([f, Date.now()]);
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1600, maxHeight: 900 });
  return () => cdp.send("Page.stopScreencast");
}

/** A pointer and one line of words, drawn over the page. */
const layer = () => {
  const put = () => {
    if (document.getElementById("film")) return;
    const d = document.createElement("div");
    d.id = "film";
    d.innerHTML = '<svg id="film-dot" width="26" height="26" viewBox="0 0 24 24"><path d="M5 3l14 8-6 1.500L10 19z" fill="#fff" stroke="#000" stroke-width="1.500"/></svg><p id="film-say"></p>';
    const css = document.createElement("style");
    css.textContent = "#film{position:fixed;inset:0;z-index:2147483647;pointer-events:none}#film-dot{position:absolute;left:0;top:0;transform:translate(var(--x,900px),var(--y,640px));transition:transform .6s cubic-bezier(.3,.7,.2,1)}#film-say{position:absolute;right:24px;top:18px;margin:0;padding:12px 22px;border-radius:14px;background:#58a6ff;color:#0a0a0a;font-size:21px;font-weight:500;white-space:nowrap;opacity:0;transition:opacity .25s}#film-say[data-on]{opacity:1}";
    d.append(css);
    document.body.append(d);
    const s = JSON.parse(sessionStorage.getItem("film") || "{}");
    d.style.setProperty("--x", s.x || "900px");
    d.style.setProperty("--y", s.y || "640px");
    if (s.say) Object.assign(document.getElementById("film-say"), { textContent: s.say }).dataset.on = "1";
  };
  const go = () => { put(); new MutationObserver(put).observe(document.body, { childList: true }); };
  document.body ? go() : addEventListener("DOMContentLoaded", go);
};
const caption = async (p, say) => {
  await p.evaluate((s) => {
    sessionStorage.setItem("film", JSON.stringify({ ...JSON.parse(sessionStorage.getItem("film") || "{}"), say: s }));
    const e = document.getElementById("film-say");
    if (!e) return;
    e.textContent = s;
    s ? (e.dataset.on = "1") : delete e.dataset.on;
  }, say);
};
const point = async (p, at) => {
  await at.scrollIntoViewIfNeeded();
  const b = await at.boundingBox();
  await p.evaluate(([x, y]) => {
    sessionStorage.setItem("film", JSON.stringify({ ...JSON.parse(sessionStorage.getItem("film") || "{}"), x, y }));
    const d = document.getElementById("film");
    d?.style.setProperty("--x", x);
    d?.style.setProperty("--y", y);
  }, [`${b.x + Math.min(b.width / 2, 120)}px`, `${b.y + b.height / 2}px`]);
  await sleep(750);
};
const press = async (p, at) => { await point(p, at); await at.click(); };
const type = async (p, words) => {
  await point(p, p.locator(".composer textarea"));
  await p.locator(".composer textarea").pressSequentially(words, { delay: 28 });
  await sleep(400);
  await press(p, p.locator(".composer button[type=submit]"));
};

try {
  const p = await person("maker@example.com");
  const acct = sql("select account_id from members where email='maker@example.com'");
  sql(`update accounts set name='Birchwood Joinery', use_case='business', onboarded_at=now(), plan='pro', business_details='12 Mill Lane, Dayton, Ohio', pay_details='Pay by bank transfer: account 0000 0000' where id='${acct}'`);
  sql(`insert into contacts (account_id, name, email, stage) values ('${acct}', 'Ana Ortiz', 'ana@example.com', 'lead')`);
  sql(`insert into tasks (account_id, title, due_on) values ('${acct}', 'Order oak for the Kim kitchen', current_date + 1)`);
  await p.context().addInitScript(layer);
  await p.setViewportSize({ width: 1280, height: 720 });
  ai.delay = 25;

  await p.goto(`${BASE}/app`);
  await p.waitForSelector(".newchat");
  await sleep(500);
  const stop = await film(p);
  on = true;
  await caption(p, "Say what you want done.");
  await sleep(900);

  const plan = (at) => ({ name: "set_plan", input: { steps: ["Find Ana in your customers", "Write the quote", "Finish it, once you approve"].map((title, i) => ({ title, status: i < at ? "done" : i === at ? "doing" : "todo" })) } });
  ai.title = "Quote for Ana";
  ai.reply = async (b) => {
    const n = b.messages.filter((m) => m.role === "assistant").length;
    await sleep(900);
    if (n === 0) return { tools: [plan(0), { name: "find_customers", input: { search: "Ana" } }] };
    if (n === 1) return { tools: [plan(1), { name: "save_invoice", input: { kind: "quote", customer_id: sql("select id from contacts where name='Ana Ortiz'"), items: [{ description: "Oak shelf, cut and oiled", quantity: 2, unit_price: 240 }, { description: "Fitting, half a day", quantity: 1, unit_price: 180 }] } }] };
    if (n === 2) return { tools: [plan(2), { name: "issue_invoice", input: { id: sql("select id from invoices limit 1"), title: "Quote 0001", customer: "Ana Ortiz", total: "$660.00" } }] };
    if (n === 3) return { tools: [plan(3)] };
    return { text: `Ana's quote for **$660.00** is ready. Send Ana this link to see it and accept:\n\n${BASE.replace(/:\d+$/, "")}/i/…` };
  };
  await type(p, "Write Ana a quote for two oak shelves at $240 each, plus $180 for fitting.");
  await p.waitForSelector(".turn");
  await caption(p, "It plans the work and does it.");
  await p.waitForSelector(".approve", { timeout: 30000 });
  await settled(p);
  await caption(p, "Nothing goes out until you approve it.");
  await sleep(2200);
  await press(p, p.locator(".approve button", { hasText: "Approve" }));
  await until(() => sql("select status from invoices limit 1") === "sent");
  await p.waitForSelector("text=is ready.");
  await settled(p);
  await sleep(1300);

  await caption(p, "Your customer opens the link.");
  await p.goto(`${BASE}/i/${sql("select token from invoices limit 1")}`);
  await sleep(2200);
  await press(p, p.locator("text=Accept this quote"));
  await p.waitForSelector(".bill-state");
  await caption(p, "One tap, and it's a yes.");
  await p.evaluate(() => scrollTo({ top: 0 }));
  await sleep(2000);
  await caption(p, "You see it at once.");
  await p.goto(`${BASE}/app/today`);
  await sleep(2600);

  await caption(p, "Need a website? Ask.");
  await p.goto(`${BASE}/app`);
  await p.waitForSelector(".newchat");
  const page = `<!DOCTYPE html><html lang="en"><head><meta name="viewport" content="width=device-width"><title>Birchwood Joinery</title><style>*{box-sizing:border-box}body{margin:0;font:18px/1.5 Georgia,serif;color:#22301f;background:#f4f1e8}header{padding:72px 8vw 56px;background:#22301f;color:#f4f1e8}h1{font-size:60px;line-height:1.05;margin:0 0 16px;max-width:12ch}a{display:inline-block;margin-top:24px;padding:14px 26px;background:#d9e27a;color:#22301f;text-decoration:none;border-radius:8px;font-weight:bold}section{display:grid;grid-template-columns:repeat(3,1fr);gap:28px;padding:48px 8vw}h2{margin:0 0 8px;font-size:24px}p{margin:0}</style></head><body><header><h1>Oak furniture, made to fit.</h1><p>Shelves, tables and kitchens in Dayton, Ohio.</p><a href="#ask">Ask for a quote</a></header><section><div><h2>Shelves</h2><p>Cut for your alcove, oiled by hand and fitted in half a day.</p></div><div><h2>Tables</h2><p>Solid oak, in the size your room needs.</p></div><div><h2>Kitchens</h2><p>Doors, drawers and worktops, designed with you.</p></div></section></body></html>`;
  ai.title = "Website";
  ai.reply = async (b) => {
    const n = b.messages.filter((m) => m.role === "assistant").length;
    await sleep(900);
    if (n === 0) return { tools: [{ name: "create_document", input: { title: "Birchwood Joinery", kind: "website", content: page } }] };
    if (n === 1) return { tools: [{ name: "publish_website", input: { document_id: sql("select id from documents limit 1"), title: "Birchwood Joinery", address: "birchwood" } }] };
    return { text: "Your website is online." };
  };
  await type(p, "Build me a one-page website and put it online.");
  await p.waitForSelector(".approve", { timeout: 30000 });
  await settled(p);
  await sleep(700);
  await press(p, p.locator(".approve button", { hasText: "Approve" }));
  await p.waitForSelector("text=Your website is online.");
  await sleep(900);
  await caption(p, "");
  await p.goto(`${BASE}/s/birchwood`);
  await sleep(2600);
  await p.goto(`${BASE}/login`);
  await p.evaluate(() => {
    document.getElementById("film").style.display = "none";
    const mark = document.querySelector(".wordmark").cloneNode(true);
    mark.style.fontSize = "46px";
    const e = document.createElement("div");
    e.style.cssText = "position:fixed;inset:0;z-index:99999;background:#0a0a0a;color:#ececec;display:grid;place-content:center;justify-items:center;gap:26px;font-size:40px;font-weight:500;text-align:center";
    e.append(mark, Object.assign(document.createElement("p"), { textContent: "Say what you want done. ModelCorp does it." }));
    document.body.append(e);
  });
  await sleep(2600);
  on = false;
  await stop();
  ok("filmed", frames.length > 100, String(frames.length));

  // Pages that don't change send no pictures, so each one is held until the next.
  const list = frames.map(([f, t], i) => `file '${f}'\nduration ${(((frames[i + 1]?.[1] ?? t + 1500) - t) / 1000).toFixed(3)}`).join("\n");
  writeFileSync(`${dir}/list.txt`, `${list}\nfile '${frames.at(-1)[0]}'\n`);
  const size = "scale=1600:900:flags=lanczos,format=yuv420p";
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", `${dir}/list.txt`, "-vf", `fps=30,${size}`, "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-movflags", "+faststart", "public/demo.mp4"]);
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-sseof", "-0.5", "-i", "public/demo.mp4", "-frames:v", "1", "-q:v", "3", "public/demo.jpg"]);
} catch (e) {
  await failed(e);
}
await finish();
