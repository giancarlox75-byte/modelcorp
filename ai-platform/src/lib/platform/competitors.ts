import "server-only";
import { z } from "zod";
import { changeKinds, MAX_COMPETITORS, type ChangeKind } from "@/config/competitors";
import { today } from "./clock";
import { db, must, type Account } from "./db";

export type Competitor = { id: string; name: string; website: string; notes: string; checked_at: string | null; created_at: string };
export type Change = { id: string; competitor_id: string; kind: ChangeKind; what: string; matters: string; link: string; seen_on: string };

const web = z.url({ protocol: /^https?$/ }).max(500);
export const competitorInput = z.object({ name: z.string().trim().min(1).max(120), website: z.union([web, z.literal("")]), notes: z.string().trim().max(2000).describe("What they offer and charge, each fact with its link and date") });
export const changeInput = z.object({
  competitor_id: z.uuid(),
  kind: z.enum(Object.keys(changeKinds) as [ChangeKind]),
  what: z.string().trim().min(3).max(400).describe("What changed, with the old and new figure if you know them"),
  matters: z.string().trim().max(300).describe("Why it matters to this business"),
  link: web.describe("The page where you saw it"),
});

export async function competitors(a: Account) {
  const [list, changes] = await Promise.all([
    must(db().from("competitors").select("id, name, website, notes, checked_at, created_at").eq("account_id", a.id).order("name")),
    must(db().from("competitor_changes").select("id, competitor_id, kind, what, matters, link, seen_on").eq("account_id", a.id).order("seen_on", { ascending: false }).order("created_at", { ascending: false }).limit(200)),
  ]);
  return { list: list as Competitor[], changes: changes as Change[] };
}

/** Adds or changes competitors. The same name is the same competitor. */
export async function saveCompetitors(a: Account, given: (Partial<z.infer<typeof competitorInput>> & { id?: string })[]) {
  const old = (await competitors(a)).list;
  const out: { id: string; name: string }[] = [];
  let count = old.length;
  for (const { id, ...d } of given) {
    const same = old.find((c) => (id ? c.id === id : c.name.toLowerCase() === d.name?.toLowerCase()));
    if (id && !same) throw new Error("There's no competitor with that id.");
    if (!same && !d.name) throw new Error("A new competitor needs a name.");
    if (!same && ++count > MAX_COMPETITORS) throw new Error(`You can keep ${MAX_COMPETITORS} competitors. Remove one first.`);
    const q = same ? db().from("competitors").update(id ? d : { ...d, name: same.name }).eq("account_id", a.id).eq("id", same.id) : db().from("competitors").insert({ ...d, account_id: a.id });
    out.push(await must(q.select("id, name").single()));
  }
  return out;
}

/** Records a look at some competitors, and whatever had changed. */
export async function saveChanges(a: Account, looked: string[], changes: z.infer<typeof changeInput>[]) {
  const ids = [...new Set([...looked, ...changes.map((c) => c.competitor_id)])];
  const mine = await must(db().from("competitors").update({ checked_at: new Date().toISOString() }).eq("account_id", a.id).in("id", ids).select("id"));
  if (mine.length !== ids.length) throw new Error("There's no competitor with that id.");
  const known = new Set((await competitors(a)).changes.map((c) => `${c.competitor_id} ${c.what.toLowerCase()}`));
  const fresh = changes.filter((c) => !known.has(`${c.competitor_id} ${c.what.toLowerCase()}`));
  if (fresh.length) await must(db().from("competitor_changes").insert(fresh.map((c) => ({ ...c, account_id: a.id, seen_on: today(a) }))).select("id"));
  return { saved: fresh.length, already_known: changes.length - fresh.length };
}
