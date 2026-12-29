import "server-only";
import { INVITE_CREDITS, INVITE_MONTHS } from "@/config/growth";
import { db, logActivity, must, type Account } from "./db";
import { notify } from "./email";
import { siteUrl } from "./env";

/** The account's own invitation link, made the first time someone looks at it. */
export async function inviteLink(a: Account) {
  let code = a.invite_code;
  if (!code) {
    const letters = "abcdefghjkmnpqrstuvwxyz23456789";
    const fresh = [...crypto.getRandomValues(new Uint8Array(8))].map((n) => letters[n % letters.length]).join("");
    await must(db().from("accounts").update({ invite_code: fresh }).eq("id", a.id).is("invite_code", null).select("id"));
    code = (await must(db().from("accounts").select("invite_code").eq("id", a.id).single())).invite_code as string;
  }
  return `${siteUrl()}/invite/${code}`;
}

export async function invitedBy(a: Account) {
  const rows = await must(db().from("referrals").select("rewarded_at").eq("invited_by", a.id));
  return { joined: rows.length, paid: rows.filter((r) => r.rewarded_at).length };
}

/** A new account arrived with someone's invitation. */
export async function rememberInvite(account_id: string, code: string) {
  const from = await must(db().from("accounts").select("id").eq("invite_code", code).maybeSingle());
  if (from && from.id !== account_id) await db().from("referrals").upsert({ account_id, invited_by: from.id }, { onConflict: "account_id", ignoreDuplicates: true });
}

/** Called whenever a paid plan is confirmed. Only the first time counts. */
export async function rewardInvite(account_id: string) {
  const host = (await must(db().rpc("reward_referral", { account: account_id, extra: INVITE_CREDITS, months: INVITE_MONTHS }))) as string | null;
  if (!host) return;
  const what = `${INVITE_CREDITS} extra credits a month for ${INVITE_MONTHS} months`;
  await Promise.all([host, account_id].map((id) => logActivity({ account_id: id, action: "Thank you for the invitation", detail: what, outcome: "done" })));
  await notify(host, "A friend joined. Here are your credits.", `Someone you invited chose a paid plan, so you both get ${what}.\n\n${siteUrl()}/app/settings#invite`);
}
