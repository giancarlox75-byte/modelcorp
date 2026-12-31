"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ASSESSMENT, profileFields } from "@/config/checkup";
import { connectors } from "@/config/connectors";
import { canConnect } from "./connectable";
import { appStart, shopAddress } from "./apps";
import { getPlan } from "@/config/plans";
import { getSupabase } from "@/lib/supabase";
import { priceFor, stripe, syncSubscription } from "./billing";
import { db, isAdmin, lockedOut, logActivity, logError, must, requireAccount } from "./db";
import { plain, sendEmail } from "./email";
import { DOMAIN, releaseDomains } from "./domains";
import { setup, siteUrl } from "./env";
import { deleteAllFiles } from "./files";
import { googleAuthUrl } from "./google";
import { mcpStart, mcpUrl, type McpConnection } from "./mcp";
import { payOnboarding } from "./payments";
import { checkUrl } from "./safe-fetch";
import { seal } from "./secrets";
import { getTrade } from "@/config/trades";
import { setUpTrade } from "./trade";

export type Result = { error?: string; ok?: string } | undefined;

const text = (f: FormData, name: string, max: number) => String(f.get(name) ?? "").trim().slice(0, max);
const uuid = (v: unknown) => z.uuid().parse(v);
async function owner() {
  const s = await requireAccount();
  if (s.role !== "owner") redirect("/app");
  return s;
}
async function member() {
  const s = await requireAccount();
  if (lockedOut(s)) redirect("/app");
  return s;
}

// ── Setting up ────────────────────────────────────────────────────────
export async function saveUse(f: FormData) {
  const { account } = await owner();
  const use_case = z.enum(["individual", "entrepreneur", "business", "team"]).parse(f.get("use"));
  await must(db().from("accounts").update({ use_case }).eq("id", account.id).select("id"));
  redirect("/app/welcome?step=2");
}

/** Forms without these questions leave the answers alone. */
const profile = (f: FormData) => (f.has("industry") ? { profile: Object.fromEntries(profileFields.map(([k]) => [k, text(f, k, 300)]).filter(([, v]) => v)) } : {});

export async function saveGoals(f: FormData) {
  const { account } = await owner();
  await must(db().from("accounts").update({ name: text(f, "name", 80) || "My workspace", goals: text(f, "goals", 2000), ...profile(f) }).eq("id", account.id).select("id"));
  if (f.get("trade")) await setUpTrade(account, String(f.get("trade")));
  if (f.get("from") === "settings") return revalidatePath("/app/settings");
  redirect("/app/welcome?step=3");
}

export async function finishSetup(f: FormData) {
  const { account, user } = await owner();
  const name = text(f, "project", 80);
  const project = name ? await must(db().from("projects").insert({ account_id: account.id, name, goal: text(f, "goal", 1000) }).select("id").single()) : null;
  await must(db().from("accounts").update({ onboarded_at: new Date().toISOString() }).eq("id", account.id).select("id"));
  // They picked a paid plan on the pricing page: take them to it.
  if (setup().billing && getPlan(user.interest)?.price.monthly) redirect("/app/settings#plan");
  const next = String(f.get("next") ?? "");
  const first = next === "assessment" ? ASSESSMENT : /^\d$/.test(next) ? getTrade(account.trade)?.asks[Number(next)] : undefined;
  const q = new URLSearchParams({ ...(project && { project: project.id }), ...(first && { ask: first }) });
  redirect(q.size ? `/app?${q}` : "/app");
}

export async function hideSteps() {
  const { account } = await owner();
  await must(db().from("accounts").update({ steps_hidden: true }).eq("id", account.id).select("id"));
  revalidatePath("/app/today");
}

// ── Chats, projects, documents, memory ────────────────────────────────
export async function newChat(projectId: string | null) {
  const { account } = await member();
  if (projectId) await must(db().from("projects").select("id").eq("account_id", account.id).eq("id", uuid(projectId)).single());
  const chat = await must(db().from("chats").insert({ account_id: account.id, project_id: projectId }).select("id").single());
  return chat.id as string;
}

export async function deleteChat(f: FormData) {
  const { account } = await member();
  await must(db().from("chats").delete().eq("account_id", account.id).eq("id", uuid(f.get("id"))).select("id"));
  revalidatePath("/app", "layout");
  redirect("/app");
}

export async function createProject(_: Result, f: FormData): Promise<Result> {
  const { account } = await member();
  const name = text(f, "name", 80);
  if (!name) return { error: "Give the project a name." };
  const limit = getPlan(account.plan)!.limits.projects;
  const { count } = await db().from("projects").select("id", { count: "exact", head: true }).eq("account_id", account.id);
  if (limit !== null && (count ?? 0) >= limit) return { error: `Your plan includes ${limit} projects. Delete one or upgrade in Settings.` };
  const p = await must(db().from("projects").insert({ account_id: account.id, name, goal: text(f, "goal", 1000) }).select("id").single());
  redirect(`/app/projects/${p.id}`);
}

