import { appReady, shopifyWebhookSigned } from "@/lib/platform/apps";
import { readBody } from "@/lib/platform/body";
import { db, logError, must } from "@/lib/platform/db";

/** The notices Shopify requires every app to accept: a store left, or someone asked about or wants their data removed. */
export async function POST(req: Request) {
  if (!appReady("shopify")) return new Response(null, { status: 503 });
  const body = await readBody(req, 1_000_000);
  if (!body) return new Response(null, { status: 413 });
  if (!(await shopifyWebhookSigned(new Uint8Array(body), req.headers.get("x-shopify-hmac-sha256") ?? ""))) return new Response(null, { status: 401 });
  const topic = req.headers.get("x-shopify-topic") ?? "";
  const { shop_domain, myshopify_domain, customer } = JSON.parse(new TextDecoder().decode(body)) as { shop_domain?: string; myshopify_domain?: string; customer?: { id?: number } };
  const shop = shop_domain ?? myshopify_domain ?? "";
  if (/^(shop\/redact|app\/uninstalled)$/.test(topic)) await must(db().from("connections").delete().eq("app", "shopify").eq("url", `https://${shop}`).select("id"));
  // Orders aren't copied here, but a chat may mention someone. A person has 30 days to look, so it goes on the admin page.
  else if (/^customers\/(data_request|redact)$/.test(topic)) await logError("Shopify privacy request", new Error(`${topic} for ${shop}, customer ${Number(customer?.id) || "unknown"}. Answer within 30 days.`));
  return new Response(null, { status: 200 });
}
