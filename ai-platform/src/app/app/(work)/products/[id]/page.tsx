import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Confirm } from "@/components/app/Forms";
import { ProductForm } from "@/components/app/ProductForm";
import { Top } from "@/components/app/Top";
import { cash } from "@/config/money";
import { earns, lasts, SPARE_DAYS, type Product } from "@/config/products";
import { removeRecord } from "@/lib/platform/business-actions";
import { today } from "@/lib/platform/clock";
import { db, must, requireAccount } from "@/lib/platform/db";
import { calendarDay } from "@/lib/platform/format";

export const metadata = { title: "Product" };

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { account } = await requireAccount();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const p = (await must(db().from("products").select("*").eq("account_id", account.id).eq("id", id).maybeSingle())) as Product | null;
  if (!p) notFound();
  const e = earns(p);
  const l = lasts(p, today(account));
  const percent = (n: number | null) => (n === null ? "Not known" : `${Math.round(n * 100)}%`);
  const ask = (t: string) => `/app?ask=${encodeURIComponent(t)}`;
  return (
    <div className="app-page">
      <h1>{p.name}</h1>
      <Top />
      <div className="btns">
        <Link href={ask(`Write an Amazon listing for my product "${p.name}": title, five bullet points, description and search terms. Ask me for any facts you need first.`)} className="btn btn-solid btn-sm">
          Write the listing
        </Link>
        <Link href={ask(`Look at the numbers for my product "${p.name}". Is it worth selling, and what would make it earn more?`)} className="btn btn-line btn-sm">
          Check the numbers
        </Link>
      </div>
      <dl className="stats">
        {[
          ["Left from one sale", e.profit === null ? "Not known" : cash(e.profit, account.currency)],
          ["Share of the price", percent(e.margin)],
          ["Return on stock", percent(e.back)],
        ].map(([t, v]) => (
          <div key={t}>
            <dt>{t}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {e.missing.length > 0 && <p className="empty">{e.profit === null ? "Not filled in yet" : "Not counted, because it's not filled in"}: {e.missing.join(", ")}.</p>}
      {l && (
        <p className={l.now ? "notice" : "empty"}>
          At the pace of the last 30 days, stock lasts until about {calendarDay(l.out_on)}.{" "}
          {l.order_by ? (l.now ? `Order about ${l.order!.toLocaleString("en-US")} now.` : `Order more by ${calendarDay(l.order_by)}. That leaves ${SPARE_DAYS} days to spare.`) : "Fill in how long an order takes to see when to reorder."}
        </p>
      )}
      {p.counted_on && <p className="empty">Stock and sales as of {calendarDay(p.counted_on)}.</p>}
      <h2>Details</h2>
      <ProductForm p={p} currency={account.currency} key={p.updated_at} />
      <div className="doc-foot">
        <Confirm action={removeRecord} fields={{ table: "products", id }} sure="Delete this product and its numbers?">
          Delete
        </Confirm>
      </div>
    </div>
  );
}
