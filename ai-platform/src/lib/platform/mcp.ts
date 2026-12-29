import "server-only";
import { auth, createMCPClient, type OAuthClientProvider } from "@ai-sdk/mcp";
import type { ToolSet } from "ai";
import { connectors } from "@/config/connectors";
import { db, logError, must } from "./db";
import { siteUrl } from "./env";
import { checkUrl, safeFetch } from "./safe-fetch";
import { open, seal } from "./secrets";

/** The app registered with a service that doesn't let apps register themselves. */
const listed = (url: string) => connectors.find((c) => c.url && mcpUrl(c) === new URL(url).toString());
export const mcpUrl = (c: { id: string; url?: string }) => new URL(process.env.APPS_TEST_URL ? `${process.env.APPS_TEST_URL}/mcp-${c.id}` : c.url!).toString();
const registered = (url: string) => {
  const c = listed(url);
  if (!c?.register) return null;
  const key = c.id.toUpperCase();
  return { client_id: process.env[`${key}_CLIENT_ID`] ?? "", client_secret: process.env[`${key}_CLIENT_SECRET`] ?? "", scope: process.env[`${key}_SCOPES`] };
};
export const mcpReady = (id: string) => Boolean(process.env[`${id.toUpperCase()}_CLIENT_ID`] && process.env[`${id.toUpperCase()}_CLIENT_SECRET`]);

type Tokens = NonNullable<Awaited<ReturnType<OAuthClientProvider["tokens"]>>>;
type Client = NonNullable<Awaited<ReturnType<OAuthClientProvider["clientInformation"]>>>;
type Server = Parameters<NonNullable<OAuthClientProvider["saveAuthorizationServerInformation"]>>[0];
export type McpSecret = { bearer?: string; tokens?: Tokens; client?: Client; server?: Server; verifier?: string; state?: string };
export type McpConnection = { id: string; account_id: string; name: string; url: string; permission: string; secret: string | null };

/** Keeps one connection's OAuth details, encrypted, in its own row. */
function provider(conn: McpConnection, secret: McpSecret, onRedirect?: (url: URL) => void): OAuthClientProvider {
  const own = registered(conn.url);
  const save = async (change: Partial<McpSecret>) => {
    Object.assign(secret, change);
    await must(db().from("connections").update({ secret: await seal(secret, conn.id) }).eq("id", conn.id).select("id"));
  };
  return {
    redirectUrl: `${siteUrl()}/app/connections/callback`,
    clientMetadata: { client_name: "ModelCorp", redirect_uris: [`${siteUrl()}/app/connections/callback`], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" },
    tokens: () => secret.tokens,
    saveTokens: (tokens) => save({ tokens }),
    // Our own secret goes along only once the service's sign-in address is known and kept.
    clientInformation: () => (own ? { client_id: own.client_id, ...(secret.server && { client_secret: own.client_secret }) } : secret.client),
    saveClientInformation: (client) => save({ client }),
    isClientInformationDynamicallyRegistered: () => !own,
    authorizationServerInformation: () => secret.server,
    saveAuthorizationServerInformation: (server) => save({ server }),
    codeVerifier: () => secret.verifier ?? "",
    saveCodeVerifier: (verifier) => save({ verifier }),
    state: () => `${conn.id}.${crypto.randomUUID()}`,
    saveState: (state) => save({ state }),
    storedState: () => secret.state,
    redirectToAuthorization: (url) => {
      if (!onRedirect) throw new Error("Sign-in expired. Connect it again.");
      // The service chooses this address. Only a normal web address may open in the customer's browser.
      onRedirect(checkUrl(url));
    },
    invalidateCredentials: async (scope, context) => {
      if (scope === "tokens" && context) {
        // Another run may have refreshed already; keep its newer tokens.
        const row = await must(db().from("connections").select("secret").eq("id", conn.id).single());
        const now = row.secret ? await open<McpSecret>(row.secret, conn.id) : {};
        if (now.tokens?.access_token !== context.tokens.access_token) return void Object.assign(secret, now);
      }
      if (scope === "all") await save({ tokens: undefined, client: undefined, server: undefined, verifier: undefined });
      else await save({ [scope]: undefined });
    },
  };
}

const read = async (conn: McpConnection): Promise<McpSecret> => (conn.secret ? open<McpSecret>(conn.secret, conn.id) : {});

async function connect(conn: McpConnection, secret: McpSecret) {
  return createMCPClient({
    clientName: "ModelCorp",
    transport: {
      type: "http",
      url: conn.url,
      fetch: safeFetch,
      redirect: "error",
      ...(secret.bearer ? { headers: { Authorization: `Bearer ${secret.bearer}` } } : { authProvider: provider(conn, secret) }),
    },
  });
}

/** Starts sign-in. Returns where to send the customer, or null if the service needed no sign-in. */
export async function mcpStart(conn: McpConnection): Promise<string | null> {
  const secret = await read(conn);
  if (!secret.bearer) {
    let to: URL | undefined;
    const open = await fetchNeedsAuth(conn.url);
    if (open) {
      const result = await auth(provider(conn, secret, (u) => (to = u)), { serverUrl: conn.url, scope: registered(conn.url)?.scope || undefined, fetchFn: safeFetch });
      if (result === "REDIRECT" && to) return to.toString();
    }
  }
  await mcpCheck(conn);
  return null;
}

async function fetchNeedsAuth(url: string) {
  const res = await safeFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "ModelCorp", version: "1" } } }),
    signal: AbortSignal.timeout(15_000),
  });
  await res.body?.cancel();
  return res.status === 401 || res.status === 403;
}

