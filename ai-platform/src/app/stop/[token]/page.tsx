import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import "../../app/app.css";
import { Submit } from "@/components/app/Forms";
import { readStop } from "@/lib/platform/automation";
import { db, must } from "@/lib/platform/db";
import { setup } from "@/lib/platform/env";

export const metadata: Metadata = { title: "Stop these emails", robots: { index: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

async function stop(f: FormData) {
  "use server";
  const token = String(f.get("token"));
  const who = setup().data ? readStop(token) : null;
  if (!who) notFound();
  await must(db().from("mail_stops").upsert(who).select("email"));
  redirect(`/stop/${token}?done=1`);
}

/** For people who got an email from one of our customers. Nothing changes until they press the button: mail scanners open links too. */
export default async function Stop({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ done?: string }> }) {
  const { token } = await params;
  const who = setup().data ? readStop(token) : null;
  const a = who && (await must(db().from("accounts").select("name").eq("id", who.account_id).maybeSingle()));
  if (!who || !a) notFound();
  const done = (await searchParams).done;
  return (
    <main id="main" className="public-page">
      <h1>{done ? "You won't get more." : "Stop these emails?"}</h1>
      <p className="lead">
        {done ? `${a.name} can no longer send automatic emails to ${who.email} through ModelCorp.` : `${a.name} sends invoices, reminders or review requests to ${who.email} through ModelCorp.`}
      </p>
      {!done && (
        <form action={stop} className="btns">
          <input type="hidden" name="token" value={token} />
          <Submit kind="solid">Stop them</Submit>
        </form>
      )}
      <footer>An invoice you owe still has to be paid. Talk to {a.name} if something is wrong with it.</footer>
    </main>
  );
}
