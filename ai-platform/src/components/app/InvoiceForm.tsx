"use client";

import { useState } from "react";
import { cash, toCents, totals } from "@/config/money";
import type { Contact, Invoice } from "@/lib/platform/business";
import { saveInvoiceForm } from "@/lib/platform/business-actions";
import { Form, Submit } from "./Forms";

type Line = { key: number; description: string; quantity: string; price: string };
const num = (s: string) => Number(s.replace(/,/g, "")) || 0;

export function InvoiceForm({ i, kind, currency, people, contactId }: { i?: Invoice; kind: "quote" | "invoice"; currency: string; people: Pick<Contact, "id" | "name" | "company" | "email" | "address">[]; contactId?: string }) {
  const start = people.find((p) => p.id === (i?.contact_id ?? contactId));
  const [who, setWho] = useState({ id: start?.id ?? "", name: i?.customer_name ?? (start ? start.company || start.name : ""), email: i?.customer_email ?? start?.email ?? "", address: i?.customer_address ?? start?.address ?? "" });
  const [lines, setLines] = useState<Line[]>(i ? i.items.map((x, key) => ({ key, description: x.description, quantity: String(x.quantity), price: (x.unit_cents / 100).toFixed(2) })) : [{ key: 0, description: "", quantity: "1", price: "" }]);
  const [tax, setTax] = useState(i ? String(Number(i.tax_percent)) : "");
  const t = totals(lines.map((l) => ({ description: "", quantity: num(l.quantity), unit_cents: toCents(num(l.price)) })), num(tax));
  const set = (key: number, c: Partial<Line>) => setLines(lines.map((l) => (l.key === key ? { ...l, ...c } : l)));
  return (
    <Form action={saveInvoiceForm} className="stack invoice-form">
      <input type="hidden" name="kind" value={kind} />
      {i && <input type="hidden" name="id" value={i.id} />}
      <input type="hidden" name="items" value={JSON.stringify(lines.filter((l) => l.description || l.price).map((l) => ({ description: l.description, quantity: num(l.quantity), unit_price: num(l.price) })))} />
      {people.length > 0 && (
        <div className="field">
          <label htmlFor="customer_id">Customer</label>
          <select
            id="customer_id"
            name="customer_id"
            value={who.id}
            onChange={(e) => {
              const p = people.find((x) => x.id === e.target.value);
              setWho(p ? { id: p.id, name: p.company || p.name, email: p.email, address: p.address } : { ...who, id: "" });
            }}
          >
            <option value="">Someone not on your list</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.company && `, ${p.company}`}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="pair">
        <div className="field">
          <label htmlFor="customer_name">Name on the {kind}</label>
          <input id="customer_name" name="customer_name" required maxLength={160} value={who.name} onChange={(e) => setWho({ ...who, name: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="customer_email">Email</label>
          <input id="customer_email" name="customer_email" type="email" maxLength={254} value={who.email} onChange={(e) => setWho({ ...who, email: e.target.value })} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="customer_address">Address</label>
        <textarea id="customer_address" name="customer_address" rows={2} maxLength={400} value={who.address} onChange={(e) => setWho({ ...who, address: e.target.value })} />
      </div>
      <fieldset className="lines">
        <legend>What it&rsquo;s for</legend>
        {lines.map((l, n) => (
          <div key={l.key} className="line">
            <div className="field">
              <label htmlFor={`d${l.key}`}>Description</label>
              <input id={`d${l.key}`} maxLength={400} value={l.description} onChange={(e) => set(l.key, { description: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor={`q${l.key}`}>Quantity</label>
              <input id={`q${l.key}`} inputMode="decimal" value={l.quantity} onChange={(e) => set(l.key, { quantity: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor={`p${l.key}`}>Price each</label>
              <input id={`p${l.key}`} inputMode="decimal" value={l.price} onChange={(e) => set(l.key, { price: e.target.value })} />
            </div>
            <button type="button" className="textbtn" disabled={lines.length === 1} aria-label={`Remove line ${n + 1}`} onClick={() => setLines(lines.filter((x) => x.key !== l.key))}>
              Remove
            </button>
          </div>
        ))}
        <button type="button" className="textbtn" onClick={() => setLines([...lines, { key: Math.max(...lines.map((l) => l.key)) + 1, description: "", quantity: "1", price: "" }])}>
          Add a line
        </button>
      </fieldset>
      <div className="pair">
        <div className="field">
          <label htmlFor="tax_percent">Tax, %</label>
          <input id="tax_percent" name="tax_percent" inputMode="decimal" value={tax} onChange={(e) => setTax(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="due_on">{kind === "quote" ? "Holds until" : "Pay by"}</label>
          <input id="due_on" name="due_on" type="date" defaultValue={i?.due_on ?? ""} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="note">Note at the bottom</label>
        <textarea id="note" name="note" rows={2} maxLength={2000} defaultValue={i?.note} />
      </div>
      <p className="form-total" role="status">
        Total: <b>{cash(t.total, i?.currency ?? currency)}</b>
      </p>
      <Submit kind="solid">Save draft</Submit>
    </Form>
  );
}
