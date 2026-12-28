import "server-only";
import { getPlan } from "@/config/plans";
import { db, must, type Account } from "./db";
import { siteUrl } from "./env";
import { fileBytes, isImage } from "./files";

export type Site = { slug: string; document_id: string; views: number; blocked: boolean; updated_at: string };
export const siteLink = (slug: string) => `${siteUrl()}/s/${slug}`;
export const toSlug = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48).replace(/-+$/, "");

const PICTURE = /mcfile:([0-9a-f-]{36})/g;
export const picturesIn = (html: string) => [...new Set([...html.matchAll(PICTURE)].map((m) => m[1]))];

/** Puts a website online, or brings its live copy up to date. */
export async function publish(account: Account, document_id: string, address: string) {
  const doc = await must(db().from("documents").select("id, title, kind, content").eq("account_id", account.id).eq("id", document_id).maybeSingle());
  if (!doc || doc.kind !== "website") throw new Error("There's no website with that id.");
  const mine = (await must(db().from("sites").select("slug, document_id, blocked").eq("account_id", account.id))) as Site[];
  const live = mine.find((s) => s.document_id === document_id);
  if (live?.blocked) throw new Error("This site was taken down for breaking the terms.");
  const slug = toSlug(address) || live?.slug || toSlug(doc.title);
  if (slug.length < 3) throw new Error("Choose an address with at least 3 letters or numbers.");
  const limit = getPlan(account.plan)!.limits.sites;
  if (!live && mine.length >= limit) throw new Error(`Your plan includes ${limit === 1 ? "one live website" : `${limit} live websites`}. Take one offline, or upgrade in Settings.`);
  const row = { slug, account_id: account.id, document_id, html: doc.content, updated_at: new Date().toISOString() };
  const q = live ? db().from("sites").update(row).eq("account_id", account.id).eq("document_id", document_id) : db().from("sites").insert(row);
  const { error } = await q.select("slug").single();
  if (error?.code === "23505") throw new Error("That address is taken. Choose another.");
  if (error) throw new Error(error.message);
  return { slug, link: siteLink(slug), title: doc.title as string };
}

/** The published page. Its scripts never run, it can't read anything of ours, and its forms can only reach the owner's customer list. */
export function livePage(slug: string, html: string, credit: boolean) {
  const base = siteLink(slug);
  const foot = credit ? `<p style="margin:0;padding:14px;background:#0a0a0a;color:#fff;font:14px/1.4 sans-serif;text-align:center">Made with <a href="${siteUrl()}/?from=site" style="color:#fff">ModelCorp</a></p>` : "";
  // A page that sends its visitors straight elsewhere is only useful for scams.
  const page = html.replace(/<meta\b[^>]*\brefresh\b[^>]*>/gi, "").replace(PICTURE, `${base}/$1`).replace(/(\baction\s*=\s*["']?)mcform\b/gi, `$1${base}/lead`);
  const cut = page.toLowerCase().lastIndexOf("</body>");
  return cut < 0 ? page + foot : page.slice(0, cut) + foot + page.slice(cut);
}
export const liveHeaders = (slug: string) => ({
  "Content-Type": "text/html; charset=utf-8",
  "Content-Security-Policy": `default-src 'none'; style-src 'unsafe-inline'; img-src ${siteUrl()} data:; font-src data:; form-action ${siteLink(slug)}/lead; base-uri 'none'; frame-ancestors 'none'; sandbox allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation`,
});

/** The preview has no sign-in, so its pictures are put inside the page. */
export async function previewPage(account_id: string, html: string) {
  const ids = picturesIn(html).slice(0, 12);
  if (!ids.length) return html;
  const files = await must(db().from("files").select("id, type").eq("account_id", account_id).in("id", ids));
  const data = new Map(await Promise.all(files.filter((f) => isImage(f.type)).map(async (f) => [f.id, `data:${f.type};base64,${Buffer.from(await fileBytes(account_id, f.id)).toString("base64")}`] as const)));
  return html.replace(PICTURE, (all, id) => data.get(id) ?? all);
}
