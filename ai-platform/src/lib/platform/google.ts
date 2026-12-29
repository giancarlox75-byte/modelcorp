import "server-only";
import { tool, type ToolSet } from "ai";
import { z } from "zod";
import { db } from "./db";
import { siteUrl } from "./env";
import { open, seal } from "./secrets";

const endpoint = {
  auth: process.env.GOOGLE_AUTH_URL || "https://accounts.google.com/o/oauth2/v2/auth",
  token: process.env.GOOGLE_TOKEN_URL || "https://oauth2.googleapis.com/token",
  api: process.env.GOOGLE_API_URL || "https://www.googleapis.com",
};
const read = ["https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/calendar.readonly"];
const write = ["https://www.googleapis.com/auth/gmail.compose", "https://www.googleapis.com/auth/calendar.events"];

export type GoogleSecret = { refresh_token: string };
type Conn = { id: string; permission: string; secret: string };

const redirectUri = () => `${siteUrl()}/app/connections/callback`;

export function googleAuthUrl(state: string, challenge: string, permission: string) {
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: (permission === "read" ? read : [...read, ...write]).join(" "),
    access_type: "offline",
    prompt: "consent",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  return `${endpoint.auth}?${q}`;
}

async function token(body: Record<string, string>) {
  const res = await fetch(endpoint.token, {
    method: "POST",
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, ...body }),
  });
  if (!res.ok) throw new Error("Google refused the sign-in. Connect it again.");
  return (await res.json()) as { access_token: string; refresh_token?: string; scope?: string };
}

export async function googleExchange(code: string, verifier: string, permission: string): Promise<GoogleSecret> {
  const t = await token({ grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: redirectUri() });
  const granted = (t.scope ?? "").split(" ");
  if (!t.refresh_token || (permission === "read" ? read : [...read, ...write]).some((s) => !granted.includes(s))) throw new Error("Google didn't grant everything needed. Connect again and leave every box ticked.");
  return { refresh_token: t.refresh_token };
}

const b64url = (s: string) => Buffer.from(s, "utf8").toString("base64url");
/** Header values can't contain line breaks: that would let text add its own headers. */
const header = (s: string) => {
  const clean = s.replace(/[\r\n]+/g, " ").trim();
  return /^[\x20-\x7e]*$/.test(clean) ? clean : `=?UTF-8?B?${Buffer.from(clean, "utf8").toString("base64")}?=`;
};
const mime = (m: { to: string; subject: string; body: string }) =>
  b64url([`To: ${m.to.replace(/[\r\n]+/g, " ")}`, `Subject: ${header(m.subject)}`, "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", Buffer.from(m.body, "utf8").toString("base64")].join("\r\n"));

type Part = { mimeType?: string; body?: { data?: string }; parts?: Part[]; headers?: { name: string; value: string }[] };
/** The words of an HTML email. Anyone can send one, so it does a fixed amount of work per character. */
const words = (html: string) =>
  html
    .split(/<(?=(?:style|script)\b)/i)
    .map((s, i) => (i ? s.slice(s.search(/<\/(?:style|script)/i) >>> 0) : s))
    .join("")
    .replace(/<[^<>]*>/g, " ")
    .replace(/\s+/g, " ");
function plain(p: Part | undefined): string {
  if (!p) return "";
  if (p.mimeType === "text/plain" && p.body?.data) return Buffer.from(p.body.data, "base64url").toString("utf8");
  const inner = (p.parts ?? []).map(plain).find(Boolean);
  if (inner) return inner;
  if (p.mimeType === "text/html" && p.body?.data) return words(Buffer.from(p.body.data, "base64url").toString("utf8"));
  return "";
}

const email = z.object({ to: z.email().describe("One email address"), subject: z.string().max(300), body: z.string().max(20_000).describe("Plain text") });

