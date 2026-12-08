import { LEDGER_KIND, longDate, type CustomerPayments } from "@/lib/portal/types";
import { money } from "@/lib/jobsite/types";
import { Pill } from "@/components/app/ui";

/** The homeowner's payment view. No card data is ever entered or stored here. */
export function Payments({ data, staff }: { data: CustomerPayments | null; staff: boolean }) {
  if (!data) return <p className="text-[14px] text-white/50">Payment information isn&apos;t available.</p>;
  const total = data.contract_cents == null ? null : data.contract_cents;
  const paid = data.payments.filter((p) => p.status === "completed").reduce((a, p) => a + p.amount_cents, 0);
  const scheduled = data.payments.filter((p) => p.status !== "completed").reduce((a, p) => a + p.amount_cents, 0);
  const today = new Date().toISOString().slice(0, 10);
  const next = data.payments.find((p) => p.status !== "completed");

  const tiles: [string, string][] = data.partner
    ? [
        ["Contract total", money(total)],
        ["Approved change orders", money(data.changes_cents)],
      ]
    : [
        ["Contract total", money(total)],
        ["Approved change orders", money(data.changes_cents)],
        ["Paid", money(paid)],
        ["Remaining", total == null ? "—" : money(Math.max(0, total - paid))],
      ];

  return (
    <div>
      {staff && <p className="mb-4 text-[12.5px] text-white/45">This is exactly what the homeowner sees. Costs, margins and fees are never shown here.</p>}
      <div className={`grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 ${data.partner ? "" : "sm:grid-cols-4"}`}>
        {tiles.map(([l, v]) => (
          <div key={l} className="bg-ink p-4">
            <p className="text-[11.5px] uppercase tracking-[0.08em] text-white/40">{l}</p>
            <p className="mt-1 text-[20px] tabular-nums tracking-[-0.02em]">{v}</p>
          </div>
        ))}
      </div>
      {total != null && data.changes_cents > 0 && <p className="mt-2 text-[12.5px] text-white/40">The contract total includes approved change orders.</p>}

      {data.partner ? (
        <p className="mt-6 max-w-2xl text-[14px] leading-relaxed text-white/60">
          Your contract is with {data.contractor ?? "your licensed contractor"}, and you pay them directly on the schedule in your signed contract. Model Corp. manages the design and the project; payments for the work don&apos;t go through this site.
        </p>
      ) : data.payments.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-white/15 p-8 text-center text-[14px] text-white/45">The payment schedule appears here once your contract is signed.</p>
      ) : (
        <>
          {next && (
            <p className="mt-6 text-[14px] text-white/70">
              Next payment: <span className="font-medium text-white">{money(next.amount_cents)}</span> {next.label ? `· ${next.label}` : `· ${LEDGER_KIND[next.kind] ?? next.kind}`}
              {next.due_on ? ` · due ${longDate(next.due_on)}` : ""}. {scheduled > 0 && `${money(scheduled)} scheduled in total.`}
            </p>
          )}
          <ul className="mt-4 divide-y divide-white/10 rounded-2xl border border-white/10">
            {data.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="text-[14.5px]">{p.label || LEDGER_KIND[p.kind] || p.kind}</p>
                  <p className="text-[12px] text-white/40">
                    {p.status === "completed" ? `Received ${longDate(p.completed_on)}${p.method ? ` · ${p.method.toUpperCase() === "ACH" ? "ACH" : p.method}` : ""}` : p.due_on ? `Due ${longDate(p.due_on)}` : "Due at the milestone in your contract"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[15px] tabular-nums">{money(p.amount_cents)}</span>
                  <Pill tone={p.status === "completed" ? "ok" : p.due_on && p.due_on < today ? "warn" : "default"}>{p.status === "completed" ? "Paid" : p.due_on && p.due_on < today ? "Past due" : "Scheduled"}</Pill>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[12.5px] text-white/40">Pay by check or bank transfer as described in your contract. Your project manager records each payment here when it arrives. We never ask for card numbers on this site.</p>
        </>
      )}
    </div>
  );
}
