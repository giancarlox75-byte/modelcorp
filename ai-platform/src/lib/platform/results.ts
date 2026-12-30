import "server-only";
import { db, must, type Account } from "./db";

type Results = {
  chased: number; chased_cents: number; found: number; found_cents: number;
  leads: Partial<Record<"website" | "booking" | "assistant", number>>;
  bookings: number; sent: Partial<Record<"invoice" | "reminder" | "review" | "text", number>>; fixed: number; late_cents: number; quoted_cents: number;
};
/** Only what the records show. Never an estimate of time or money saved. */
export const results = async (a: Account, days: number) => (await must(db().rpc("results", { account: a.id, since: new Date(Date.now() - days * 864e5).toISOString() }))) as Results;
