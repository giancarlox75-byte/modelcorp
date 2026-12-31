import "server-only";
import { steps, stepsFor, type Step } from "@/config/first-steps";
import { getTrade } from "@/config/trades";
import { db, must, type Account } from "./db";

/** What's left to get going, or null once it's done, hidden or not for a business. */
export async function firstSteps(a: Account) {
  if (a.steps_hidden || a.use_case === "individual") return null;
  const now = (await must(db().rpc("first_steps", { account: a.id }))) as Record<Step, boolean>;
  const list = stepsFor(getTrade(a.trade)).map((k) => ({ title: steps[k][0], about: steps[k][1], href: steps[k][2], done: now[k] }));
  const done = list.filter((x) => x.done).length;
  return done === list.length ? null : { list, done };
}
