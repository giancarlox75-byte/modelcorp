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
            <span>You&rsquo;ll start free. After setup we&rsquo;ll take you to {plan.name}, and nothing is charged until you confirm.</span>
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
            <b>Open the link in your email.</b>
            That&rsquo;s your sign-in. There&rsquo;s no password.
          </li>
          <li>
            <b>Say what you want to achieve.</b>
            For yourself, a new idea, a business or a team.
          </li>
          <li>
            <b>Connect an app, or skip it.</b>
            You choose what it allows, and you can disconnect it.
          </li>
          <li>
            <b>Ask for something.</b>
            If you typed a request on our home page, it&rsquo;s waiting for you.
          </li>
        </ol>
      </aside>
    </div>
  );
}
