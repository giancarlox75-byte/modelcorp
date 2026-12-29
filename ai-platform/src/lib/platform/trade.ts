import "server-only";
import { getTrade } from "@/config/trades";
import { services } from "./booking";
import { saveTasks } from "./business";
import { db, must, type Account } from "./db";

/** Fills an account with what people in a trade need. It only adds: nothing they made themselves is changed. */
export async function setUpTrade(a: Account, id: string) {
  const t = getTrade(id);
  if (!t || a.trade === id) return;
  await must(db().from("accounts").update({ trade: id }).eq("id", a.id).select("id"));
  if (t.services.length && !(await services(a.id)).length) await must(db().from("services").insert(t.services.map(([name, minutes, about], n) => ({ account_id: a.id, name, minutes, about, created_at: new Date(Date.now() + n).toISOString() }))).select("id"));
  // The first setup brings its tasks. Changing trade later doesn't pile up more.
  if (!a.trade) await saveTasks(a.id, t.tasks.map((title) => ({ title })));
}
