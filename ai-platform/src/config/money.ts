/** Currencies with two decimals, so every amount can be kept in cents. */
export const currencies = ["USD", "EUR", "GBP", "CAD", "AUD", "NZD", "CHF", "MXN", "BRL", "INR", "ZAR", "SEK", "NOK", "DKK", "PLN", "SGD", "AED"];

export const cash = (cents: number, currency: string) => (cents / 100).toLocaleString("en-US", { style: "currency", currency });
export const toCents = (amount: number) => Math.round((amount + Number.EPSILON) * 100);

export type Item = { description: string; quantity: number; unit_cents: number };
export const lineCents = (i: Item) => Math.round(i.quantity * i.unit_cents);
export function totals(items: Item[], taxPercent: number) {
  const subtotal = items.reduce((t, i) => t + lineCents(i), 0);
  const tax = Math.round((subtotal * taxPercent) / 100);
  return { subtotal, tax, total: subtotal + tax };
}

export const invoiceName = (i: { kind: string; number: number }) => `${i.kind === "quote" ? "Quote" : "Invoice"} ${String(i.number).padStart(4, "0")}`;
export const stages = { lead: "Lead", customer: "Customer", past: "Past customer", other: "Other" } as const;
export type Stage = keyof typeof stages;
