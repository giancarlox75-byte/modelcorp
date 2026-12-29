// Repeat invoices, follow-ups, texts, invitations, trade setups, apps, presentations and other ways to sign in.
import * as clock from "../../src/lib/platform/clock.ts";
import { check } from "../../src/lib/platform/craft.ts";
import { BASE, browser, failed, finish, last, ok, person, problems, result, say, settled, shot, sleep, tools, until } from "./kit.mjs";
import { ai, log, sql, stripeState } from "./services.mjs";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";

const cron = () => fetch(`${BASE}/api/cron`, { method: "POST", headers: { authorization: "Bearer cron-test" } });
/** A time zone where it's this hour now, so the tests don't depend on when they run. */
const zoneAt = (hour) => {
  let off = hour - new Date().getUTCHours();
  if (off > 12) off -= 24;
  if (off < -12) off += 24;
  return `Etc/GMT${off > 0 ? "-" : "+"}${Math.abs(off)}`;
};
const mails = (to, has = "") => log.mail.filter((m) => m.to[0] === to && m.subject.includes(has));

try {
  console.log("Setting up by trade");
  const p = await person("owner@example.com");
  await p.click("button[value=business]");
  await p.fill("#name", "Acme Cleaning");
  await p.selectOption("#trade", "cleaning");
  await p.click("text=Continue");
  await p.waitForURL(/step=3/);
  const acct = sql("select account_id from members where email='owner@example.com'");
  ok("choosing a trade adds things to book and first tasks", sql(`select count(*) from services where account_id='${acct}'`) === "3" && Number(sql(`select count(*) from tasks where account_id='${acct}'`)) >= 3 && sql(`select count(*) from services where price_cents is not null`) === "0");
  await p.goto(`${BASE}/app`);
  sql(`update accounts set timezone='${zoneAt(12)}', onboarded_at=now() where id='${acct}'`);
  await p.goto(`${BASE}/app`);
  ok("the chat suggests what that trade needs", (await p.innerText(".newchat")).includes("checklist app"));
  await shot(p, "g-new-chat");
  await p.goto(`${BASE}/app/settings`);
  await p.selectOption("#trade", "salon");
  await p.click("#business button[type=submit]");
  await until(() => sql(`select trade from accounts where id='${acct}'`) === "salon");
  await sleep(300);
  ok("changing trade later doesn't pile things up", sql(`select count(*) from services where account_id='${acct}'`) === "3" && !sql(`select string_agg(title, ',') from tasks where account_id='${acct}'`).includes("social media profiles"));

  const today = clock.today({ timezone: sql(`select timezone from accounts where id='${acct}'`) });
  const makeInvoice = (email, more = {}) => {
    const o = { status: "sent", due: "current_date + 9", cents: 12000, name: "Bell Ltd", ...more };
    return sql(`insert into invoices (account_id, kind, number, status, customer_name, customer_email, currency, items, total_cents, issued_on, due_on) values ('${acct}', 'invoice', 0, '${o.status}', '${o.name}', '${email}', 'USD', '[{"description":"Weekly clean","quantity":1,"unit_cents":${o.cents}}]', ${o.cents}, current_date - 30, ${o.due}) returning id`);
  };

  console.log("Repeat invoices");
  const inv = makeInvoice("bo@example.com");
  await p.goto(`${BASE}/app/money/${inv}`);
  await p.click("text=Repeat this invoice");
  ok("on the free plan each one waits as a draft", (await p.innerText("#repeat")).includes("waits for you as a draft") && !(await p.locator("#repeat [name=send]").count()));
  await p.selectOption("#every", "week");
  await p.fill("#first_on", today);
  await p.click("button:has-text('Repeat it')");
  await p.waitForSelector("text=It will repeat.");
  await Promise.all([cron(), cron()]);
  await until(() => sql("select count(*) from invoices where repeat_id is not null") !== "0");
  await sleep(800);
  ok("it makes one draft, even if two schedulers call", sql("select string_agg(status || total_cents, ',') from invoices where repeat_id is not null") === "draft12000", sql("select string_agg(status || total_cents, ',') from invoices where repeat_id is not null"));
  ok("moves to next week", sql(`select next_on = '${today}'::date + 7 from repeats`) === "t");
  ok("and tells the owner, not the customer", mails("owner@example.com", "Invoice ready").length === 1 && !mails("bo@example.com").length);
  await p.goto(`${BASE}/app/money`);
  await shot(p, "g-money");
  ok("it's listed on the Money page", (await p.innerText(".app-page")).includes("Every week."));
  await p.click("button:has-text('Turn off')");
  await until(() => sql("select enabled from repeats") === "f");
  sql("update repeats set next_on = current_date - 1");
  await cron();
  await sleep(1000);
  ok("turned off, it makes nothing", sql("select count(*) from invoices where repeat_id is not null") === "1");

  sql(`update accounts set plan='pro' where id='${acct}'`);
  await p.goto(`${BASE}/app`);
  ai.reply = tools({ name: "repeat_invoice", input: { id: inv, customer: "Bell Ltd", total: "$1.00", every: "month", first_date: today, days_to_pay: 14, send_by_itself: true } });
  await say(p, "Repeat Bo's invoice every month");
  const approve = async () => {
    await p.waitForSelector(".approve");
    await settled(p);
    const card = await p.innerText(".approve");
    await p.click(".approve >> text=Approve");
    await until(async () => (await p.locator(".approve").count()) === 0);
    await p.waitForSelector(".composer button[aria-label=Send]");
    await settled(p);
    return card;
  };
  await approve();
  const work = p.url();
  ok("a card that doesn't match the invoice does nothing", sql("select count(*) from repeats") === "1" && result().includes("don't match"), result());
  ai.reply = tools({ name: "repeat_invoice", input: { id: inv, customer: "Bell Ltd", total: "$120.00", every: "month", first_date: today, days_to_pay: 14, send_by_itself: true } });
  await say(p, "Try again");
  const card = await approve();
  ok("the AI can set one up, once approved", card.includes("$120.00") && sql("select every || send from repeats order by created_at desc limit 1") === "monthtrue", card + result());
  await cron();
  await until(() => mails("bo@example.com").length);
  const sent = mails("bo@example.com")[0];
  ok("on a paid plan it's finished and emailed by itself", sent?.subject.startsWith("Invoice 0003 from Acme") && sent.text.includes("$120.00") && sql("select count(*) from invoices where repeat_id is not null and status='sent'") === "1", JSON.stringify(sent));
  ok("answers go to the owner, and there's a way to stop", sent.reply_to === "owner@example.com" && sent.headers["List-Unsubscribe"].includes("/stop/") && sent.text.includes("/stop/"));

  console.log("Reminders and reviews");
  await p.goto(`${BASE}/app/settings`);
  await p.check("[name=auto_remind]");
  await p.check("[name=reviews]");
  for (const [link, why] of [["https://evil.example/review", "Use your own review link"], ["https://www.yelp.com/biz/acme", "Yelp doesn't allow"], ["https://google.com.evil.example/r", "Use your own review link"]]) {
    await p.fill("#review_link", link);
    await p.click("#followups button[type=submit]");
    ok(`a review link has to be a real review place (${new URL(link).hostname})`, await until(async () => (await p.innerText("#followups")).includes(why)), await p.innerText("#followups"));
  }
  await p.fill("#review_link", "https://g.page/r/abc/review");
  await p.check("[name=text_reminders]");
  await p.click("#followups button[type=submit]");
  await until(() => sql(`select auto_remind and text_reminders and review_since is not null from accounts where id='${acct}'`) === "t");
  await p.reload();
  await shot(p, "g-settings");
  ok("follow-ups are switched on by the owner", await p.isChecked("[name=auto_remind]"));

  const late = makeInvoice("late@example.com", { due: `'${today}'::date - 1`, name: "Late Co" });
  const off = makeInvoice("off@example.com", { due: `'${today}'::date - 3` });
  makeInvoice("soon@example.com", { due: `'${today}'::date` });
  await p.goto(`${BASE}/app/money/${off}`);
  await p.click("button:has-text(\"Don't remind them\")");
  await until(() => sql(`select remind from invoices where id='${off}'`) === "f");
  sql(`update accounts set timezone='${zoneAt(3)}' where id='${acct}'`);
  await cron();
  await sleep(1000);
  ok("nobody gets mail at night", !mails("late@example.com").length);
  sql(`update accounts set timezone='${zoneAt(12)}' where id='${acct}'`);
  await Promise.all([cron(), cron()]);
  await until(() => mails("late@example.com").length);
  await sleep(600);
  ok("a late invoice gets one reminder", mails("late@example.com", "Reminder: Invoice").length === 1 && mails("late@example.com").length === 1);
  ok("one that isn't late, or is switched off, gets none", !mails("off@example.com").length && !mails("soon@example.com").length);
  sql(`update invoices set due_on = due_on - 8 where id='${late}'`);
  await cron();
  await sleep(800);
  ok("the next one waits at least a few days", mails("late@example.com").length === 1);
  const token = /\/stop\/(\S+)/.exec(mails("late@example.com")[0].text)[1];
  const anon = await (await browser.newContext({ deviceScaleFactor: 2 })).newPage();
  anon.setDefaultTimeout(15000);
  ok("a made-up stop link doesn't work", (await fetch(`${BASE}/stop/${token.slice(0, -2)}xx`)).status === 404);
  await anon.goto(`${BASE}/stop/${token}`);
  await shot(anon, "g-stop");
  ok("opening the stop link changes nothing by itself", sql("select count(*) from mail_stops") === "0");
  await anon.click("button:has-text('Stop them')");
  await anon.waitForURL(/done=1/);
  sql(`update invoices set reminded_at = now() - interval '6 days' where id='${late}'`);
  await cron();
  await sleep(800);
  ok("after that they get no more", sql("select email from mail_stops") === "late@example.com" && mails("late@example.com").length === 1);

  const paid = [makeInvoice("fan@example.com"), makeInvoice("fan@example.com"), makeInvoice("new@example.com")];
  sql(`update invoices set status='paid' where id in ('${paid.join("','")}')`);
  await cron();
  await sleep(800);
  ok("nobody is asked for a review right after paying", !mails("fan@example.com").length);
  sql(`update accounts set review_since = now() - interval '9 days' where id='${acct}'`);
  sql(`update invoices set paid_at = now() - interval '3 days' where id in ('${paid.slice(0, 2).join("','")}')`);
  sql(`update invoices set paid_at = now() - interval '10 days' where id='${paid[2]}'`);
  await cron();
  await until(() => mails("fan@example.com").length);
  await cron();
  await sleep(800);
  ok("two days later they are asked once, even with two invoices", mails("fan@example.com").length === 1 && mails("fan@example.com")[0].text.includes("https://g.page/r/abc/review") && mails("fan@example.com")[0].text.includes("good or bad"));
  ok("and nobody who paid before it was switched on", !mails("new@example.com").length);
  sql(`update accounts set plan='starter' where id='${acct}'`);
  makeInvoice("free@example.com", { due: `'${today}'::date - 2` });
  await cron();
  await sleep(800);
  ok("the free plan sends nothing to customers by itself", !mails("free@example.com").length);
  sql(`update accounts set plan='pro' where id='${acct}'`);

  console.log("Text reminders");
  sql(`update accounts set booking_on=true, booking_slug='acme-clean', booking_timezone=timezone, booking_hours='{"0":[["09:00","17:00"]],"1":[["09:00","17:00"]],"2":[["09:00","17:00"]],"3":[["09:00","17:00"]],"4":[["09:00","17:00"]],"5":[["09:00","17:00"]],"6":[["09:00","17:00"]]}' where id='${acct}'`);
  const service = sql(`select id from services where account_id='${acct}' limit 1`);
  await anon.goto(`${BASE}/book/acme-clean?service=${service}`);
  await anon.locator("nav[aria-label=Days] a").last().click();
  await anon.locator("nav[aria-label=Times] a").first().click();
  await anon.waitForSelector("#email");
  await anon.fill("#name", "Tess");
  await anon.fill("#email", "tess@example.com");
  await anon.check("[name=text_ok]");
  await shot(anon, "g-book");
  await anon.fill("#phone", "+44 7700 900123");
  await anon.click("text=Book it");
  ok("a text needs a number in a country that's open", await until(async () => (await anon.innerText("body")).includes("with its country code")));
  await anon.fill("#phone", "+1 (555) 010-0199");
  if (!(await anon.isChecked("[name=text_ok]"))) await anon.check("[name=text_ok]");
  await anon.click("text=Book it");
  await anon.waitForURL(/new=1/);
  ok("they said yes to texts", sql("select text_ok from bookings where email='tess@example.com'") === "t");
  sql("update bookings set starts_at = now() + interval '20 hours', ends_at = now() + interval '21 hours', created_at = now() - interval '5 hours'");
  sql(`insert into bookings (account_id, status, title, name, email, phone, starts_at, ends_at, created_at) values ('${acct}', 'booked', 'Clean', 'Quiet', 'quiet@example.com', '+15550100188', now() + interval '22 hours', now() + interval '23 hours', now() - interval '5 hours')`);
  await Promise.all([cron(), cron()]);
  await until(() => log.texts.length && mails("quiet@example.com", "Reminder").length);
  await sleep(500);
  ok("one text the day before, only to who asked", log.texts.length === 1 && log.texts[0].To === "+15550100199" && log.texts[0].Body.includes("STOP"), JSON.stringify(log.texts));
  ok("its cost comes out of the credits", sql("select cost_micros from usage where purpose='text message'") === "30000");

  console.log("Work that isn't generic");
  const dull = `<!DOCTYPE html><html><head><style>body{font-family:Inter,sans-serif;background:linear-gradient(135deg,#667eea,#764ba2)}a{outline:none}</style></head><body><h1>Welcome to our website</h1><p>🚀 ✨ 💡 Your trusted partner. Call [phone number].</p><img src="https://x.example/a.jpg"></body></html>`;
  const good = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"><style>body{font:18px/1.6 Rockwell,"Roboto Slab",serif;background:#f3efe6;color:#1c2b22}a:focus-visible{outline:3px solid}h1{font-size:clamp(36px,7vw,72px)}</style></head><body><h1>Oak shelves, fitted by Friday</h1><img src="mcfile:1" alt="A shelf in a kitchen"></body></html>`;
  const seen = check("website", dull).join(" ");
  ok("a generic page is noticed", ["Lines anyone", "phone number", "viewport", "width of the screen", "Keyboard", "purple", "plain default", "Emoji", "alt", "outside file"].every((w) => seen.includes(w)), seen);
  ok("a page made with care is left alone", check("website", good).length === 0, check("website", good).join(" "));
  ok("documents are read too, and links and tick boxes aren't gaps", check("document", "Look no further. Hi [customer name], see [our prices](https://a.example). - [ ] Call\n- [x] Done").length === 2 && !check("document", "See [our prices](https://a.example).\n- [ ] Call\n- [x] Done").length);
  const began = Date.now();
  check("website", "<style ".repeat(28_000));
  check("website", "<img ".repeat(40_000));
  check("document", "[a ".repeat(60_000));
  ok("a broken page doesn't hold it up", Date.now() - began < 500, `${Date.now() - began} ms`);
  await p.goto(work);
  ai.reply = tools({ name: "create_document", input: { title: "Dull page", kind: "website", content: dull } });
  await say(p, "Make a website");
  await until(() => sql("select count(*) from documents where title='Dull page'") === "1");
  await settled(p);
  const told = JSON.stringify(last());
  ok("the AI is told how to design, and gets what it missed", told.includes("made for this one person") && told.includes("Lines anyone could use"));
  sql("delete from documents where title='Dull page'");

  console.log("Presentations and small apps");
  await p.goto(work);
  ai.reply = tools({ name: "create_document", input: { title: "Pitch", kind: "presentation", content: "# Acme Cleaning\n\nClean by Friday\n\n---\n\n# Why us\n\n- Same team every week\n- Bring our own supplies\n\nNotes: Tell the story about the bakery.\n\n---\n\n# Prices\n\n| Clean | Price |\n|---|---|\n| Weekly | $120 |" } });
  await say(p, "Make a pitch");
  await until(() => sql("select count(*) from documents where kind='presentation'") === "1");
  await settled(p);
  await p.goto(`${BASE}/app/documents/${sql("select id from documents where kind='presentation'")}`);
  await p.waitForSelector(".slides");
  await shot(p, "g-slides");
  ok("a presentation is slides, with its notes apart", (await p.locator(".slides .slide").count()) === 3 && !(await p.locator(".slide").nth(1).innerText()).includes("bakery") && (await p.innerText(".slide-notes")).includes("bakery"));
  await p.click("button:has-text('Present')");
  await p.waitForSelector(".present[open]");
  await p.keyboard.press("ArrowRight");
  await p.waitForSelector(".present :text('Why us')");
  await shot(p, "g-present");
  ok("presenting never shows the notes", !(await p.innerText(".present")).includes("bakery"));
  await p.click(".present >> text=End");
  ok("and ends", await until(async () => !(await p.locator(".present[open]").count())));

  const html = `<!DOCTYPE html><html><head><title>Counter</title></head><body><h1 id="n">?</h1><button id="add">Add</button><form id="f"><input name="email" aria-label="Email"><button>Send</button></form><p id="out"></p><script>
let n=0;const show=()=>document.getElementById("n").textContent=n;
mc.load().then(d=>{n=(d&&d.n)||0;show()});
document.getElementById("add").onclick=async()=>{n++;show();await mc.save({n});document.getElementById("out").textContent="saved"};
document.getElementById("f").onsubmit=async e=>{e.preventDefault();try{await mc.send({email:e.target.email.value,message:"From the app"});out.textContent="sent"}catch(x){out.textContent=x.message}};
(async()=>{const r=[];const t=async(n,f)=>{try{await f();r.push(n)}catch{}};
await t("parent",()=>parent.document.body.innerHTML);await t("cookie",()=>document.cookie);await t("storage",()=>localStorage.length);
await t("fetch",()=>fetch("${BASE}/api/export"));await t("outside",()=>fetch("https://evil.example/"));await t("top",()=>{top.location.href="https://evil.example/"});
document.body.dataset.broke=r.join()||"nothing"})();
</script></body></html>`;
  await p.goto(work);
  ai.reply = tools({ name: "create_document", input: { title: "Counter", kind: "app", content: html } });
  await say(p, "Make a counter app");
  await until(() => sql("select count(*) from documents where kind='app'") === "1");
  await settled(p);
  const app = sql("select id from documents where kind='app'");
  const quiet = problems.length;
  await p.goto(`${BASE}/app/documents/${app}`);
  const f = p.frameLocator("iframe.doc-frame");
  await f.locator("#n:text-is('0')").waitFor();
  await f.locator("#add").click();
  await f.locator("#out:text-is('saved')").waitFor();
  await shot(p, "g-app");
  ok("an app runs and saves for the workspace", sql("select data->>'n' from app_data") === "1");
  const broke = async (fr) => (await until(async () => (await fr.locator("body").getAttribute("data-broke")) !== null), fr.locator("body").getAttribute("data-broke"));
  ok("it can't reach the page, cookies, storage or the internet", (await broke(f)) === "nothing" && p.url().endsWith(app), await broke(f));
  await p.reload();
  await f.locator("#n:text-is('1')").waitFor();
  ok("what it saved is there next time", true);
  const x = await person("stranger@example.com");
  await x.goto(BASE);
  ok("a stranger can't open it", (await x.goto(`${BASE}/app/documents/${app}`)).status() !== 200 || !(await x.innerText("body")).includes("Counter"));

  await p.goto(work);
  ai.reply = tools({ name: "publish_website", input: { document_id: app, title: "Counter", address: "counter" } });
  await say(p, "Put it online");
  await p.waitForSelector(".approve");
  ok("putting it online needs approval", sql("select count(*) from sites") === "0");
  await approve();
  const live = await anon.goto(`${BASE}/s/counter`);
  const lf = anon.frameLocator("iframe");
  await lf.locator("#n:text-is('0')").waitFor();
  await lf.locator("#add").click();
  await lf.locator("#out:text-is('saved')").waitFor();
  await shot(anon, "g-live-app");
  ok("online, visitors start fresh and don't change the owner's data", live.status() === 200 && sql("select data->>'n' from app_data") === "1");
  ok("it's as sealed off there", (await broke(lf)) === "nothing" && anon.url().endsWith("/s/counter"), await broke(lf));
  await anon.reload();
  await lf.locator("#n:text-is('1')").waitFor();
  await lf.locator("[name=email]").fill("visitor@example.net");
  await lf.locator("#f button").click();
  ok("its form reaches the customer list", await until(() => sql("select source from contacts where email='visitor@example.net'") === "website"), await lf.locator("#out").innerText());
  problems.splice(quiet); // The app above breaks the rules on purpose, and the browser says so.

  console.log("Signing in other ways");
  const code = await (await browser.newContext()).newPage();
  code.setDefaultTimeout(15000);
  await code.goto(`${BASE}/signup`);
  await code.fill("#email", "code@example.com");
  await code.locator("form", { has: code.locator("#email") }).locator("button[type=submit]").click();
  await code.fill("#code", "999999");
  await code.click("text=Use the code");
  ok("a wrong code is refused", await until(async () => (await code.innerText("body")).includes("doesn't match")));
  await code.fill("#code", "123 456");
  await code.click("text=Use the code");
  await code.waitForURL(/\/app\/welcome/);
  ok("the code from the email signs you in", /\/app/.test(code.url()));

  await p.goto(`${BASE}/app/settings`);
  await shot(p, "g-invite");
  const invite = /https?:\/\/\S+\/invite\/[a-z0-9]{8}/.exec(await p.innerText("#invite"))[0];
  const g = await (await browser.newContext({ deviceScaleFactor: 2 })).newPage();
  g.setDefaultTimeout(15000);
  ai.google = null;
  await g.goto(invite);
  await g.goto(`${BASE}/signup?plan=pro`);
  await shot(g, "g-signup");
  await g.click("text=Continue with Google");
  await g.waitForURL(/error=google/);
  ok("changing your mind at Google brings you back with a reason", (await g.innerText("body")).includes("Signing in with Google didn't work"));
  ai.google = "friend@example.com";
  await g.goto(`${BASE}/signup?plan=pro`);
  await g.click("text=Continue with Google");
  await g.waitForURL(/\/app/);
  const friend = sql("select account_id from members where email='friend@example.com'");
  ok("Google opens an account, with no email to wait for", /\/app/.test(g.url()) && Boolean(friend), g.url());

  console.log("Inviting a friend");
  ok("the invitation is remembered", sql("select invited_by from referrals") === acct && sql("select account_id from referrals") === friend);
  sql(`update accounts set stripe_customer_id='cus_f' where id='${friend}'`);
  stripeState.subs = [{ id: "sub_f", object: "subscription", status: "active", created: 1, cancel_at: null, cancel_at_period_end: false, customer: "cus_f", items: { data: [{ price: { id: "price_pm" }, current_period_end: 1900000000 }] } }];
  const hook = async () => {
    const body = JSON.stringify({ id: "evt", object: "event", type: "customer.subscription.updated", data: { object: stripeState.subs[0] } });
    const t = Math.floor(Date.now() / 1000);
    return (await fetch(`${BASE}/api/stripe`, { method: "POST", body, headers: { "stripe-signature": `t=${t},v1=${createHmac("sha256", "whsec_test").update(`${t}.${body}`).digest("hex")}` } })).status;
  };
  await Promise.all([hook(), hook()]);
  await until(() => mails("owner@example.com", "A friend joined").length);
  await sleep(400);
  ok("when they pay, both get credits, once", sql("select count(*) || ' ' || sum(credits) from credit_grants") === "2 400" && mails("owner@example.com", "A friend joined").length === 1, sql("select count(*) || ' ' || sum(credits) from credit_grants"));
  await p.reload();
  ok("and the higher limit counts", (await p.innerText("#plan")).includes("1,700"), await p.innerText("#plan"));

  console.log("Phone app, blog and speech");
  const manifest = await (await fetch(`${BASE}/manifest.webmanifest`)).json();
  ok("it can be put on a phone's home screen", manifest.display === "standalone" && (await Promise.all(manifest.icons.map(async (i) => (await fetch(BASE + i.src)).status))).every((s) => s === 200));
  await p.addInitScript(() => {
    window.SpeechRecognition = class { start() { setTimeout(() => { this.onresult({ results: [[{ transcript: "write Ana a quote" }]] }); }, 50); } stop() { this.onend(); } abort() {} };
  });
  await p.goto(`${BASE}/app`);
  await p.click("button[aria-label='Talk instead of typing']");
  ok("spoken words land in the message box, and nothing is sent", (await until(async () => (await p.inputValue(".composer textarea")) === "write Ana a quote")) && p.url() === `${BASE}/app`);
  await p.click("button[aria-label='Stop listening']");

  if (process.env.AXE) {
    console.log("Accessibility and small screens");
    const pages = ["/signup", "/login", "/blog", "/blog/how-to-chase-a-late-invoice", "/app/settings", `/app/money/${late}`, "/app/money", `/app/documents/${sql("select id from documents where kind='presentation'")}`, `/app/documents/${app}`, `/stop/${token}`, "/s/counter"];
    const axe = readFileSync(process.env.AXE, "utf8");
    await Promise.all([1440, 390, 320].map(async (w) => {
      const v = await p.context().newPage();
      await v.setViewportSize({ width: w, height: 844 });
      for (const [n, path] of pages.entries()) {
        const name = path.replace(/[0-9a-f-]{36}/, "one").replace(/stop\/.*/, "stop");
        await v.goto(BASE + path);
        const over = await v.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        ok(`${name} fits ${w}px`, over <= 0, `${over}px too wide`);
        if (w === 320) continue;
        if (path !== "/s/counter") {
          await v.evaluate(axe);
          const bad = await v.evaluate(async () => (await window.axe.run({ exclude: [["iframe"]] })).violations.map((y) => `${y.id}: ${y.nodes[0].target}`));
          ok(`${name} passes axe at ${w}px`, !bad.length, bad.join(" | "));
        }
        if (w === 390) await shot(v, `gm-${n}`);
      }
      await v.close();
    }));
  }
  ok("no browser errors", problems.filter((x) => !x.includes("Content Security Policy")).length === 0, problems.join("\n"));
} catch (e) {
  await failed(e);
}
await finish();
