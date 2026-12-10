import { Logo } from "@/components/ui/Wordmark";
import { site } from "@/lib/site";
import { ITEM_KINDS, breakdown, endSentence, lines, paymentAmounts, sectionTotal, usd, type ProposalContent } from "@/lib/proposals/types";

export interface ProposalDocProps {
  title: string;
  revision: number;
  content: ProposalContent;
  project: { name: string; room?: string | null; address?: string | null };
  sentAt?: string | null;
  validUntil?: string | null;
  signed?: { name: string; at: string; signature?: string | null } | null;
  declinedAt?: string | null;
}

const date = (iso?: string | null) => (iso ? new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : null);

function List({ title, body }: { title: string; body: string }) {
  const items = lines(body);
  if (!items.length) return null;
  return (
    <section className="mt-10 break-inside-avoid">
      <h2 className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/50">{title}</h2>
      <ul className="mt-3 space-y-2 text-[14px] leading-relaxed text-black/80">
        {items.map((t, i) => (
          <li key={i} className="flex gap-3">
            <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-black/40" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The proposal as the customer reads, prints and signs it. Paper-style, black on white. */
export function ProposalDocument({ title, revision, content: c, project, sentAt, validUntil, signed, declinedAt }: ProposalDocProps) {
  const b = breakdown(c);
  const total = b.total;
  const k = c.contractor ?? null;
  const license = k?.license_number ? `License ${k.license_number}${k.license_state ? ` (${k.license_state})` : ""}` : null;
  const amounts = paymentAmounts(total, c.payments);
  return (
    <article className="proposal-doc mx-auto max-w-[860px] rounded-[18px] bg-white px-6 py-10 text-black shadow-[0_30px_80px_-30px_rgba(0,0,0,0.6)] sm:px-12 sm:py-14 print:max-w-none print:rounded-none print:px-0 print:py-0 print:shadow-none">
      <header className="flex flex-wrap items-start justify-between gap-6 border-b border-black/10 pb-8">
        <div>
          <Logo className="h-[46px] w-auto text-black" title={site.name} />
          <p className="mt-1 text-[12.5px] text-black/50">{site.tagline}</p>
        </div>
        {k ? (
          <div className="text-right text-[12.5px] leading-relaxed text-black/60">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-black/40">Contractor</p>
            <p className="text-[14px] font-medium text-black">{k.name}</p>
            {license && <p>{license}</p>}
            {k.address && <p>{k.address}</p>}
            {[k.phone, k.email].filter(Boolean).length > 0 && <p>{[k.phone, k.email].filter(Boolean).join(" · ")}</p>}
          </div>
        ) : (
          <div className="text-right text-[12.5px] leading-relaxed text-black/60">
            {site.legalName && <p>{site.legalName}</p>}
            {site.address && <p>{site.address}</p>}
            {site.phone && <p>{site.phone}</p>}
            {site.email && <p>{site.email}</p>}
          </div>
        )}
      </header>

      <div className="mt-10 flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/50">{k ? "Proposal and agreement" : "Proposal"} · revision {revision}</p>
          <h1 className="mt-3 text-[clamp(1.8rem,4vw,2.6rem)] font-semibold leading-[1.05] tracking-[-0.035em]">{title}</h1>
          <p className="mt-3 text-[14px] text-black/60">
            {project.name}
            {project.address ? ` · ${project.address}` : ""}
          </p>
          {k && (
            <p className="mt-1 text-[12.5px] text-black/50">
              Between you and {endSentence(k.name)} Designed and coordinated by {endSentence(site.name)}
            </p>
          )}
        </div>
        <div className="text-right">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/50">Total</p>
          <p className="mt-1 text-[34px] font-semibold tabular-nums tracking-[-0.04em]">{usd(total)}</p>
          <p className="text-[12px] text-black/50">
            {sentAt && <>Issued {date(sentAt)}</>}
            {validUntil && <> · valid until {date(validUntil)}</>}
          </p>
        </div>
      </div>

      {c.intro && <p className="mt-10 whitespace-pre-wrap text-[15px] leading-relaxed text-black/80">{c.intro}</p>}

      <section className="mt-10">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/50">Price</h2>
        <div className="mt-3 overflow-hidden rounded-xl border border-black/10">
          {c.sections.map((sec, si) => {
            const sub = sectionTotal(sec);
            const included = sec.items.filter((i) => !i.optional);
            const optional = sec.items.filter((i) => i.optional);
            return (
              <div key={si} className="break-inside-avoid border-b border-black/10 last:border-b-0">
                <div className="flex items-baseline justify-between gap-4 bg-black/[0.03] px-4 py-3">
                  <p className="text-[14px] font-medium">
                    {sec.title}
                    {sec.taxable && (c.tax_pct ?? 0) > 0 && <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.1em] text-black/40">taxable</span>}
                  </p>
                  <p className="text-[14px] font-medium tabular-nums">{usd(sub)}</p>
                </div>
                <ul>
                  {included.map((it, ii) => (
                    <li key={ii} className="flex items-baseline justify-between gap-4 px-4 py-2.5 text-[13.5px]">
                      <span className="min-w-0 text-black/75">
                        {it.label}
                        {(it.kind || (it.qty != null && it.unit_cents != null)) && (
                          <span className="ml-2 text-[11.5px] text-black/40">
                            {[it.kind && ITEM_KINDS[it.kind], it.qty != null && it.unit_cents != null && (c.show_line_prices ? `${it.qty} × ${usd(it.unit_cents)}` : `qty ${it.qty}`)].filter(Boolean).join(" · ")}
                          </span>
                        )}
                        {it.note && <span className="mt-0.5 block text-[12px] text-black/45">{it.note}</span>}
                      </span>
                      {c.show_line_prices && <span className="shrink-0 tabular-nums text-black/60">{usd(it.amount_cents)}</span>}
                    </li>
                  ))}
                </ul>
                {optional.length > 0 && (
                  <div className="border-t border-dashed border-black/15 px-4 py-2.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-black/45">Optional upgrades · not included in the total</p>
                    <ul className="mt-1">
                      {optional.map((it, ii) => (
                        <li key={ii} className="flex items-baseline justify-between gap-4 py-1.5 text-[13px]">
                          <span className="min-w-0 text-black/65">
                            {it.label}
                            {it.note && <span className="mt-0.5 block text-[12px] text-black/45">{it.note}</span>}
                          </span>
                          {it.amount_cents > 0 && <span className="shrink-0 tabular-nums text-black/50">+{usd(it.amount_cents)}</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
          {(b.discount > 0 || b.tax > 0) && (
            <div className="space-y-1.5 border-t border-black/10 px-4 py-3 text-[13.5px]">
              <p className="flex justify-between gap-4 text-black/70">
                <span>Subtotal</span>
                <span className="tabular-nums">{usd(b.subtotal)}</span>
              </p>
              {b.discount > 0 && (
                <p className="flex justify-between gap-4 text-black/70">
                  <span>{c.discount_label || "Discount"}</span>
                  <span className="tabular-nums">−{usd(b.discount)}</span>
                </p>
              )}
              {b.tax > 0 && (
                <p className="flex justify-between gap-4 text-black/70">
                  <span>
                    Sales tax {b.rate}% on {usd(b.taxable)} taxable
                  </span>
                  <span className="tabular-nums">{usd(b.tax)}</span>
                </p>
              )}
            </div>
          )}
          <div className="flex items-baseline justify-between gap-4 bg-black px-4 py-4 text-white">
            <p className="text-[14px] font-medium">Total</p>
            <p className="text-[18px] font-semibold tabular-nums">{usd(total)}</p>
          </div>
        </div>
        {b.optional > 0 && (
          <p className="mt-2 text-[12px] text-black/50">Optional upgrades ({usd(b.optional)} if all were added) are not included. To add one, ask us for a revised proposal.</p>
        )}
      </section>

      <List title="Scope of work" body={c.scope} />
      <List title="Not included" body={c.exclusions} />
      <List title="Assumptions" body={c.assumptions} />

      {c.payments.length > 0 && (
        <section className="mt-10 break-inside-avoid">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/50">Payment schedule{k ? ` · payable to ${k.name}` : ""}</h2>
          <table className="mt-3 w-full text-[13.5px]">
            <tbody>
              {c.payments.map((m, i) => (
                <tr key={i} className="border-b border-black/10 last:border-b-0">
                  <td className="py-2.5 pr-4 text-black/75">{m.label}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums text-black/50">{m.pct}%</td>
                  <td className="py-2.5 text-right tabular-nums">{usd(amounts[i])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {c.performed_by && (
        <section className="mt-10 break-inside-avoid">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/50">Who does the work</h2>
          <p className="mt-3 whitespace-pre-wrap text-[14px] leading-relaxed text-black/80">{c.performed_by}</p>
          {k?.insurance_carrier && <p className="mt-2 text-[12.5px] text-black/55">Liability insurance: {k.insurance_carrier}</p>}
        </section>
      )}

      <List title="Terms" body={c.terms} />

      {!k && site.licenseLine && <p className="mt-10 text-[12px] text-black/50">{site.licenseLine}</p>}

      {signed && (
        <section className="mt-12 break-inside-avoid rounded-xl border border-black/15 p-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/50">Signed</p>
          {signed.signature?.startsWith("M") && (
            <svg viewBox="0 0 600 160" className="mt-3 h-20 w-full max-w-[420px]" aria-label={`Signature of ${signed.name}`}>
              <path d={signed.signature} fill="none" stroke="black" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
          <p className="mt-2 text-[14px]">
            {signed.name} · {new Date(signed.at).toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" })}
          </p>
        </section>
      )}
      {declinedAt && <p className="mt-12 rounded-xl border border-black/15 p-5 text-[14px] text-black/70">Declined on {date(declinedAt)}.</p>}
    </article>
  );
}