export async function mcpFinish(conn: McpConnection, params: URLSearchParams) {
  const secret = await read(conn);
  if (!secret.state || secret.state !== params.get("state")) throw new Error("That sign-in link is no longer valid. Try again.");
  await auth(provider(conn, secret), { serverUrl: conn.url, authorizationCode: params.get("code")!, callbackState: params.get("state") ?? undefined, callbackIssuer: params.get("iss") ?? undefined, fetchFn: safeFetch });
  await mcpCheck({ ...conn, secret: await seal(secret, conn.id) });
}

/** Proves the connection works by listing its tools. */
export async function mcpCheck(conn: McpConnection) {
  const client = await connect(conn, await read(conn));
  try {
    const { tools } = await client.listTools();
    if (!tools.length) throw new Error("It connected, but offers nothing ModelCorp can use.");
    return tools.length;
  } finally {
    await client.close();
  }
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 20) || "app";

/** Tools from every connected service. One that is down is skipped and marked, so it can't break the chat. */
export async function mcpTools(conns: McpConnection[]) {
  const tools: ToolSet = {};
  const asks: string[] = [];
  const labels: Record<string, string> = {};
  const clients: Awaited<ReturnType<typeof connect>>[] = [];
  await Promise.all(
    conns.map(async (conn) => {
      try {
        const client = await connect(conn, await read(conn));
        clients.push(client);
        // Services label their own tools as read-only. We only believe the ones we list ourselves.
        const trusted = Boolean(listed(conn.url));
        for (const [name, t] of Object.entries(await client.tools()).slice(0, 60)) {
          const hints = (t.metadata as { annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean } } | undefined)?.annotations;
          const readOnly = hints?.readOnlyHint === true && hints.destructiveHint !== true;
          if (conn.permission === "read" && !readOnly) continue;
          // Part of the id, not a counter: an approval must never reach a different connection.
          const key = `${slug(conn.name)}_${conn.id.slice(0, 4)}_${name.replace(/[^\w-]/g, "_")}`.slice(0, 64);
          tools[key] = t;
          labels[key] = `${conn.name}: ${name.replace(/[_-]+/g, " ")}`;
          if (!readOnly || !trusted) asks.push(key);
        }
      } catch (e) {
        await logError(`connection ${conn.name}`, e, conn.account_id);
        await db().from("connections").update({ status: "error", last_error: "It stopped answering. Connect it again." }).eq("id", conn.id);
      }
    }),
  );
  const sorted = Object.fromEntries(Object.entries(tools).sort(([a], [b]) => (a < b ? -1 : 1)));
  return { tools: sorted, asks, labels, close: () => Promise.all(clients.map((c) => c.close().catch(() => {}))) };
}