export async function saveProject(f: FormData) {
  const { account } = await member();
  const id = uuid(f.get("id"));
  await must(db().from("projects").update({ name: text(f, "name", 80) || "Untitled", goal: text(f, "goal", 1000) }).eq("account_id", account.id).eq("id", id).select("id"));
  revalidatePath("/app", "layout");
}

const removable = { projects: "/app/projects", documents: "/app/documents", memories: "/app/settings", routines: "/app/settings" } as const;
export async function remove(f: FormData) {
  const { account } = await member();
  const table = z.enum(Object.keys(removable) as [keyof typeof removable]).parse(f.get("table"));
  if (table === "documents") {
    const id = uuid(f.get("id"));
    // Deleting it would delete the takedown too.
    if ((await must(db().from("sites").select("slug").eq("account_id", account.id).eq("document_id", id).eq("blocked", true))).length) redirect(`/app/documents/${id}`);
    await releaseDomains(account.id, id);
  }
  await must(db().from(table).delete().eq("account_id", account.id).eq("id", uuid(f.get("id"))).select("id"));
  revalidatePath("/app", "layout");
  redirect(removable[table]);
}

export async function toggleRoutine(f: FormData) {
  const { account } = await member();
  await must(db().from("routines").update({ enabled: f.get("enabled") === "true" }).eq("account_id", account.id).eq("id", uuid(f.get("id"))).select("id"));
  revalidatePath("/app/settings");
}

export async function setPaused(f: FormData) {
  const { account } = await member();
  const paused = f.get("paused") === "true";
  await must(db().from("accounts").update({ paused }).eq("id", account.id).select("id"));
  await logActivity({ account_id: account.id, action: paused ? "Paused ModelCorp" : "Resumed ModelCorp", outcome: "done" });
  revalidatePath("/app", "layout");
}

// ── Connections ───────────────────────────────────────────────────────
export async function connect(_: Result, f: FormData): Promise<Result> {
  const { account, user } = await owner();
  const listed = connectors.find((c) => c.id === f.get("connector"));
  const kind = listed?.kind ?? "mcp";
  const permission = listed?.readOnly || f.get("permission") === "read" ? "read" : "ask";
  if (listed && !canConnect(listed, isAdmin(user.email))) return { error: `${listed.name} isn't switched on yet.` };
  const name = listed?.name ?? text(f, "name", 40);
  if (!name) return { error: "Give the connection a name." };
  let url: string | null = null;
  if (kind === "mcp") {
    try {
      url = checkUrl(listed ? mcpUrl(listed) : text(f, "url", 500)).toString();
    } catch {
      return { error: "Enter a public address that starts with https://" };
    }
  }

  const app = kind === "oauth" ? listed!.id : null;
  const shop = app === "shopify" ? shopAddress(text(f, "shop", 200)) : "";
  if (shop === null) return { error: "Enter your store's address, such as my-store.myshopify.com" };

  // Connecting the same service again replaces it.
  const existing = await must(db().from("connections").select("id, kind, url, app").eq("account_id", account.id));
  const same = existing.find((c) => c.kind === kind && (app ? c.app === app : c.url === url));
  const limit = getPlan(account.plan)!.limits.connections;
  if (!same && limit !== null && existing.length >= limit) return { error: `Your plan includes ${limit} connection. Remove it first, or upgrade in Settings.` };

  const id = same?.id ?? crypto.randomUUID();
  const bearer = listed ? "" : text(f, "token", 4000);
  let secret: string | null = bearer ? await seal({ bearer }, id) : null;
  let to: string | null = null;
  if (kind === "google") {
    const verifier = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
    const state = `${id}.${crypto.randomUUID()}`;
    const challenge = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))).toString("base64url");
    secret = await seal({ state, verifier }, id);
    to = googleAuthUrl(state, challenge, permission);
  }
  if (app) ({ to, secret } = await appStart(app, id, permission, shop));
  const row = { id, account_id: account.id, kind, app, name, url, permission, secret, status: "pending", last_error: null };
  await must(db().from("connections").upsert(row).select("id"));
  if (kind === "mcp") {
    try {
      to = await mcpStart(row as McpConnection);
      if (!to) {
        await must(db().from("connections").update({ status: "connected" }).eq("id", id).select("id"));
        await logActivity({ account_id: account.id, action: `Connected ${name}`, outcome: "done" });
      }
    } catch (e) {
      await logError(`connect ${name}`, e, account.id);
      await db().from("connections").delete().eq("id", id);
      return { error: `${name} didn't accept the connection. Check the address${listed ? "" : " and access token"}, then try again.` };
    }
  }
  if (to) redirect(to);
  revalidatePath("/app", "layout");
  return { ok: `${name} is connected.` };
}

