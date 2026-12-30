import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { forgetAssistChats } from "@/lib/platform/assistant";
import { runAutomations } from "@/lib/platform/automation";
import { sendReminders } from "@/lib/platform/booking";
import { db, logActivity, logError, must, type Account } from "@/lib/platform/db";
import { notify } from "@/lib/platform/email";
import { siteUrl } from "@/lib/platform/env";
import { sendReports } from "@/lib/platform/report";
import { Problem, startRun } from "@/lib/platform/run";
import { forgetTrials } from "@/lib/platform/try";
import { watchOver } from "@/lib/platform/watch";

export const maxDuration = 800;

/** Runs due routines, reports, repeat invoices, follow-ups, booking reminders and the founder's alerts. Call every few minutes with "Authorization: Bearer <CRON_SECRET>". */
export async function POST(req: Request) {
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${process.env.CRON_SECRET}`);
  if (!process.env.CRON_SECRET || given.length !== wanted.length || !timingSafeEqual(given, wanted)) return new Response(null, { status: 401 });
  after(sendReports().catch((e) => logError("reports", e)));
  after(watchOver().catch((e) => logError("watch", e)));
  after(sendReminders().catch((e) => logError("reminders", e)));
  after(runAutomations().catch((e) => logError("automations", e)));
  after(forgetTrials().catch((e) => logError("trials", e)));
  after(forgetAssistChats().catch((e) => logError("assistant", e)));
  const due = await must(db().rpc("claim_routines", { max_rows: 5 }));
  const work = (due as { id: string; account_id: string; chat_id: string; title: string; request: string }[]).map(async (r) => {
    try {
      const account = (await must(db().from("accounts").select("*").eq("id", r.account_id).single())) as Account;
      const { stream, done } = await startRun(account, r.chat_id, { text: r.request }, { routine: true });
      await stream.cancel();
      await done;
      await notify(r.account_id, `${r.title} is ready`, `Your routine "${r.title}" has run. Read it, and approve anything that's waiting:\n${siteUrl()}/app/c/${r.chat_id}`);
    } catch (e) {
      const why = e instanceof Problem ? e.message : "Something went wrong on our side.";
      await logActivity({ account_id: r.account_id, chat_id: r.chat_id, action: `Routine: ${r.title}`, detail: `Skipped. ${why}`, outcome: "blocked" });
      if (!(e instanceof Problem)) await logError("routine", e, r.account_id);
    }
  });
  after(Promise.all(work));
  return Response.json({ started: work.length });
}