/** Tools for a connected Google account. `asks` lists the ones that wait for approval. */
export function googleTools(conn: Conn): { tools: ToolSet; asks: string[] } {
  let access: Promise<string> | undefined;
  const get = () =>
    (access ??= (async () => {
      const { refresh_token } = await open<GoogleSecret>(conn.secret, conn.id);
      try {
        return (await token({ grant_type: "refresh_token", refresh_token })).access_token;
      } catch (e) {
        await db().from("connections").update({ status: "error", last_error: "Google sign-in expired. Connect it again." }).eq("id", conn.id);
        throw e;
      }
    })());
  const call = async <T,>(path: string, body?: unknown): Promise<T> => {
    const res = await fetch(endpoint.api + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${await get()}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`Google answered with an error (${res.status}).`);
    return (await res.json()) as T;
  };
  type Msg = { id: string; threadId: string; snippet?: string; payload?: Part };
  const head = (m: Msg) => Object.fromEntries((m.payload?.headers ?? []).filter((h) => /^(from|to|subject|date)$/i.test(h.name)).map((h) => [h.name.toLowerCase(), h.value]));
  const gmail = "/gmail/v1/users/me";

  const tools: ToolSet = {
    gmail_search: tool({
      description: "Search the customer's Gmail. Uses Gmail search syntax, such as 'from:ana newer_than:30d'. Returns up to 15 messages with a short preview.",
      inputSchema: z.object({ query: z.string().max(300) }),
      execute: async ({ query }) => {
        const list = await call<{ messages?: { id: string }[] }>(`${gmail}/messages?maxResults=15&q=${encodeURIComponent(query)}`);
        return Promise.all((list.messages ?? []).map(async ({ id }) => {
          const m = await call<Msg>(`${gmail}/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date`);
          return { id: m.id, ...head(m), preview: m.snippet };
        }));
      },
    }),
    gmail_read: tool({
      description: "Read one Gmail message in full.",
      inputSchema: z.object({ id: z.string().regex(/^[\w-]+$/) }),
      execute: async ({ id }) => {
        const m = await call<Msg>(`${gmail}/messages/${id}?format=full`);
        return { ...head(m), body: plain(m.payload).slice(0, 20_000) };
      },
    }),
    calendar_list: tool({
      description: "List events in the customer's main Google Calendar between two times.",
      inputSchema: z.object({ from: z.iso.datetime({ offset: true }), to: z.iso.datetime({ offset: true }) }),
      execute: async ({ from, to }) => {
        type Ev = { id: string; summary?: string; start?: unknown; end?: unknown; location?: string; attendees?: { email: string }[] };
        const r = await call<{ items?: Ev[] }>(`/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=50&timeMin=${encodeURIComponent(from)}&timeMax=${encodeURIComponent(to)}`);
        return (r.items ?? []).map((e) => ({ id: e.id, title: e.summary, start: e.start, end: e.end, location: e.location, attendees: e.attendees?.map((a) => a.email) }));
      },
    }),
  };
  if (conn.permission === "read") return { tools, asks: [] };
  Object.assign(tools, {
    gmail_draft: tool({
      description: "Save a draft in the customer's Gmail. Nothing is sent.",
      inputSchema: email,
      execute: async (m) => ({ saved: true, draft: (await call<{ id: string }>(`${gmail}/drafts`, { message: { raw: mime(m) } })).id }),
    }),
    gmail_send: tool({
      description: "Send an email from the customer's Gmail. The customer sees it first and must approve.",
      inputSchema: email,
      execute: async (m) => ({ sent: true, id: (await call<{ id: string }>(`${gmail}/messages/send`, { raw: mime(m) })).id }),
    }),
    calendar_add: tool({
      description: "Add an event to the customer's main Google Calendar. Guests get an invitation. The customer must approve.",
      inputSchema: z.object({ title: z.string().max(200), start: z.iso.datetime({ offset: true }), end: z.iso.datetime({ offset: true }), details: z.string().max(4000).optional(), guests: z.array(z.email()).max(20).optional() }),
      execute: async (e) => {
        const r = await call<{ id: string }>("/calendar/v3/calendars/primary/events?sendUpdates=all", { summary: e.title, description: e.details, start: { dateTime: e.start }, end: { dateTime: e.end }, attendees: e.guests?.map((email) => ({ email })) });
        return { added: true, id: r.id };
      },
    }),
  });
  return { tools, asks: ["gmail_draft", "gmail_send", "calendar_add"] };
}

export async function sealGoogle(id: string, s: GoogleSecret) {
  return seal(s, id);
}
