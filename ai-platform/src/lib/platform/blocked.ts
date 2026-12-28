import "server-only";
import type { Account } from "./db";
import { setup } from "./env";
import { credits } from "./usage";

/** Why this account can't send a message right now, if it can't. */
export async function blockedReason(account: Account) {
  if (account.paused) return "ModelCorp is paused. Resume it to continue.";
  if (!setup().ai) return "The AI isn't connected yet, so messages can't be sent.";
  if ((await credits(account)).leftMicros <= 0) return "You've used this month's credits. Upgrade in Settings, or wait until they renew.";
}
