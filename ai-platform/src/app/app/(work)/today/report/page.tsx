import Link from "next/link";
import { Form, Submit } from "@/components/app/Forms";
import { reportEvery, reportHours, reportNames, type Report } from "@/config/report";
import { saveReportTime } from "@/lib/platform/business-actions";
import { placeName } from "@/lib/platform/clock";
import { requireAccount } from "@/lib/platform/db";
import { setup } from "@/lib/platform/env";
import { calendarDay } from "@/lib/platform/format";
import { makeReport, savedReports } from "@/lib/platform/report";

export const metadata = { title: "Report" };

const hour = (h: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;

function Paper({ r }: { r: Report }) {
  return (
    <div className="report">
      {r.first && (
        <div className="report-first">
          <span className="finding-tags">Do this first</span>
          <h3>{r.first.text}</h3>
          <p>{r.first.why}</p>
          {r.first.href && (
            <Link href={r.first.href} className="btn btn-line btn-sm">
              Start on it
            </Link>
          )}
        </div>
      )}
      {r.sections.map((s) => (
        <section key={s.name}>
          <h3>{s.name}</h3>
          <ul className="plain">
            {s.lines.map((l, i) => (
              <li key={i}>
                <span>
                  {l.href ? (
                    <Link href={l.href} className="textlink">
                      {l.text}
                    </Link>
                  ) : (
                    l.text
                  )}
                </span>
              </li>
            ))}
          </ul>
          <p className="empty">From {s.from}.</p>
        </section>
      ))}
      {!r.first && !r.sections.length && <p className="empty">Nothing needs you. This counts the customers, tasks, bookings, invoices and money you keep here.</p>}
    </div>
  );
}

export default async function ReportPage() {
  const { account, role } = await requireAccount();
  const [now, saved] = await Promise.all([makeReport(account), savedReports(account.id)]);
  return (
    <div className="app-page">
      <h1>{reportNames[account.report_every]}</h1>
      <p className="lead">What&rsquo;s new, what&rsquo;s on and what to do first. It&rsquo;s counted from your records, so it uses no credits.</p>

      <h2>As things stand now</h2>
      <Paper r={now} />

      <h2>When it comes</h2>
      {role === "owner" ? (
        <Form action={saveReportTime} className="inline">
          <div className="field">
            <label htmlFor="every">How often</label>
            <select id="every" name="every" defaultValue={account.report_every}>
              {Object.entries(reportEvery).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="field field-short">
            <label htmlFor="hour">After</label>
            <select id="hour" name="hour" defaultValue={account.report_hour}>
              {reportHours.map((h) => (
                <option key={h} value={h}>
                  {hour(h)}
                </option>
              ))}
            </select>
          </div>
          <Submit>Save</Submit>
        </Form>
      ) : (
        <p className="empty">The workspace&rsquo;s owner chooses this.</p>
      )}
      <p className="empty">
        {placeName(account.timezone)} time. {setup().email ? "It's emailed to the owner, except when there's nothing to say." : "Emails from ModelCorp aren't switched on yet, so it only appears here."}
        {!setup().routines && " Scheduled work isn't switched on yet either, so it won't come by itself for now."}
      </p>

      {saved.length > 0 && (
        <>
          <h2>Earlier reports</h2>
          {saved.map((s) => (
            <details key={s.id} className="earlier">
              <summary>
                {reportNames[s.content.every]}, {calendarDay(s.day)}
              </summary>
              <Paper r={s.content} />
            </details>
          ))}
        </>
      )}
    </div>
  );
}
