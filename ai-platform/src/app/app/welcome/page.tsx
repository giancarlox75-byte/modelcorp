import Link from "next/link";
import { redirect } from "next/navigation";
import { Analytics } from "@/components/Analytics";
import { Connect, connectResult } from "@/components/app/Connect";
import { Submit } from "@/components/app/Forms";
import { ProfileFields } from "@/components/app/ProfileFields";
import { Registered } from "@/components/app/Registered";
import { TradeOptions } from "@/components/app/TradeOptions";
import { Wordmark } from "@/components/Wordmark";
import { getTrade } from "@/config/trades";
import { finishSetup, saveGoals, saveUse } from "@/lib/platform/actions";
import { isAdmin, requireAccount } from "@/lib/platform/db";

export const metadata = { title: "Set up your workspace" };

const uses = [
  ["individual", "Myself", "Research, writing, planning and admin."],
  ["entrepreneur", "Starting something", "Market research, a plan, a website and first customers."],
  ["business", "My business", "Find what's missing, win more work and save time."],
  ["team", "My team", "Shared projects, shared knowledge and approvals."],
];

export default async function Welcome({ searchParams }: { searchParams: Promise<{ step?: string; result?: string }> }) {
  const { account, role, user } = await requireAccount();
  if (account.onboarded_at || role !== "owner") redirect("/app");
  const p = await searchParams;
  const step = account.use_case ? Math.min(4, Math.max(1, Number(p.step) || 1)) : 1;
  const trade = getTrade(account.trade);
  return (
    <main id="main" className="welcome">
      <Registered />
      <Analytics />
      <span className="wordmark"><Wordmark /></span>
      <p className="welcome-step">
        Step {step} of 4{step > 1 && <Link href={`/app/welcome?step=${step - 1}`}>Back</Link>}
      </p>
      {step === 1 && (
        <form action={saveUse}>
          <h1>Who is this for?</h1>
          <ul className="uses">
            {uses.map(([v, l, d]) => (
              <li key={v}>
                <button type="submit" name="use" value={v} aria-current={account.use_case === v || undefined}>
                  <b>{l}</b>
                  <span>{d}</span>
                </button>
              </li>
            ))}
          </ul>
        </form>
      )}
      {step === 2 && (
        <form action={saveGoals} className="stack">
          <h1>What are you working towards?</h1>
          <div className="field">
            <label htmlFor="name">{account.use_case === "individual" ? "Name this workspace" : "Business or project name"}</label>
            <input id="name" name="name" defaultValue={account.name === "My workspace" ? "" : account.name} maxLength={80} />
          </div>
          <div className="field">
            <label htmlFor="goals">What you do, and what you want to be true in a few months</label>
            <textarea id="goals" name="goals" rows={6} defaultValue={account.goals} maxLength={2000} />
          </div>
          {account.use_case !== "individual" && (
            <div className="field">
              <label htmlFor="trade">Ready-made setup (optional)</label>
              <select id="trade" name="trade" defaultValue={account.trade ?? ""}>
                <option value="">Start from nothing</option>
                <TradeOptions />
              </select>
              <p className="empty">Adds things people can book, first tasks and ideas for your trade. You can change all of it.</p>
            </div>
          )}
          {account.use_case !== "individual" && (
            <details className="more">
              <summary>Tell it more about the business (optional)</summary>
              <div className="stack">
                <ProfileFields profile={account.profile} />
              </div>
            </details>
          )}
          <Submit kind="solid">Continue</Submit>
        </form>
      )}
      {step === 3 && (
        <>
          <h1>Connect an app you use.</h1>
          <p className="lead">This is optional. You choose what each app allows, and you can change it later.</p>
          {connectResult[p.result ?? ""] && (
            <p className="notice" role="status">
              {connectResult[p.result!]}
            </p>
          )}
          <Connect accountId={account.id} owner admin={isAdmin(user.email)} />
          <Link href="/app/welcome?step=4" className="btn btn-solid">
            Continue
          </Link>
        </>
      )}
      {step === 4 && (
        <form action={finishSetup} className="stack">
          <h1>What should we do first?</h1>
          {trade ? (
            <fieldset className="firsts">
              <legend>Pick one. It will be in the chat for you, and nothing starts until you press send.</legend>
              {[...trade.asks.map((a, i) => [String(i), a.replace(/[:.]\s*$/, "")]), ["assessment", "Look at my business and find what I'm missing"], ["", "Nothing yet, just open it"]].map(([v, l], i) => (
                <label key={v} className="tick">
                  <input type="radio" name="next" value={v} defaultChecked={i === 0} />
                  {l}
                </label>
              ))}
            </fieldset>
          ) : (
            account.use_case !== "individual" && (
              <label className="tick">
                <input type="checkbox" name="next" value="assessment" defaultChecked />
                Start with a business assessment
              </label>
            )
          )}
          <details className="more" open={!trade}>
            <summary>Start a project for it (optional)</summary>
            <div className="stack">
              <p className="empty">A project keeps its goal, chats and documents together.</p>
              <div className="field">
                <label htmlFor="project">Project name</label>
                <input id="project" name="project" maxLength={80} />
              </div>
              <div className="field">
                <label htmlFor="goal">What does success look like?</label>
                <textarea id="goal" name="goal" rows={3} maxLength={1000} />
              </div>
            </div>
          </details>
          {account.use_case !== "individual" && <p className="empty">The rest of your first steps are on the Today page.</p>}
          <Submit kind="solid">Open ModelCorp</Submit>
        </form>
      )}
    </main>
  );
}
