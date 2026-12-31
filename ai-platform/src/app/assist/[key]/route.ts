import { inkOn } from "@/config/assistant";
import { findAssistant, resting } from "@/lib/platform/assistant";
import { getSession } from "@/lib/platform/db";
import { siteUrl } from "@/lib/platform/env";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** A business's assistant, on its own page or inside a frame on the websites its owner named. Only our own script runs here. */
export async function GET(_: Request, { params }: { params: Promise<{ key: string }> }) {
  const f = await findAssistant((await params).key);
  const mine = f && !f.assistant.blocked && (await getSession())?.account.id === f.account.id;
  const headers = {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Security-Policy": `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'self' ${f?.assistant.websites.join(" ") ?? ""}`,
    "X-Robots-Tag": "noindex",
  };
  const page = (title: string, body: string, status = 200) =>
    new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><link rel="stylesheet" href="/assist-chat.css"></head><body>${body}</body></html>`, { status, headers });
  if (!f || (!f.on && !mine)) return page("Not available", `<main class="off"><h1>This chat isn&rsquo;t open.</h1><p>Please contact the business directly.</p></main>`, 404);
  const { assistant: s, account: a } = f;
  const name = esc(s.name || a.name);
  const rest = !mine && resting(a, s);
  const quick = ["What do you offer?", "What does it cost?", a.booking_on && !a.booking_blocked ? "Book a time" : "Can someone contact me?"];
  return page(
    name,
    `<main style="--c:${s.color};--on:${inkOn(s.color)}" data-key="${s.key}"${rest ? " data-rest" : ""}>
<header><div><h1>${name}</h1><p>${rest ? "Leave a message" : "AI assistant"}</p></div><button type="button" id="close" aria-label="Close chat" hidden>&times;</button></header>
${mine ? `<p class="test">You&rsquo;re trying it out. It really answers and uses credits, but no lead or booking is saved.</p>` : ""}
<div id="talk" role="log" aria-live="polite" aria-label="Conversation" tabindex="0"><p class="them">${rest ? `We&rsquo;re open now, so a person will answer you.${s.urgent_phone ? ` If it can&rsquo;t wait, call ${esc(s.urgent_phone)}.` : ""}` : esc(s.greeting || "Hi! What can I help you with?")}</p></div>
<div id="quick">${quick.map((q) => `<button type="button">${q}</button>`).join("")}</div>
<form id="ask"><label class="sr" for="text">Your message</label><textarea id="text" rows="1" maxlength="1500" placeholder="Write a message"></textarea><button type="submit" aria-label="Send">&uarr;</button></form>
<form id="lead" hidden><p id="why"></p><label>Your name<input name="name" required maxlength="120" autocomplete="name"></label><label>Email<input name="email" type="email" maxlength="254" autocomplete="email"></label><label>Or phone<input name="phone" type="tel" maxlength="60" autocomplete="tel"></label><label>What do you need?<textarea name="wants" required rows="3" maxlength="2000"></textarea></label><p id="wrong" role="alert"></p><button type="submit">Send</button></form>
<footer>An AI answers and can be wrong. ${name} can read this chat. <a href="${siteUrl()}/privacy#assistant" target="_blank" rel="noopener">Privacy</a> <a href="${siteUrl()}/?from=assistant" target="_blank" rel="noopener">By ModelCorp</a></footer>
</main><script src="/assist-chat.js"></script>`,
  );
}
