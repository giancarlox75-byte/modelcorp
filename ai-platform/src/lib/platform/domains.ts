import "server-only";
import { createHmac } from "node:crypto";
import { getPlan } from "@/config/plans";
import { db, logActivity, logError, must, type Account } from "./db";
import { setup, siteUrl } from "./env";

/** Customers' own web addresses, through Cloudflare's custom hostnames. */
const target = () => process.env.CUSTOM_DOMAIN_TARGET!;
export const DOMAIN = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/;

/** Proves the domain is theirs. Without it, someone could take over an address its owner once pointed here. */
const proof = (account_id: string, domain: string) => `modelcorp-${createHmac("sha256", process.env.ENCRYPTION_KEY!).update(`domain:${account_id}:${domain}`).digest("hex").slice(0, 32)}`;
export const records = (account_id: string, domain: string) => [
  { type: "CNAME", name: domain, value: target() },
  { type: "TXT", name: `_modelcorp.${domain}`, value: proof(account_id, domain) },
];

async function cloudflare<T>(path: string, method = "GET", body?: unknown): Promise<{ ok: boolean; result: T }> {
  const res = await fetch(`${process.env.CLOUDFLARE_API_URL || "https://api.cloudflare.com/client/v4"}/zones/${process.env.CLOUDFLARE_ZONE_ID}/custom_hostnames${path}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(20_000),
  });
  if (res.status >= 500 || res.status === 401 || res.status === 403) throw new Error(`Cloudflare answered ${res.status}`);
  const data = await res.json();
  return { ok: res.ok, result: data.result as T };
}
type Hostname = { id: string; status: string; ssl?: { status: string } };

async function txt(name: string) {
  const res = await fetch(`${process.env.DNS_API_URL || "https://cloudflare-dns.com/dns-query"}?name=${encodeURIComponent(name)}&type=TXT`, { headers: { Accept: "application/dns-json" }, signal: AbortSignal.timeout(10_000), cache: "no-store" });
  if (!res.ok) throw new Error(`DNS answered ${res.status}`);
  const { Answer = [] } = (await res.json()) as { Answer?: { type: number; data: string }[] };
  return Answer.filter((a) => a.type === 16).map((a) => a.data.replace(/^"|"$/g, "").replace(/"\s*"/g, ""));
}

export async function askForDomain(account: Account, document_id: string, input: string) {
  if (!setup().domains) throw new Error("Own domains aren't switched on yet.");
  const domain = input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/?#].*$/, "").replace(/\.$/, "");
  const own = new URL(siteUrl()).hostname;
  if (domain.length > 200 || !DOMAIN.test(domain) || [own, target()].some((d) => domain === d || domain.endsWith(`.${d}`)) || domain.endsWith(".workers.dev")) throw new Error("Enter a domain you own, such as www.your-business.com");
  const mine = await must(db().from("sites").select("document_id, domain").eq("account_id", account.id));
  if (!mine.some((s) => s.document_id === document_id)) throw new Error("Put the website online first.");
  if (mine.some((s) => s.document_id !== document_id && s.domain === domain)) throw new Error("Another of your websites uses that domain.");
  const limit = getPlan(account.plan)!.limits.domains;
  if (mine.filter((s) => s.domain && s.document_id !== document_id).length >= limit) throw new Error(limit ? `Your plan includes ${limit} domains.` : "Your own domain is part of the Pro and Business plans.");
  await releaseDomains(account.id, document_id);
  await must(db().from("sites").update({ domain }).eq("account_id", account.id).eq("document_id", document_id).select("slug"));
}

/** Looks at the DNS records and asks Cloudflare for the certificate. Returns what is still missing, or null when it works. */
export async function checkDomain(account: Account, document_id: string): Promise<string | null> {
  const s = await must(db().from("sites").select("domain, domain_ref, domain_ready").eq("account_id", account.id).eq("document_id", document_id).maybeSingle());
  if (!setup().domains || !s?.domain) throw new Error("There's no domain to check.");
  if (s.domain_ready) return null;
  const domain = s.domain as string;
  if (!(await txt(`_modelcorp.${domain}`)).includes(proof(account.id, domain))) return "The TXT record isn't there yet. New records can take an hour to show, sometimes longer.";

  // Whoever controls the domain's records now is its owner, even if another workspace had it before.
  const before = await must(db().from("sites").update({ domain: null, domain_ref: null, domain_owned: false, domain_ready: false }).eq("domain", domain).eq("domain_owned", true).neq("document_id", document_id).select("account_id"));
  if (before[0]) await logActivity({ account_id: before[0].account_id, action: "A domain was moved to another workspace", detail: domain, outcome: "done" });

  let host: Hostname | undefined = s.domain_ref ? (await cloudflare<Hostname>(`/${s.domain_ref}`)).result : undefined;
  if (!host?.id) {
    const made = await cloudflare<Hostname>("", "POST", { hostname: domain, ssl: { method: "http", type: "dv" } });
    host = made.ok ? made.result : (await cloudflare<Hostname[]>(`?hostname=${encodeURIComponent(domain)}`)).result?.[0];
    if (!host?.id) throw new Error("That domain can't be used. Check the spelling, or try another.");
  }
  const ready = host.status === "active" && host.ssl?.status === "active";
  await must(db().from("sites").update({ domain_ref: host.id, domain_owned: true, domain_ready: ready }).eq("account_id", account.id).eq("document_id", document_id).select("slug"));
  if (ready) await logActivity({ account_id: account.id, action: "Connected a domain", detail: domain, outcome: "done" });
  return ready ? null : "The domain is yours. We're waiting for the CNAME record and the security certificate. This usually takes a few minutes: check again soon.";
}

/** Lets go of a site's domain, or of all the workspace's domains. */
export async function releaseDomains(account_id: string, document_id?: string) {
  let q = db().from("sites").select("document_id, domain_ref").eq("account_id", account_id).not("domain", "is", null);
  if (document_id) q = q.eq("document_id", document_id);
  for (const s of await must(q)) {
    if (s.domain_ref && setup().domains) await cloudflare(`/${s.domain_ref}`, "DELETE").catch((e) => logError("release domain", e, account_id));
    await must(db().from("sites").update({ domain: null, domain_ref: null, domain_owned: false, domain_ready: false }).eq("account_id", account_id).eq("document_id", s.document_id).select("slug"));
  }
}
