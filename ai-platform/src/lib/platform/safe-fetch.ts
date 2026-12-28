import "server-only";

const allowLocal = () => process.env.MCP_ALLOW_LOCAL === "true";

/** Refuses addresses that could point inside our own network. */
export function checkUrl(input: string | URL): URL {
  const url = new URL(input);
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (allowLocal() && host === "localhost") return url;
  const local = host === "localhost" || /\.(localhost|local|internal|lan|home|arpa)$/.test(host) || !host.includes(".");
  const ip = /^[\d.]+$/.test(host) || host.startsWith("[");
  if (url.protocol !== "https:" || url.username || url.password || local || ip || (url.port && url.port !== "443")) throw new Error("Use a public https:// address.");
  return url;
}

/**
 * Fetch for addresses customers type in. Redirects are refused, so a public
 * address can't bounce us to a private one. Cloudflare Workers can't reach
 * private networks; if you host on Node instead, also block private ranges in
 * the network's outbound rules, because a public name can resolve to a private IP.
 */
export const safeFetch: typeof fetch = async (input, init) => {
  const url = checkUrl(input instanceof Request ? input.url : input);
  const res = await fetch(input instanceof Request ? new Request(input, { redirect: "manual" }) : url, { ...init, redirect: "manual" });
  if (res.status >= 300 && res.status < 400) throw new Error("The address redirected somewhere else.");
  return res;
};
