import { connectors, isOpen } from "@/config/connectors";
import { canConnect } from "@/lib/platform/connectable";
import { notFound } from "next/navigation";
import { Form, Submit } from "@/components/app/Forms";
import { blockSite } from "@/lib/platform/actions";
import { getTrade } from "@/config/trades";
import { getPlan, plans, usd, type PlanId } from "@/config/plans";
import { db, isAdmin, must, requireAccount } from "@/lib/platform/db";
import { setup } from "@/lib/platform/env";
import { dollars, moment } from "@/lib/platform/format";
import { trialStats } from "@/lib/platform/try";

export const metadata = { title: "Admin" };

type Summary = {
  accounts: number; onboarded: number; new_7d: number; active_7d: number; cancelling: number; past_due: number; cost_30d: number;
  plans: { plan: PlanId; billing_period: string | null; count: number }[];
  models: { model: string; calls: number; cost: number }[];
  days: { day: string; requests: number; cost: number }[];
  outcomes: { outcome: string; count: number }[];
  connections: { name: string; status: string; count: number }[];
  errors: { id: number; source: string; message: string; created_at: string }[];
  feedback: { id: number; message: string; page: string; created_at: string }[];
};

type Growth = { started_30d: number; stopped_30d: number; active_30d: number; highest_cost: number; free_cost_30d: number; uses: [string, number][]; alerts: { kind: string; day: string; detail: string }[] };
type Starts = { trade: string; accounts: number; did: number; old: number; back: number; paying: number }[];
const share = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "Not enough yet");

function Bars({ title, days, value, format }: { title: string; days: Summary["days"]; value: (d: Summary["days"][number]) => number; format: (n: number) => string }) {
  const max = Math.max(...days.map(value), 0);
  return (
    <figure className="bars">
      <figcaption>
        <b>{title}</b>
        <span>{max ? `Highest day: ${format(max)}` : "Nothing in the last 14 days"}</span>
      </figcaption>
      <ol>
        {days.map((d) => (
          <li key={d.day} tabIndex={0} aria-label={`${d.day}: ${format(value(d))}`}>
            <i style={{ height: max ? `${(value(d) / max) * 100}%` : 0 }} />
            <span className="tip" aria-hidden>
              {d.day.slice(5)}: {format(value(d))}
            </span>
          </li>
        ))}
      </ol>
      <p>
        <span>{days[0]?.day.slice(5)}</span>
        <span>{days.at(-1)?.day.slice(5)}</span>
      </p>
    </figure>
  );
}

