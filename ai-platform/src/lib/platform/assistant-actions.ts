"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Result } from "./actions";
import { tones, type Tone } from "@/config/assistant";
import { assistantOf } from "./assistant";
import { hoursFrom } from "./booking";
import { canAutomate } from "./automation";
import { db, lockedOut, logActivity, must, requireAccount } from "./db";

async function member() {
  const s = await requireAccount();
  if (lockedOut(s)) redirect("/app");
  return s;
}

/** "www.shop.com, https://blog.shop.com/about" becomes the addresses a browser may show the chat on. */
function hosts(text: string) {
  const out = new Set<string>();
  for (const w of text.split(/[\s,]+/).filter(Boolean)) {
    const u = URL.canParse(w) ? new URL(w) : URL.canParse(`https://${w}`) ? new URL(`https://${w}`) : null;
    if (!u || !/^[a-z0-9.-]+(:\d{1,5})?$/.test(u.host) || !(u.hostname.includes(".") || u.hostname === "localhost")) throw new Error(`That isn't a website address: ${w.slice(0, 60)}`);
    const bare = u.host.replace(/^www\./, "");
    out.add(bare).add(`www.${bare}`);
  }
  if (out.size > 10) throw new Error("You can name up to five websites.");
  return [...out];
}

export async function saveAssistant(_: Result, f: FormData): Promise<Result> {
  const { account, role } = await member();
  if (role !== "owner") return { error: "Only the owner can change the assistant." };
  const text = (k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
  const is_on = f.get("is_on") === "on";
  if (is_on && !canAutomate(account)) return { error: "The assistant works for your visitors on Pro and Business. You can set it up and try it here first." };
  const about = text("about", 12_000);
  if (is_on && about.length < 40) return { error: "Tell it a little more about your business first, or it can't answer much." };
  const color = text("color", 7).toLowerCase();
  const cap = z.coerce.number().int().min(10).max(100_000).safeParse(f.get("monthly_credits"));
  if (!cap.success) return { error: "Choose a monthly limit of at least 10 credits." };
  let websites, hours;
  try {
    websites = hosts(text("websites", 1000));
    hours = hoursFrom(f);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const answers = f.get("answers") === "closed" ? "closed" : "always";
  if (answers === "closed" && !Object.values(hours).some((h) => h.length)) return { error: "Fill in your opening hours first, so it knows when you're closed." };
  const urgent_phone = text("urgent_phone", 40);
  if (urgent_phone && (!/^[+\d ().-]+$/.test(urgent_phone) || urgent_phone.replace(/\D/g, "").length < 7)) return { error: "Check the phone number for urgent calls." };
  const tone = z.enum(Object.keys(tones) as [Tone]).catch("warm").parse(f.get("tone"));
  const before = await assistantOf(account.id);
  await must(
    db().from("assistants").upsert({ account_id: account.id, is_on, name: text("name", 80), greeting: text("greeting", 300), about, ask_for: text("ask_for", 1000), answers, hours, tone, urgent_phone, reply_time: text("reply_time", 120), hand_over: text("hand_over", 1000), websites, on_sites: f.get("on_sites") === "on", color: /^#[0-9a-f]{6}$/.test(color) ? color : "#1f6feb", monthly_credits: cap.data, updated_at: new Date().toISOString() }).select("key"),
  );
  if (is_on !== Boolean(before?.is_on)) await logActivity({ account_id: account.id, action: is_on ? "Switched on your website assistant" : "Switched off your website assistant", outcome: "done" });
  revalidatePath("/app", "layout");
  return { ok: is_on ? answers === "closed" ? "Saved. It answers your visitors when you're closed." : "Saved. It's answering your visitors." : "Saved. It's off, so only you can try it." };
}

/** Forgets what was said. The cost stays, so that the monthly limit still counts it. */
export async function removeTalk(f: FormData) {
  const { account } = await member();
  await must(db().from("assist_chats").update({ messages: [], wants: "", gaps: [], who: "", contact_id: null, task_id: null, removed: true }).eq("account_id", account.id).eq("id", z.uuid().parse(f.get("id"))).select("id"));
  revalidatePath("/app/assistant");
  redirect("/app/assistant");
}