export async function disconnect(f: FormData) {
  const { account } = await owner();
  const gone = await must(db().from("connections").delete().eq("account_id", account.id).eq("id", uuid(f.get("id"))).select("name"));
  if (gone[0]) await logActivity({ account_id: account.id, action: `Disconnected ${gone[0].name}`, outcome: "done" });
  revalidatePath("/app", "layout");
}

/** Narrowing takes effect at once. Google needs a new sign-in to widen, because its own permission is narrower too. */
export async function setPermission(f: FormData) {
  const { account } = await owner();
  const permission = f.get("permission") === "read" ? "read" : "ask";
  let q = db().from("connections").update({ permission }).eq("account_id", account.id).eq("id", uuid(f.get("id")));
  if (permission === "ask") q = q.eq("kind", "mcp");
  await must(q.select("id"));
  revalidatePath("/app/connections");
}

// ── Team ──────────────────────────────────────────────────────────────
export async function invite(_: Result, f: FormData): Promise<Result> {
  const { account } = await owner();
  const email = z.email().max(254).safeParse(text(f, "email", 254).toLowerCase());
  if (!email.success) return { error: "Check the email address." };
  const { count } = await db().from("activity").select("id", { count: "exact", head: true }).eq("account_id", account.id).eq("action", "Invited a teammate").gte("created_at", new Date(Date.now() - 864e5).toISOString());
  if ((count ?? 0) >= 20) return { error: "That's a lot of invitations for one day. Try again tomorrow." };
  const seats = getPlan(account.plan)!.limits.seats;
  const members = await must(db().from("members").select("email").eq("account_id", account.id));
  const invites = await must(db().from("invites").select("email").eq("account_id", account.id));
  if (members.length + invites.length >= seats) return { error: seats === 1 ? "Teams are part of the Business plan." : `Your plan includes ${seats} people.` };
  await must(db().from("invites").upsert({ account_id: account.id, email: email.data }).select("email"));
  revalidatePath("/app/settings");
  await logActivity({ account_id: account.id, action: "Invited a teammate", detail: email.data, outcome: "done" });
  const told = await sendEmail(email.data, `Join ${plain(account.name)} on ModelCorp`, `You've been invited to work in ${plain(account.name)} on ModelCorp.\n\nCreate your account with this email address and you'll join it:\n${siteUrl()}/signup\n\nIf you weren't expecting this, you can ignore it.`);
  return { ok: `${email.data} joins this workspace when they create an account with that address. ${told ? "We've emailed them the link." : "ModelCorp doesn't email them, so send them the sign-up link yourself."}` };
}

/** Someone who leaves a team keeps their sign-in, with an empty workspace of their own. */
async function ownWorkspace(user_id: string, email: string) {
  const own = await must(db().from("accounts").insert({}).select("id").single());
  await must(db().from("members").insert({ account_id: own.id, user_id, email }).select("user_id"));
}

export async function removePerson(f: FormData) {
  const { account, user } = await owner();
  const email = text(f, "email", 254);
  if (email === user.email) return;
  await must(db().from("invites").delete().eq("account_id", account.id).eq("email", email).select("email"));
  const gone = await must(db().from("members").delete().eq("account_id", account.id).eq("email", email).eq("role", "member").select("user_id"));
  for (const m of gone) await ownWorkspace(m.user_id, email);
  revalidatePath("/app/settings");
}

export async function sendFeedback(_: Result, f: FormData): Promise<Result> {
  const { account } = await requireAccount();
  const message = text(f, "message", 4000);
  if (!message) return { error: "Write something first." };
  await must(db().from("feedback").insert({ account_id: account.id, message, page: text(f, "page", 200) }).select("id"));
  return { ok: "Thank you. It's been saved for the ModelCorp team to read." };
}

// ── Billing ───────────────────────────────────────────────────────────
export async function checkout(f: FormData) {
  const { account, user } = await owner();
  if (!setup().billing) redirect("/app/settings");
  if (account.stripe_subscription_id) return portal();
  const plan = z.enum(["pro", "business"]).parse(f.get("plan"));
  const billing = f.get("billing") === "annual" ? "annual" : "monthly";
  let customer = account.stripe_customer_id;
  if (!customer) {
    customer = (await stripe().customers.create({ email: user.email, metadata: { account_id: account.id } }, { idempotencyKey: `customer-${account.id}` })).id;
    await must(db().from("accounts").update({ stripe_customer_id: customer }).eq("id", account.id).select("id"));
  }
  const s = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    line_items: [{ price: priceFor(plan, billing), quantity: 1 }],
    allow_promotion_codes: true,
    success_url: `${siteUrl()}/app/settings?billing=done`,
    cancel_url: `${siteUrl()}/app/settings`,
  });
  redirect(s.url!);
}

