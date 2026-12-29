import "server-only";

/** AES-GCM with a key from ENCRYPTION_KEY (32 random bytes in base64, or any random text of 32 characters or more). The context ties a value to its row. */
const key = async () => {
  const text = (process.env.ENCRYPTION_KEY ?? "").trim();
  let raw: Uint8Array<ArrayBuffer> = new Uint8Array(Buffer.from(text, "base64"));
  if (raw.length !== 32) {
    if (text.length < 32) throw new Error("ENCRYPTION_KEY must be at least 32 characters");
    raw = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  }
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
};
const aad = (context: string) => new TextEncoder().encode(context);

export async function seal(value: unknown, context: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad(context) }, await key(), new TextEncoder().encode(JSON.stringify(value)));
  return `v1.${Buffer.from(iv).toString("base64")}.${Buffer.from(data).toString("base64")}`;
}

export async function open<T>(sealed: string, context: string): Promise<T> {
  const [, iv, data] = sealed.split(".");
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: Buffer.from(iv, "base64"), additionalData: aad(context) }, await key(), Buffer.from(data, "base64"));
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}
