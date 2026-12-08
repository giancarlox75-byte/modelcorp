import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { isFinanceRole } from "@/lib/finance/types";
import { PageHeader } from "@/components/app/ui";
import { REPORTS, loadReport, type ColType, type ReportKey } from "@/lib/reports";
import { usd } from "@/lib/proposals/types";

export const metadata = { title: "Reports" };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function cell(v: string | number | null, t: ColType) {
  if (v == null || v === "") return <span className="text-white/25">—</span>;
  if (t === "money") return usd(v as number);
  if (t === "pct") return `${((v as number) * 100).toFixed(1)}%`;
  if (t === "date") return new Date(String(v).slice(0, 10) + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  if (t === "days") return `${v} d`;
  if (t === "rating") return `${v} / 5`;
  return String(v);
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ r?: string; from?: string; to?: string }> }) {
  const sp = await searchParams;
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");
  if (!isFinanceRole(profile?.role)) redirect("/app");

  const key = (REPORTS.some((r) => r.key === sp.r) ? sp.r : "revenue_month") as ReportKey;
  const to = DATE.test(sp.to ?? "") ? sp.to! : new Date().toISOString().slice(0, 10);
  const from = DATE.test(sp.from ?? "") ? sp.from! : `${to.slice(0, 4)}-01-01`;
  const report = await loadReport(supabase, key, from, to);
  const qs = (k: string) => `/app/reports?r=${k}&from=${from}&to=${to}`;

  // Bar chart for the monthly revenue report: contracted vs cash received.
  const chart =
    key === "revenue_month" && report.rows.length > 0
      ? (() => {
          const max = Math.max(1, ...report.rows.flatMap((r) => [r[2] as number, r[3] as number]));
          const w = 100 / report.rows.length;
          return (
            <div className="mt-6 rounded-3xl border border-line p-5">
              <div className="flex items-center gap-4 text-[12px] text-white/50">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-white" /> Contracted revenue
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-white/35" /> Cash received
                </span>
              </div>
              <svg viewBox="0 0 100 42" preserveAspectRatio="none" className="mt-3 h-48 w-full" role="img" aria-label="Revenue by month">
                {report.rows.map((r, i) => {
                  const a = ((r[2] as number) / max) * 38;
                  const b = ((r[3] as number) / max) * 38;
                  const x = i * w;
                  return (
                    <g key={i}>
                      <rect x={x + w * 0.15} y={40 - a} width={w * 0.33} height={a} fill="white">
                        <title>{`${r[0]}: contracted ${usd(r[2] as number)}`}</title>
                      </rect>
                      <rect x={x + w * 0.52} y={40 - b} width={w * 0.33} height={b} fill="rgba(255,255,255,0.35)">
                        <title>{`${r[0]}: received ${usd(r[3] as number)}`}</title>
                      </rect>
                    </g>
                  );
                })}
                <line x1="0" x2="100" y1="40" y2="40" stroke="rgba(255,255,255,0.2)" strokeWidth="0.2" />
              </svg>
              <div className="mt-1 flex">
                {report.rows.map((r, i) => (
                  <span key={i} className="flex-1 truncate text-center font-mono text-[9.5px] text-white/35">
                    {String(r[0]).split(" ")[0]}
                  </span>
                ))}
              </div>
            </div>
          );
        })()
      : null;

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHeader eyebrow="Owner and admin" title="Reports" sub="Built live from projects, the ledger, tasks, invoices, leads and sign-offs. Export any report as CSV for your accountant or a spreadsheet." />

      <div className="mt-8 flex flex-wrap gap-1.5">
        {REPORTS.map((r) => (
          <Link key={r.key} href={qs(r.key)} className={`rounded-full px-3.5 py-1.5 text-[13px] ${r.key === key ? "bg-white text-black" : "border border-line-strong text-white/60 hover:text-white"}`}>
            {r.l}
          </Link>
        ))}
      </div>

      <form className="mt-5 flex flex-wrap items-end gap-3" action="/app/reports">
        <input type="hidden" name="r" value={key} />
        <label className="block">
          <span className="text-[12px] text-white/45">From</span>
          <input type="date" name="from" defaultValue={from} className="mt-1 block h-10 rounded-xl border border-line-strong bg-transparent px-3 text-[13.5px] [color-scheme:dark]" />
        </label>
        <label className="block">
          <span className="text-[12px] text-white/45">To</span>
          <input type="date" name="to" defaultValue={to} className="mt-1 block h-10 rounded-xl border border-line-strong bg-transparent px-3 text-[13.5px] [color-scheme:dark]" />
        </label>
        <button className="h-10 rounded-full border border-line-strong px-4 text-[13px] text-white/75 hover:text-white">Apply</button>
        <a href={`/app/reports/export?report=${key}&from=${from}&to=${to}`} className="h-10 rounded-full bg-white px-4 text-[13px] font-medium leading-10 text-black">
          Export CSV
        </a>
      </form>

      <h2 className="mt-8 text-[20px] font-medium">{report.title}</h2>
      <p className="mt-1 max-w-3xl text-[13.5px] text-white/50">{report.about}</p>
      {chart}

      <div className="mt-6 overflow-x-auto rounded-3xl border border-line">
        <table className="w-full min-w-[640px] text-[13.5px]">
          <thead>
            <tr className="border-b border-line bg-white/[0.02]">
              {report.columns.map((c, i) => (
                <th key={i} className={`px-4 py-3 font-mono text-[10.5px] font-normal uppercase tracking-[0.1em] text-white/45 ${c.t === "text" || c.t === "date" ? "text-left" : "text-right"}`}>
                  {c.l}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.rows.length === 0 && (
              <tr>
                <td colSpan={report.columns.length} className="px-4 py-10 text-center text-white/40">
                  No records in this range yet.
                </td>
              </tr>
            )}
            {report.rows.map((row, ri) => (
              <tr key={ri} className="border-b border-line last:border-b-0">
                {row.map((v, i) => (
                  <td key={i} className={`px-4 py-2.5 ${report.columns[i].t === "text" || report.columns[i].t === "date" ? "text-left" : "text-right tabular-nums"} ${i === 0 ? "text-white" : "text-white/70"}`}>
                    {cell(v, report.columns[i].t)}
                  </td>
                ))}
              </tr>
            ))}
            {report.total && (
              <tr className="border-t border-line-strong bg-white/[0.03] font-medium">
                {report.total.map((v, i) => (
                  <td key={i} className={`px-4 py-3 ${report.columns[i].t === "text" || report.columns[i].t === "date" ? "text-left" : "text-right tabular-nums"}`}>
                    {v == null ? "" : cell(v, report.columns[i].t)}
                  </td>
                ))}
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
