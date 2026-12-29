import { plans, usd } from "@/config/plans";
import { checkout, portal } from "@/lib/platform/actions";
import type { Session } from "@/lib/platform/db";
import { setup } from "@/lib/platform/env";
import { credits } from "@/lib/platform/usage";
import { Submit } from "./Forms";

export function Plans() {
  return (
    <ul className="upgrades">
      {plans
        .filter((p) => p.price.monthly > 0)
        .map((p) => (
          <li key={p.id}>
            <b>{p.name}</b>
            <span>
              {p.limits.credits.toLocaleString("en-US")} credits a month, {p.limits.seats === 1 ? "1 person" : `${p.limits.seats} people`}
            </span>
            {(["monthly", "annual"] as const).map((b) => (
              <form key={b} action={checkout}>
                <input type="hidden" name="plan" value={p.id} />
                <input type="hidden" name="billing" value={b} />
                <Submit kind={p.featured && b === "monthly" ? "solid" : "line"} wait="Opening checkout">{`${usd(p.price[b])} a ${b === "monthly" ? "month" : "year"}`}</Submit>
              </form>
            ))}
          </li>
        ))}
    </ul>
  );
}

/** Shown in the chat once the month's credits are used, so nobody has to go looking for how to continue. */
export async function Upgrade({ account, role }: Pick<Session, "account" | "role">) {
  const c = await credits(account);
  if (c.leftMicros > 0) return null;
  const renews = new Date(c.renews).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
  const top = account.plan === "business";
  return (
    <section className="upgrade" aria-label="Upgrade">
      <h2>{top ? "This month's credits are used." : "Keep going with more credits."}</h2>
      <p>
        You&rsquo;ve used this month&rsquo;s {c.limit.toLocaleString("en-US")} credits. They renew on {renews}. {!top && (role === "owner" ? "Upgrade to continue now. You can cancel whenever you like." : "The owner of this workspace can upgrade it to continue now.")}
      </p>
      {!top && role === "owner" && setup().billing && (account.stripe_subscription_id ? (
        <form action={portal}>
          <Submit kind="solid">Change plan</Submit>
        </form>
      ) : (
        <Plans />
      ))}
    </section>
  );
}
