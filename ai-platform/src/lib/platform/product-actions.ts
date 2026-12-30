"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Result } from "./actions";
import { lockedOut, requireAccount } from "./db";
import { productInput, saveProducts } from "./products";

export async function saveProduct(_: Result, f: FormData): Promise<Result> {
  const s = await requireAccount();
  if (lockedOut(s)) redirect("/app");
  const text = (k: string) => String(f.get(k) ?? "").trim();
  // An empty box means "not known", so it can't be read as zero.
  const number = (k: string) => (text(k) ? Number(text(k).replace(/[$,\s]/g, "")) : null);
  const d = productInput.safeParse({
    ...Object.fromEntries(["name", "sku", "asin", "channel", "stage", "notes"].map((k) => [k, text(k)])),
    ...Object.fromEntries(["price", "cost", "shipping", "fees", "ads", "stock", "inbound", "sold_30_days", "lead_days"].map((k) => [k, number(k)])),
  });
  if (!d.success) {
    const at = d.error.issues[0]?.path[0];
    return { error: at === "asin" ? "An Amazon code (ASIN) has 10 letters and numbers." : at === "name" ? "Give the product a name." : "Check the numbers: prices like 24.99, and whole numbers for stock and days." };
  }
  const id = z.uuid().safeParse(f.get("id")).data;
  let saved;
  try {
    ({ saved } = await saveProducts(s.account, [{ ...d.data, id }]));
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/app", "layout");
  if (!id) redirect(`/app/products/${saved[0].id}`);
  return { ok: "Saved." };
}