export default async function Admin() {
  const { user } = await requireAccount();
  if (!isAdmin(user.email)) notFound();
  const start = Date.now();
  const s = (await must(db().rpc("admin_summary"))) as Summary;
  const speed = Date.now() - start;
  const [t, g, starts] = await Promise.all([trialStats(), must(db().rpc("admin_growth")) as Promise<Growth>, must(db().rpc("admin_start")) as Promise<Starts>]);
  const paying = s.plans.filter((p) => p.plan !== "starter");
  const mrr = paying.reduce((t, p) => t + p.count * (p.billing_period === "annual" ? getPlan(p.plan)!.price.annual / 12 : getPlan(p.plan)!.price.monthly), 0);
  const customers = paying.reduce((t, p) => t + p.count, 0);
  const before = customers + g.stopped_30d - g.started_30d;
  const costs = s.cost_30d / 1e6 + mrr * 0.029 + customers * 0.3;
  const on = setup();
  const parts: [string, boolean][] = [["Accounts and data", on.data], ["AI", on.ai], ["Billing", on.billing], ["Google connection", on.google], ["Routines", on.routines], ["Emails from ModelCorp", on.email], ["Card payments on invoices", on.cards], ["Customers' own domains", on.domains], ["Making pictures", on.pictures], ...connectors.filter((c) => c.register).map((c): [string, boolean] => [`${c.name} connection${canConnect(c, true) && !isOpen(c) ? " (admins only for now)" : ""}`, canConnect(c, true)])];
  return (
    <div className="app-page admin">
      <h1>Admin</h1>
      <dl className="stats">
        {[
          ["Monthly revenue", usd(Math.round(mrr)), "Subscriptions at list price, before discounts and fees"],
          ["Paying customers", String(paying.reduce((t, p) => t + p.count, 0)), `${s.cancelling} cancelling, ${s.past_due} with a failed payment`],
          ["Accounts", String(s.accounts), `${s.new_7d} new this week, ${s.onboarded} finished setup`],
          ["AI cost, 30 days", dollars(s.cost_30d), `Accounts active this week: ${s.active_7d}`],
          ["Yearly revenue", usd(Math.round(mrr * 12)), "Monthly revenue times twelve"],
          ["Left after AI and card fees", usd(Math.round(mrr - costs)), `${share(mrr - costs, mrr)} of revenue. An estimate, before hosting, email and tax`],
          ["Free to paid", share(customers, s.accounts), `${g.started_30d} started paying in 30 days`],
          ["Cancelled, 30 days", String(g.stopped_30d), before > 0 ? `${share(g.stopped_30d, before)} of those paying 30 days ago` : "Nobody was paying 30 days ago"],
          ["AI cost per active account", dollars(g.active_30d ? s.cost_30d / g.active_30d : 0), `Highest: ${dollars(g.highest_cost)}. Free accounts together: ${dollars(g.free_cost_30d)}`],
          ["Tried the home page chat", String(t.visitors), `Last 7 days. ${t.opened} opened an account. ${t.messages} messages cost ${dollars(t.cost)}`],
        ].map(([l, v, n]) => (
          <div key={l}>
            <dt>{l}</dt>
            <dd>{v}</dd>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
      <div className="charts">
        <Bars title="Requests a day" days={s.days} value={(d) => d.requests} format={(n) => n.toLocaleString("en-US")} />
        <Bars title="AI cost a day" days={s.days} value={(d) => d.cost} format={dollars} />
      </div>
      <section>
        <h2>System</h2>
        <ul className="plain">
          {parts.map(([l, ok]) => (
            <li key={l}>
              <span>{l}</span>
              <span className="status">
                <i className={`mark mark-${ok ? "available" : "planned"}`} aria-hidden />
                {ok ? "Set up" : "Not set up"}
              </span>
            </li>
          ))}
          <li>
            <span>Database answered this page in</span>
            <span>{speed} ms</span>
          </li>
        </ul>
      </section>
      <section>
        <h2>Take down a website, booking page or assistant</h2>
        <p className="empty">For pages that break the terms, such as scams. Paste the whole address.</p>
        <Form action={blockSite} className="inline">
          <div className="field">
            <label htmlFor="slug">Its address</label>
            <input id="slug" name="slug" required maxLength={400} />
          </div>
          <div className="field field-short">
            <label htmlFor="blocked">Do what</label>
            <select id="blocked" name="blocked">
              <option value="true">Take down</option>
              <option value="false">Restore</option>
            </select>
          </div>
          <Submit>Apply</Submit>
        </Form>
      </section>
      <Table title="Alerts" head={["Day", "About", "What"]} rows={g.alerts.map((a) => [a.day, a.kind, a.detail])} />
      <Table title="New accounts by trade, 90 days" head={["Trade", "Accounts", "Got something done", "Came back after a week", "Paying"]} rows={starts.map((x) => [getTrade(x.trade)?.name ?? "Not chosen", x.accounts, x.did, x.old ? `${x.back} of ${x.old}` : "Too early", x.paying])} />
      <Table title="What accounts use" head={["Part", "Accounts"]} rows={g.uses} />
      <Table title="Subscriptions" head={["Plan", "Billing", "Accounts"]} rows={plans.flatMap((p) => s.plans.filter((x) => x.plan === p.id).map((x) => [p.name, x.billing_period ?? "Free", x.count]))} />
      <Table title="AI models, 30 days" head={["Model", "Calls", "Cost"]} rows={s.models.map((m) => [m.model, m.calls.toLocaleString("en-US"), dollars(m.cost)])} />
      <Table title="Actions, 30 days" head={["Outcome", "Actions"]} rows={s.outcomes.map((o) => [o.outcome, o.count])} />
      <Table title="Connections" head={["App", "State", "Accounts"]} rows={s.connections.map((c) => [c.name, c.status, c.count])} />
      <Table title="Latest errors" head={["When", "Where", "What"]} rows={s.errors.map((e) => [moment(e.created_at), e.source, e.message])} />
      <Table title="Latest feedback" head={["When", "Message"]} rows={s.feedback.map((f) => [moment(f.created_at), f.message])} />
    </div>
  );
}

function Table({ title, head, rows }: { title: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <section>
      <h2>{title}</h2>
      {rows.length ? (
        <div className="md-table" tabIndex={0} role="region" aria-label={title}>
          <table>
            <thead>
              <tr>
                {head.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">None.</p>
      )}
    </section>
  );
}
