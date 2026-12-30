import { CheckupTabs } from "@/components/app/CheckupTabs";
import Link from "next/link";
import { Submit } from "@/components/app/Forms";
import { ASSESSMENT, bases, importances, metrics, noticed, WEEKLY } from "@/config/checkup";
import { cash } from "@/config/money";
import { noticedProducts } from "@/config/products";
import { closeFinding, workOnFinding } from "@/lib/platform/business-actions";
import { findings, numbers, type Finding } from "@/lib/platform/checkup";
import { local, today } from "@/lib/platform/clock";
import { requireAccount } from "@/lib/platform/db";
import { products } from "@/lib/platform/products";
import { calendarDay } from "@/lib/platform/format";

export const metadata = { title: "Check-up" };

const ask = (text: string) => `/app?ask=${encodeURIComponent(text)}`;

export default async function Checkup() {
  const { account } = await requireAccount();
  const [now, all, stock] = await Promise.all([numbers(account), findings(account), products(account)]);
  const seen = [...noticedProducts(stock, today(account), (c) => cash(c, account.currency)), ...noticed(now, account.currency)];
  const open = all.filter((f) => f.status !== "done");
  const measured = all.filter((f) => f.result || (f.metric && f.baseline !== null && f.status !== "open"));
  const day = (f: Finding) => calendarDay(local(Date.parse(f.created_at), account.timezone).day);
  const show = (f: Finding, n: number) => (metrics[f.metric!].money ? cash(n, account.currency) : n.toLocaleString("en-US"));
  const moved = (f: Finding) => {
    const change = (now[f.metric!] - f.baseline!) * (metrics[f.metric!].better === "up" ? 1 : -1);
    return change > 0 ? "Better" : change < 0 ? "Worse" : "No change";
  };
  return (
    <div className="app-page">
      <h1>Check-up</h1>
      <p className="lead">What needs attention in your business, what to do about it, and whether it helped.</p>
      <CheckupTabs />
      <Link href={ask(all.length ? WEEKLY : ASSESSMENT)} className="btn btn-solid btn-sm">
        {all.length ? "Check every week" : "Get my business assessment"}
      </Link>
      {all.length > 0 && (
        <Link href={ask(ASSESSMENT)} className="textlink checkup-again">
          Check again now
        </Link>
      )}

      <h2>Noticed in your records</h2>
      {seen.length ? (
        <ul className="findings">
          {seen.map((f) => (
            <li key={f.title}>
              <h3>{f.title}</h3>
              <p>{f.evidence} {f.matters}</p>
              <div className="finding-do">
                <Link href={ask(f.request)} className="btn btn-line btn-sm">
                  {f.action}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Nothing stands out. This only looks at the customers, tasks, products, quotes, invoices and money you keep here.</p>
      )}

      <h2>Found by ModelCorp</h2>
      {open.length ? (
        <ul className="findings">
          {open.map((f) => (
            <li key={f.id}>
              <span className="finding-tags">
                {importances[f.importance]}
                {f.status === "working" && ", under way"}
              </span>
              <h3>{f.title}</h3>
              <p>{f.happened}</p>
              <dl>
                <dt>Evidence</dt>
                <dd>{f.evidence}</dd>
                {f.source && (
                  <>
                    <dt>From</dt>
                    <dd>
                      {f.source}
                      {f.period && `, ${f.period}`}
                    </dd>
                  </>
                )}
                {f.impact_cents !== null && (
                  <>
                    <dt>Worth about</dt>
                    <dd>
                      <b>{cash(f.impact_cents, account.currency)}</b> {f.impact_how}
                    </dd>
                  </>
                )}
                <dt>Why it matters</dt>
                <dd>{f.matters}</dd>
                <dt>How sure</dt>
                <dd>
                  {bases[f.basis]}. Found {day(f)}.
                </dd>
              </dl>
              <div className="finding-do">
                <form action={workOnFinding}>
                  <input type="hidden" name="id" value={f.id} />
                  <Submit wait="Opening">{f.action}</Submit>
                </form>
                <form action={closeFinding}>
                  <input type="hidden" name="id" value={f.id} />
                  <input type="hidden" name="status" value="done" />
                  <Submit kind="text">Fixed</Submit>
                </form>
                <form action={closeFinding}>
                  <input type="hidden" name="id" value={f.id} />
                  <input type="hidden" name="status" value="dismissed" />
                  <Submit kind="text">Not useful</Submit>
                </form>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">{all.length ? "Nothing open." : "Run your assessment and what it finds is listed here, most important first."}</p>
      )}

      {measured.length > 0 && (
        <>
          <h2>Did it help?</h2>
          <p className="empty">Each number on the day it was found, and today. Other things may have changed it too.</p>
          <ul className="plain">
            {measured.map((f) => (
              <li key={f.id}>
                <span>
                  <b>{f.title}</b>
                  <span className="task-notes">
                    {f.metric && f.baseline !== null && `${metrics[f.metric].label}: ${show(f, f.baseline)} on ${day(f)}, ${show(f, now[f.metric])} now`}
                  </span>
                  {f.result && (
                    <span className="task-notes">
                      {f.result}
                      {f.result_on && ` (${f.source || "Checked"}, ${calendarDay(f.result_on)})`}
                    </span>
                  )}
                </span>
                <span>{f.metric && f.baseline !== null && moved(f)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
