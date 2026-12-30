import Link from "next/link";
import { ProductForm } from "@/components/app/ProductForm";
import { cash } from "@/config/money";
import { earns, lasts, productStages, type Product } from "@/config/products";
import { today } from "@/lib/platform/clock";
import { requireAccount } from "@/lib/platform/db";
import { calendarDay } from "@/lib/platform/format";
import { products } from "@/lib/platform/products";

export const metadata = { title: "Products" };
const ask = (t: string) => `/app?ask=${encodeURIComponent(t)}`;

export default async function Products() {
  const { account } = await requireAccount();
  const list = await products(account);
  const now = today(account);
  const m = (c: number) => cash(c, account.currency);
  const selling = list.filter((p) => p.stage === "selling");
  const known = selling.filter((p) => p.sold_30 !== null && earns(p).profit !== null);
  const order = selling.filter((p) => lasts(p, now)?.now);
  const line = (p: Product) => {
    const e = earns(p);
    const l = lasts(p, now);
    return [e.profit === null ? "Profit not known yet" : `${m(e.profit)} a sale, ${Math.round(e.margin! * 100)}%`, p.stock !== null && `${p.stock.toLocaleString("en-US")} in stock`, l?.now ? "Order now" : l?.order_by && `Order by ${calendarDay(l.order_by)}`].filter(Boolean).join(", ");
  };
  return (
    <div className="app-page">
      <h1>Products</h1>
      <p className="lead">What you sell, what each sale really earns, and when to order more.</p>
      <div className="btns">
        <Link href={ask(list.length ? "Look at my products. Which should I order more of, change or stop selling, and why?" : "Help me start selling on Amazon with FBA. Ask me what you need to know, then make me a plan.")} className="btn btn-solid btn-sm">
          {list.length ? "Ask what to do next" : "Start selling on Amazon"}
        </Link>
        <Link href={ask("Help me find a product to sell on Amazon. Ask about my budget and interests first, then research ideas on the web and show me the numbers you could check and the ones you couldn't.")} className="btn btn-line btn-sm">
          Find a product
        </Link>
      </div>
      {selling.length > 0 && (
        <dl className="stats">
          {[
            ["Selling", String(selling.length)],
            ["Profit, last 30 days", known.length ? m(known.reduce((t, p) => t + earns(p).profit! * p.sold_30!, 0)) : "Not known"],
            ["To order now", String(order.length)],
          ].map(([l, v]) => (
            <div key={l}>
              <dt>{l}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {known.length < selling.length && <p className="empty">Profit counts the {known.length} of {selling.length} products with a price, cost, fees and sales filled in.</p>}
      {list.length ? (
        (["selling", "ordered", "idea", "stopped"] as const).map((s) => {
          const some = list.filter((p) => p.stage === s);
          return some.length ? (
            <section key={s}>
              <h2>{productStages[s]}</h2>
              <ul className="list">
                {some.map((p) => (
                  <li key={p.id}>
                    <Link href={`/app/products/${p.id}`}>
                      <b>{p.name}</b>
                      <span>{line(p)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null;
        })
      ) : (
        <p className="empty">Nothing here yet. Add a product below, or tell ModelCorp about it in a chat.</p>
      )}
      <h2>Bring in your numbers</h2>
      <p className="empty">Amazon Seller Central can&rsquo;t be connected yet. Download your inventory or fee report there, attach it to a chat, and ModelCorp updates your products from it.</p>
      <Link href={ask("Update my products from the Amazon report I'm attaching. Tell me what changed and what needs my attention.")} className="btn btn-line btn-sm">
        Update from a report
      </Link>
      <details className="custom">
        <summary>Add a product</summary>
        <ProductForm currency={account.currency} />
      </details>
    </div>
  );
}
