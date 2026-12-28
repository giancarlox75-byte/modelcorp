import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { getPlan, usd } from "@/config/plans";

export const metadata: Metadata = { title: "Create your account", description: "Create a free ModelCorp account. No card, no password.", alternates: { canonical: "/signup" } };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ plan?: string; billing?: string }> }) {
  const q = await searchParams;
  const plan = getPlan(q.plan) ?? getPlan("starter")!;
  const billing = q.billing === "annual" ? "annual" : "monthly";
  const paid = plan.price.monthly > 0;
  return (
    <div className="auth">
      <div className="auth-form">
        <h1>Create your free account</h1>
        <p>One email, no password, no card.</p>
        {paid && (
          <p className="chosen" style={{ color: "var(--fg)" }}>
            You chose {plan.name}, {billing === "annual" ? `${usd(plan.price.annual)} a year` : `${usd(plan.price.monthly)} a month`}.
            <span>Paid plans aren&rsquo;t open yet. You&rsquo;ll start free, we&rsquo;ll remember your choice, and nothing is charged.</span>
          </p>
        )}
        <AuthForm mode="signup" plan={plan.id} billing={billing} />
        <p className="small">
          By creating an account you agree to the <Link href="/terms" className="textlink">terms</Link> and <Link href="/privacy" className="textlink">privacy policy</Link>.
        </p>
        <p>
          Already have one? <Link href="/login" className="textlink">Sign in</Link>
        </p>
      </div>
      <aside className="auth-side white">
        <h2>What happens next</h2>
        <ol>
          <li>
            <b>You&rsquo;re on the list for the first release.</b>
            ModelCorp is in development. Your account is how you get in.
          </li>
          <li>
            <b>You connect one tool, read-only.</b>
            You choose which one, and you can disconnect it.
          </li>
          <li>
            <b>You read your first assessment.</b>
            What&rsquo;s slipping, how sure we are, and what to do first.
          </li>
        </ol>
      </aside>
    </div>
  );
}
