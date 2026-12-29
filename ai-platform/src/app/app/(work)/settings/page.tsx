import { ProfileFields } from "@/components/app/ProfileFields";
import Link from "next/link";
import { Plans } from "@/components/app/Upgrade";
import { Confirm, Copy, Form, Submit } from "@/components/app/Forms";
import { getPlan, plans, usd } from "@/config/plans";
import { signOut } from "@/lib/auth-actions";
import { changeCards, checkout, deleteAccount, invite, portal, remove, removePerson, saveGoals, sendFeedback, setPaused, setUpCards, toggleRoutine } from "@/lib/platform/actions";
import { db, must, requireAccount } from "@/lib/platform/db";
import { INVITE_CREDITS, INVITE_MONTHS } from "@/config/growth";
import { trades } from "@/config/trades";
import { canAutomate } from "@/lib/platform/automation";
import { inviteLink, invitedBy } from "@/lib/platform/invites";
import { currencies, payCountries } from "@/config/money";
import { saveBusiness, saveFollowUps } from "@/lib/platform/business-actions";
import { setup } from "@/lib/platform/env";
import { day, moment } from "@/lib/platform/format";
import { credits } from "@/lib/platform/usage";
import { syncPayee } from "@/lib/platform/payments";

export const metadata = { title: "Settings" };