export async function portal() {
  const { account } = await owner();
  if (!setup().billing || !account.stripe_customer_id) redirect("/app/settings");
  const s = await stripe().billingPortal.sessions.create({ customer: account.stripe_customer_id, return_url: `${siteUrl()}/app/settings` });
  redirect(s.url);
}

/** Card payments on invoices: opens the customer's own Stripe account, or carries on setting it up. */
export async function setUpCards(_: Result, f: FormData): Promise<Result> {
  const { account, user } = await owner();
  if (!setup().cards) return { error: "Card payments aren't switched on yet." };
  const country = z.string().regex(/^[A-Z]{2}$/).safeParse(f.get("country"));
  if (!account.pay_account_id && !country.success) return { error: "Choose the country your business is in." };
  let to: string;
  try {
    to = await payOnboarding(account, user.email, country.data ?? "");
  } catch (e) {
    await logError("card payments", e, account.id);
    return { error: "Stripe couldn't start the setup. Try again in a moment." };
  }
  redirect(to);
}

export async function changeCards(f: FormData) {
  const { account } = await owner();
  const to = z.enum(["on", "off", "restart"]).parse(f.get("to"));
  // A working account is only switched off, so that refunds and late payments keep being recorded.
  let q = db().from("accounts").update(to === "restart" ? { pay_account_id: null } : { pay_on: to === "on" }).eq("id", account.id);
  if (to === "restart") q = q.eq("pay_ready", false);
  await must(q.select("id"));
  revalidatePath("/app/settings");
}

export async function deleteAccount(_: Result, f: FormData): Promise<Result> {
  const { account, user } = await owner();
  if (text(f, "confirm", 20).toLowerCase() !== "delete") return { error: "Type delete to confirm." };
  if (account.stripe_customer_id && setup().billing) {
    try {
      const subs = await stripe().subscriptions.list({ customer: account.stripe_customer_id, status: "all", limit: 20 });
      for (const s of subs.data) if (!["canceled", "incomplete_expired"].includes(s.status)) await stripe().subscriptions.cancel(s.id);
      await syncSubscription(account.stripe_customer_id);
    } catch (e) {
      // Never delete the account while a card could still be charged.
      await logError("delete account", e, account.id);
      return { error: "We couldn't cancel your subscription, so nothing was deleted. Try again in a moment." };
    }
  }
  try {
    await deleteAllFiles(account.id);
  } catch (e) {
    await logError("delete files", e, account.id);
    return { error: "We couldn't delete your files, so your account is still here. Try again in a moment." };
  }
  await releaseDomains(account.id);
  const team = await must(db().from("members").select("user_id, email").eq("account_id", account.id).eq("role", "member"));
  await must(db().from("accounts").delete().eq("id", account.id).select("id"));
  for (const m of team) await ownWorkspace(m.user_id, m.email);
  await (await getSupabase())?.auth.signOut();
  const { error } = await db().auth.admin.deleteUser(user.id);
  if (error) await logError("delete user", error);
  redirect("/?deleted=1");
}

/** For the founder: takes down, or restores, a customer's website, booking page or assistant that breaks the terms. */
export async function blockSite(_: Result, f: FormData): Promise<Result> {
  const { user } = await requireAccount();
  if (!isAdmin(user.email)) redirect("/app");
  const address = text(f, "slug", 400).replace(/[?#].*$/, "").replace(/\/+$/, "");
  const slug = address.split("/").pop()!.toLowerCase();
  const blocked = f.get("blocked") === "true";
  const hit = await must(
    /\/assist\//.test(address)
      ? db().from("assistants").update({ blocked }).eq("key", z.uuid().catch("00000000-0000-0000-0000-000000000000").parse(slug)).select("slug:key")
    : /\/book\//.test(address)
      ? db().from("accounts").update({ booking_blocked: blocked }).eq("booking_slug", slug).select("slug:booking_slug")
      : DOMAIN.test(slug)
        ? db().from("sites").update({ blocked }).eq("domain", slug).eq("domain_owned", true).select("slug")
        : db().from("sites").update({ blocked }).eq("slug", slug).select("slug"),
  );
  return hit.length ? { ok: `${slug} is ${blocked ? "offline" : "online again"}.` } : { error: "There's no website at that address." };
}
