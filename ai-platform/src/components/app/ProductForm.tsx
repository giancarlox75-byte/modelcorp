import { channels, productStages, type Product } from "@/config/products";
import { saveProduct } from "@/lib/platform/product-actions";
import { Form, Submit } from "./Forms";

export function ProductForm({ p, currency }: { p?: Product; currency: string }) {
  const money = (c: number | null | undefined) => (typeof c === "number" ? (c / 100).toFixed(2) : "");
  const field = (name: string, label: string, value: string | number | null | undefined, kind: "decimal" | "numeric") => (
    <div className="field" key={name}>
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} inputMode={kind} maxLength={12} defaultValue={value ?? ""} />
    </div>
  );
  return (
    <Form action={saveProduct} className="stack">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="field">
        <label htmlFor="name">Product</label>
        <input id="name" name="name" required maxLength={200} defaultValue={p?.name} />
      </div>
      <div className="pair">
        <div className="field">
          <label htmlFor="channel">Sold on</label>
          <select id="channel" name="channel" defaultValue={p?.channel ?? "fba"}>
            {Object.entries(channels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="stage">Where it stands</label>
          <select id="stage" name="stage" defaultValue={p?.stage ?? "idea"}>
            {Object.entries(productStages).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="sku">Your code (SKU)</label>
          <input id="sku" name="sku" maxLength={60} defaultValue={p?.sku} />
        </div>
        <div className="field">
          <label htmlFor="asin">Amazon code (ASIN)</label>
          <input id="asin" name="asin" maxLength={10} defaultValue={p?.asin} />
        </div>
      </div>
      <fieldset className="hours">
        <legend>For one item, in {currency}. Leave empty what you don&rsquo;t know yet.</legend>
        <div className="pair">
          {field("price", "Selling price", money(p?.price_cents), "decimal")}
          {field("cost", "Product cost", money(p?.cost_cents), "decimal")}
          {field("shipping", "Shipping to the warehouse", money(p?.ship_cents), "decimal")}
          {field("fees", "Amazon or other fees", money(p?.fees_cents), "decimal")}
          {field("ads", "Ads per sale", money(p?.ads_cents), "decimal")}
        </div>
      </fieldset>
      <fieldset className="hours">
        <legend>Stock</legend>
        <div className="pair">
          {field("stock", "Ready to sell", p?.stock, "numeric")}
          {field("inbound", "On the way", p?.inbound, "numeric")}
          {field("sold_30_days", "Sold in the last 30 days", p?.sold_30, "numeric")}
          {field("lead_days", "Days from order to on sale", p?.lead_days, "numeric")}
        </div>
      </fieldset>
      <div className="field">
        <label htmlFor="notes">Notes</label>
        <textarea id="notes" name="notes" rows={3} maxLength={4000} defaultValue={p?.notes} />
      </div>
      <Submit kind="solid">Save</Submit>
    </Form>
  );
}