export default async function Settings({ searchParams }: { searchParams: Promise<{ billing?: string; cards?: string }> }) {
  const { account, user, role } = await requireAccount();
  const owner = role === "owner";
  const plan = getPlan(account.plan)!;
  const [c, memories, routines, members, invites, { billing, cards }, link, invited] = await Promise.all([
    credits(account),
    must(db().from("memories").select("id, content").eq("account_id", account.id).is("project_id", null).order("created_at", { ascending: false })),
    must(db().from("routines").select("id, chat_id, title, every, enabled, next_run_at").eq("account_id", account.id).order("created_at")),
    must(db().from("members").select("email, role").eq("account_id", account.id).order("created_at")),
    must(db().from("invites").select("email").eq("account_id", account.id)),
    searchParams,
    owner ? inviteLink(account) : "",
    invitedBy(account),
  ]);
  const auto = canAutomate(account);
  const canBill = setup().billing;
  // Back from Stripe: ask it whether everything is in order.
  if (owner && cards && account.pay_account_id && !account.pay_ready && setup().cards) account.pay_ready = await syncPayee(account.pay_account_id).catch(() => false);
  return (
    <div className="app-page settings">
      <h1>Settings</h1>
      {billing === "done" && (
        <p className="notice" role="status">
          Thank you. {account.plan === "starter" ? "Your payment is being confirmed. Reload in a few seconds to see your new plan." : `You're on ${plan.name}.`}
        </p>
      )}

      <section id="plan">
        <h2>Plan and usage</h2>
        <dl className="rows">
          <div>
            <dt>Plan</dt>
            <dd>
              {plan.name}
              {account.period_end && (account.cancel_at_period_end ? `, ends ${day(account.period_end)}` : `, renews ${day(account.period_end)}`)}
              {account.billing_status === "past_due" && ". Your last payment failed. Update your card to keep this plan."}
            </dd>
          </div>
          <div>
            <dt>Credits this month</dt>
            <dd>
              {c.used.toLocaleString("en-US")} of {c.limit.toLocaleString("en-US")} used. They renew {day(c.renews)}.
            </dd>
          </div>
        </dl>
        {!owner ? null : account.stripe_subscription_id ? (
          <form action={portal}>
            <Submit>Change plan, card or cancel</Submit>
          </form>
        ) : canBill ? (
          <Plans />
        ) : (
          <p className="empty">Paid plans aren&rsquo;t open yet. Starter stays free.</p>
        )}
      </section>

      <section>
        <h2>Pause everything</h2>
        <p>{account.paused ? "ModelCorp is paused. Nothing runs until you resume." : "Stops replies in progress and holds every routine until you resume."}</p>
        <form action={setPaused}>
          <input type="hidden" name="paused" value={String(!account.paused)} />
          <Submit>{account.paused ? "Resume ModelCorp" : "Pause ModelCorp"}</Submit>
        </form>
      </section>

      {owner && (
        <section>
          <h2>Workspace</h2>
          <form action={saveGoals} className="stack">
            <input type="hidden" name="from" value="settings" />
            <div className="field">
              <label htmlFor="name">Name</label>
              <input id="name" name="name" defaultValue={account.name} maxLength={80} />
            </div>
            <div className="field">
              <label htmlFor="goals">What you do and what you want to achieve</label>
              <textarea id="goals" name="goals" rows={5} defaultValue={account.goals} maxLength={2000} />
            </div>
          {account.use_case !== "individual" && (
            <div className="field">
              <label htmlFor="trade">Ready-made setup</label>
              <select id="trade" name="trade" defaultValue={account.trade ?? ""}>
                <option value="">None</option>
                {trades.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <p className="empty">Adds things people can book, first tasks and ideas for your trade. You can change all of it.</p>
            </div>
          )}
            {account.use_case !== "individual" && <ProfileFields profile={account.profile} />}
            <Submit>Save</Submit>
          </form>
        </section>
      )}

      {owner && (
        <section id="business">
          <h2>Quotes, invoices and emails</h2>
          <form action={saveBusiness} className="stack">
            <div className="field">
              <label htmlFor="business_details">Printed under your name: address, phone, tax number</label>
              <textarea id="business_details" name="business_details" rows={3} defaultValue={account.business_details} maxLength={1000} />
            </div>
            <div className="field">
              <label htmlFor="pay_details">How customers pay you: a payment link or bank details</label>
              <textarea id="pay_details" name="pay_details" rows={3} defaultValue={account.pay_details} maxLength={1000} />
            </div>
            <div className="field">
              <label htmlFor="currency">Currency for new quotes, invoices and records</label>
              <select id="currency" name="currency" defaultValue={account.currency}>
                {currencies.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <label className="tick">
              <input type="checkbox" name="email_updates" defaultChecked={account.email_updates} />
              Email me about inquiries, bookings, accepted quotes, card payments and finished routines
            </label>
            {!setup().email && <p className="empty">Emails from ModelCorp aren&rsquo;t switched on yet.</p>}
            <Submit>Save</Submit>
          </form>
        </section>
      )}

      {owner && (
        <section id="followups">
          <h2>Automatic follow-ups</h2>
          {!auto ? (
            <p className="empty">On Pro and Business, ModelCorp can remind customers about late invoices, ask them for a review and text them before a booking, all by itself.</p>
          ) : !setup().email ? (
            <p className="empty">These need emails from ModelCorp, which aren&rsquo;t switched on yet.</p>
          ) : (
            <Form action={saveFollowUps} className="stack">
              <label className="tick">
                <input type="checkbox" name="auto_remind" defaultChecked={account.auto_remind} />
                <span>Remind customers about late invoices by email, 1, 7 and 14 days after the due date</span>
              </label>
              <label className="tick">
                <input type="checkbox" name="reviews" defaultChecked={Boolean(account.review_since)} />
                <span>Ask for a review by email, two days after an invoice is paid</span>
              </label>
              <div className="field">
                <label htmlFor="review_link">Your review link, for example from your Google Business Profile</label>
                <input id="review_link" name="review_link" type="url" maxLength={500} defaultValue={account.review_link} />
              </div>
              {setup().texts && (
                <label className="tick">
                  <input type="checkbox" name="text_reminders" defaultChecked={account.text_reminders} />
                  <span>Offer a text reminder the day before a booking. Each text uses a few credits.</span>
                </label>
              )}
              <p className="empty">Everyone who pays is asked for a review, whether they were happy or not: review sites don&rsquo;t allow choosing. Answers go to your own email address, and people can stop these emails themselves.</p>
              <Submit>Save</Submit>
            </Form>
          )}
        </section>
      )}

      {owner && (
        <section id="cards">
          <h2>Card payments</h2>
          {!setup().cards ? (
            <p className="empty">Card payments on invoices aren&rsquo;t switched on yet.</p>
          ) : account.pay_ready ? (
            <>
              <p>{account.pay_on ? "Your invoices have a Pay by card button. The money goes straight to your own Stripe account." : "Your Stripe account is connected, but the Pay by card button is hidden."}</p>
              <div className="btns">
                <form action={changeCards}>
                  <input type="hidden" name="to" value={account.pay_on ? "off" : "on"} />
                  <Submit>{account.pay_on ? "Hide the button" : "Show the button"}</Submit>
                </form>
                <a href="https://dashboard.stripe.com" target="_blank" rel="noopener" className="btn btn-line btn-sm">
                  Open Stripe
                </a>
              </div>
            </>
          ) : (
            <>
              <p>
                {account.pay_account_id
                  ? cards === "back"
                    ? "Stripe is checking your details, or still needs something from you. Continue to see what's missing."
                    : "You've started with Stripe. Continue where you left off."
                  : "Let customers pay an invoice by card, from its link. You use your own Stripe account, which is free to open. Stripe charges you its usual fee for each payment, and ModelCorp takes nothing."}
              </p>
              <Form action={setUpCards} className="inline">
                {!account.pay_account_id && (
                  <div className="field">
                    <label htmlFor="country">Where your business is</label>
                    <select id="country" name="country" required defaultValue="">
                      <option value="" disabled>
                        Choose a country
                      </option>
                      {payCountries.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <Submit kind="solid" wait="Opening Stripe">
                  {account.pay_account_id ? "Continue at Stripe" : "Set up with Stripe"}
                </Submit>
              </Form>
              {account.pay_account_id && (
                <Confirm action={changeCards} fields={{ to: "restart" }} sure="Start over, for example with another country?">
                  Start over
                </Confirm>
              )}
            </>
          )}
        </section>
      )}

      <section>
        <h2>Routines</h2>
        {routines.length ? (
          <ul className="plain">
            {routines.map((r) => (
              <li key={r.id}>
                <span>
                  <Link href={`/app/c/${r.chat_id}`} className="textlink">
                    {r.title}
                  </Link>
                  <br />
                  Every {r.every}. {r.enabled ? `Next: ${moment(r.next_run_at)}` : "Off"}
                </span>
                <form action={toggleRoutine}>
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="enabled" value={String(!r.enabled)} />
                  <Submit kind="text">{r.enabled ? "Turn off" : "Turn on"}</Submit>
                </form>
                <Confirm action={remove} fields={{ table: "routines", id: r.id }} sure="Remove this routine?">
                  Remove
                </Confirm>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">Ask for something regular in a chat, such as &ldquo;Review my inbox every week&rdquo;, and it appears here once you approve it.</p>
        )}
        {!setup().routines && routines.length > 0 && <p className="empty">Scheduled runs aren&rsquo;t switched on yet, so these won&rsquo;t start by themselves.</p>}
      </section>

      <section>
        <h2>What ModelCorp remembers</h2>
        {memories.length ? (
          <ul className="plain">
            {memories.map((m) => (
              <li key={m.id}>
                <span>{m.content}</span>
                <Confirm action={remove} fields={{ table: "memories", id: m.id }} sure="Forget this?">
                  Forget
                </Confirm>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">Nothing yet. ModelCorp saves lasting facts as you chat, and you can remove any of them here.</p>
        )}
      </section>

      <section>
        <h2>People</h2>
        <ul className="plain">
          {members.map((m) => (
            <li key={m.email}>
              <span>
                {m.email} {m.role === "owner" && "(owner)"}
              </span>
              {owner && m.role !== "owner" && (
                <Confirm action={removePerson} fields={{ email: m.email }} sure="Remove them from this workspace?">
                  Remove
                </Confirm>
              )}
            </li>
          ))}
          {invites.map((i) => (
            <li key={i.email}>
              <span>{i.email} (hasn&rsquo;t joined yet)</span>
              {owner && (
                <Confirm action={removePerson} fields={{ email: i.email }} sure="Cancel the invitation?">
                  Cancel
                </Confirm>
              )}
            </li>
          ))}
        </ul>
        {owner &&
          (plan.limits.seats > 1 ? (
            <Form action={invite} className="inline">
              <div className="field">
                <label htmlFor="email">Add someone by email</label>
                <input id="email" name="email" type="email" required maxLength={254} />
              </div>
              <Submit>Add</Submit>
            </Form>
          ) : (
            <p className="empty">Teams are part of the Business plan. Everyone in a team sees all of its chats, projects and documents.</p>
          ))}
      </section>

      <section>
        <h2>On your phone</h2>
        <p>Put ModelCorp on your home screen, and it opens like any other app. There&rsquo;s nothing to download from a store.</p>
        <ul className="plain">
          <li>
            <span><b>iPhone:</b> open this site in Safari, tap Share, then &ldquo;Add to Home Screen&rdquo;.</span>
          </li>
          <li>
            <span><b>Android:</b> open this site in Chrome, tap the three dots, then &ldquo;Add to Home screen&rdquo; or &ldquo;Install app&rdquo;.</span>
          </li>
        </ul>
      </section>

      {owner && (
        <section id="invite">
          <h2>Invite a friend</h2>
          <p>
            When someone you invite buys a plan, you both get {INVITE_CREDITS} extra credits a month for {INVITE_MONTHS} months.
          </p>
          <p className="empty">
            {link}
            {invited.joined > 0 && ` ${invited.joined} joined so far, and ${invited.paid} bought a plan.`}
          </p>
          <div className="btns">
            <Copy text={link}>Copy your link</Copy>
          </div>
        </section>
      )}

      <section>
        <h2>Tell us what to fix</h2>
        <Form action={sendFeedback} className="stack">
          <div className="field">
            <label htmlFor="message">Your message</label>
            <textarea id="message" name="message" rows={4} required maxLength={4000} />
          </div>
          <Submit>Send</Submit>
        </Form>
      </section>

      <section>
        <h2>Your account</h2>
        <p>Signed in as {user.email}.</p>
        <div className="btns">
          <form action={signOut}>
            <Submit>Sign out</Submit>
          </form>
          {owner && (
            <a href="/api/export" className="btn btn-line btn-sm" download>
              Download everything
            </a>
          )}
        </div>
        {owner && (
          <details className="custom">
            <summary>Delete this workspace and account</summary>
            <p>This cancels any subscription at once and deletes your chats, documents, files, customers, invoices, bookings, live websites, memory and connections for good. Your Stripe account stays yours. Download everything first if you need a copy.</p>
            <Form action={deleteAccount} className="inline">
              <div className="field">
                <label htmlFor="confirm">Type delete to confirm</label>
                <input id="confirm" name="confirm" autoComplete="off" required />
              </div>
              <Submit>Delete for good</Submit>
            </Form>
          </details>
        )}
      </section>
    </div>
  );
}
