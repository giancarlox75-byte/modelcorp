import "server-only";
import { strFromU8, unzipSync } from "fflate";
import { getPlan } from "@/config/plans";
import { db, must, type Account } from "./db";

export type StoredFile = { id: string; name: string; type: string; size: number; made: boolean; created_at: string };
export const MAX_FILE = 10 * 1024 * 1024;
const MAX_IMAGE = 5 * 1024 * 1024;
const MAX_TEXT = 1_000_000;
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const isImage = (type: string) => /^image\/(png|jpeg|webp|gif)$/.test(type);

/** Something wrong with the file, in words for the customer. */
export class FileProblem extends Error {}

const starts = (b: Uint8Array, ...n: number[]) => n.every((x, i) => b[i] === x);
/** Goes by the file's own bytes. The name and the browser's claim could be anything. */
function kindOf(b: Uint8Array, name: string) {
  if (starts(b, 0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(b, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(b, 0x47, 0x49, 0x46, 0x38)) return "image/gif";
  if (starts(b, 0x52, 0x49, 0x46, 0x46) && strFromU8(b.slice(8, 12)) === "WEBP") return "image/webp";
  if (starts(b, 0x25, 0x50, 0x44, 0x46)) return "application/pdf";
  if (starts(b, 0x50, 0x4b, 3, 4)) return /\.docx$/i.test(name) ? DOCX : /\.xlsx$/i.test(name) ? XLSX : null;
  return b.subarray(0, 4000).includes(0) ? null : /\.csv$/i.test(name) ? "text/csv" : "text/plain";
}

const unescape = (s: string) => s.replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(Math.min(parseInt(n, x ? 16 : 10) || 32, 0x10ffff))).replace(/&(lt|gt|quot|apos|amp);/g, (_, n: string) => ({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" })[n]!);
function unzip(b: Uint8Array, want: RegExp) {
  let total = 0;
  return unzipSync(b, {
    filter: (f) => {
      if (!want.test(f.name)) return false;
      // A small file can unpack to gigabytes.
      if ((total += f.originalSize) > 30_000_000) throw new FileProblem("That file is too large to read once it's unpacked.");
      return true;
    },
  });
}

/*
 * Patterns below never cross a "<", and are bounded inside one, so a file made to be slow can't hang the server.
 */
function wordText(b: Uint8Array) {
  const x = unzip(b, /^word\/document\.xml$/)["word/document.xml"];
  if (!x) throw new FileProblem("That Word file couldn't be read.");
  return unescape(strFromU8(x).replace(/<w:tab\b[^<>]*>/g, "\t").replace(/<\/w:p>|<w:br\b[^<>]*>/g, "\n").replace(/<[^<>]+>/g, "")).trim();
}

const cell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
function sheetText(b: Uint8Array) {
  const z = unzip(b, /^xl\/(sharedStrings|styles|workbook)\.xml$|^xl\/worksheets\/[^/]+\.xml$/);
  const read = (n: string) => (z[n] ? strFromU8(z[n]) : "");
  const words = (x: string) => unescape([...x.matchAll(/<t\b[^<>]*>([^<]*)<\/t>/g)].map((m) => m[1]).join(""));
  const shared = read("xl/sharedStrings.xml").split("<si>").slice(1).map(words);
  // Dates are plain numbers with a date format, so the formats have to be read too.
  const styles = read("xl/styles.xml");
  const dates = new Set(["14", "15", "16", "17", "22", ...[...styles.matchAll(/<numFmt\b[^<>]{0,300}numFmtId="(\d+)"[^<>]{0,300}formatCode="([^"<]{0,300})"/g)].filter((m) => /[dy]/i.test(m[2].replace(/&quot;.*?&quot;|\[[^\]]*\]/g, ""))).map((m) => m[1])]);
  const formats = [...(styles.split("<cellXfs")[1]?.split("</cellXfs>")[0] ?? "").matchAll(/<xf\b[^<>]{0,300}numFmtId="(\d+)"/g)].map((m) => dates.has(m[1]));
  const names = [...read("xl/workbook.xml").matchAll(/<sheet\b[^<>]{0,300}\bname="([^"<]*)"/g)].map((m) => unescape(m[1]));
  const sheets = Object.keys(z).filter((n) => n.startsWith("xl/worksheets/")).sort((x, y) => x.localeCompare(y, "en", { numeric: true }));
  // One long text can be used by a million cells, so stop once there's more than we keep.
  let length = 0;
  return sheets
    .map((n, i) => {
      const rows = read(n).split(/<row\b/).slice(1).map((row) => {
        if (length > MAX_TEXT) return "";
        const out: string[] = [];
        for (const c of row.split(/<c\b/).slice(1)) {
          const head = c.slice(0, c.indexOf(">"));
          const col = /\br="([A-Z]{1,3})\d/.exec(head)?.[1];
          const at = col ? [...col].reduce((t, l) => t * 26 + l.charCodeAt(0) - 64, 0) - 1 : out.length;
          const v = /<v>([^<]*)<\/v>/.exec(c)?.[1] ?? "";
          const t = /\bt="(\w+)"/.exec(head)?.[1];
          const date = !t && v && formats[Number(/\bs="(\d+)"/.exec(head)?.[1])] && Number(v) > 0 && Number(v) < 2958466;
          if (at < 500 && length <= MAX_TEXT) out[at] = t === "s" ? (shared[Number(v)] ?? "") : t === "inlineStr" ? words(c) : date ? new Date(Math.round((Number(v) - 25569) * 864e5)).toISOString().replace(/T00:00:00\.000Z$/, "") : unescape(v);
          length += out[at]?.length ?? 0;
        }
        const line = Array.from(out, (s) => cell(s ?? "")).join(",");
        length += out.length + 1;
        return line;
      });
      return `Sheet: ${names[i] ?? i + 1}\n${rows.join("\n")}`;
    })
    .join("\n\n")
    .trim();
}

const bucket = () => db().storage.from("files");
const path = (account_id: string, id: string) => `${account_id}/${id}`;

export async function saveFile(account: Account, name: string, bytes: Uint8Array, made = false): Promise<StoredFile> {
  if (!bytes.length) throw new FileProblem("That file is empty.");
  if (bytes.length > MAX_FILE) throw new FileProblem("Files can be up to 10 MB.");
  const type = kindOf(bytes, name);
  if (!type) throw new FileProblem("ModelCorp reads PDFs, pictures, Word (.docx), Excel (.xlsx), CSV and text files.");
  if (isImage(type) && bytes.length > MAX_IMAGE) throw new FileProblem("Pictures can be up to 5 MB.");
  const used = Number(await must(db().rpc("stored_bytes", { account: account.id })));
  const limit = getPlan(account.plan)!.limits.storageMb;
  if (used + bytes.length > limit * 1024 * 1024) throw new FileProblem(`Your plan's ${limit >= 1000 ? `${limit / 1000} GB` : `${limit} MB`} of file space is full. Delete some files in Documents, or upgrade in Settings.`);
  let text: string | null = null;
  try {
    if (type === DOCX) text = wordText(bytes);
    else if (type === XLSX) text = sheetText(bytes);
    else if (type.startsWith("text/")) {
      const t = new TextDecoder("utf-8").decode(bytes);
      text = t.includes("\ufffd") ? new TextDecoder("windows-1252").decode(bytes) : t;
    }
  } catch (e) {
    throw e instanceof FileProblem ? e : new FileProblem("That file couldn't be read. It may be damaged or locked with a password.");
  }
  const id = crypto.randomUUID();
  const { error } = await bucket().upload(path(account.id, id), bytes, { contentType: type });
  if (error) throw new Error(error.message);
  // Postgres can't hold a zero character.
  const row = { id, account_id: account.id, name: name.replace(/[\x00-\x1f/\\]/g, " ").trim().slice(0, 160) || "File", type, size: bytes.length, text: text?.replace(/\0/g, "").slice(0, MAX_TEXT) ?? null, made };
  return (await must(db().from("files").insert(row).select("id, name, type, size, made, created_at").single())) as StoredFile;
}

export async function fileBytes(account_id: string, id: string) {
  const { data, error } = await bucket().download(path(account_id, id));
  if (error) throw new Error(error.message);
  return new Uint8Array(await data.arrayBuffer());
}

export async function deleteFile(account_id: string, id: string) {
  const gone = await must(db().from("files").delete().eq("account_id", account_id).eq("id", id).select("id"));
  if (gone.length) await bucket().remove([path(account_id, id)]);
}

/** Storage isn't tied to the database rows, so an account's files are removed by hand. */
export async function deleteAllFiles(account_id: string) {
  for (;;) {
    const { data, error } = await bucket().list(account_id, { limit: 500 });
    if (error) throw new Error(error.message);
    if (!data.length) return;
    const r = await bucket().remove(data.map((f) => path(account_id, f.name)));
    if (r.error) throw new Error(r.error.message);
  }
}

export const READ_AT_ONCE = 60_000;
export async function readFileText(account_id: string, id: string, from = 0) {
  const f = await must(db().from("files").select("name, type, text").eq("account_id", account_id).eq("id", id).maybeSingle());
  if (!f) return { error: "There's no file with that id." };
  if (f.text === null) return { error: "Only the words of text, Word and spreadsheet files can be read this way. Ask the customer to attach it to their message again." };
  const end = from + READ_AT_ONCE;
  return { name: f.name, text: f.text.slice(from, end), length: f.text.length, next: end < f.text.length ? end : null };
}

export const fileIdIn = (url: string) => /^\/api\/files\/([0-9a-f-]{36})$/.exec(url)?.[1];

/** What the AI gets for each attached file. Newest first, until there's too much to send. */
export async function filesForModel(account_id: string, ids: string[]) {
  const out = new Map<string, { type: "text"; text: string } | { type: "file"; mediaType: string; filename: string; url: string }>();
  if (!ids.length) return out;
  const rows = await must(db().from("files").select("id, name, type, size, text").eq("account_id", account_id).in("id", ids));
  let room = 20 * 1024 * 1024;
  for (const id of ids.toReversed()) {
    const f = rows.find((r) => r.id === id);
    if (!f || out.has(id)) continue;
    if (f.text !== null) {
      const more = f.text.length > READ_AT_ONCE ? `\n[Cut here. It has ${f.text.length} characters: read_file gives the rest.]` : "";
      out.set(id, { type: "text", text: `Attached file "${f.name}" (id ${id}):\n${f.text.slice(0, READ_AT_ONCE)}${more}` });
    } else if (f.size <= room) {
      room -= f.size;
      out.set(id, { type: "file", mediaType: f.type, filename: f.name, url: `data:${f.type};base64,${Buffer.from(await fileBytes(account_id, id)).toString("base64")}` });
    } else out.set(id, { type: "text", text: `[The file "${f.name}" was attached earlier and is no longer included. Ask for it again if you need it.]` });
  }
  return out;
}
