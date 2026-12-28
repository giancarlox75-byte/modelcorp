import Link from "next/link";
import { ContactForm } from "@/components/app/ContactForm";
import { stages, type Stage } from "@/config/money";
import { findContacts } from "@/lib/platform/business";
import { requireAccount } from "@/lib/platform/db";

export const metadata = { title: "Customers" };
const PAGE = 200;

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; stage?: string }> }) {
  const { account } = await requireAccount();
  const p = await searchParams;
  const q = String(p.q ?? "").slice(0, 100);
  const stage = p.stage && p.stage in stages ? (p.stage as Stage) : null;
  const list = await findContacts(account, q, stage, PAGE);
  return (
    <div className="app-page">
      <h1>Customers</h1>
      <p className="lead">Everyone you do business with, or want to. Inquiries from your live website land here by themselves.</p>
      <form className="inline search" role="search">
        <div className="field">
          <label htmlFor="q">Search</label>
          <input id="q" name="q" type="search" defaultValue={q} maxLength={100} />
        </div>
        <div className="field field-short">
          <label htmlFor="filter">Kind</label>
          <select id="filter" name="stage" defaultValue={stage ?? ""}>
            <option value="">Everyone</option>
            {Object.entries(stages).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <button className="btn btn-line btn-sm">Search</button>
      </form>
      {list.length ? (
        <ul className="list split-gap-sm">
          {list.map((c) => (
            <li key={c.id}>
              <Link href={`/app/customers/${c.id}`}>
                <b>{c.name}</b>
                <span>{[stages[c.stage], c.company, c.email || c.phone].filter(Boolean).join(", ")}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">{q || stage ? "Nobody matches." : "Nobody here yet. Add someone below, or attach a spreadsheet to a chat and ask ModelCorp to add everyone in it."}</p>
      )}
      {list.length === PAGE && <p className="empty">Showing the latest {PAGE}. Search to find others.</p>}
      <details className="custom">
        <summary>Add someone</summary>
        <ContactForm />
      </details>
    </div>
  );
}
