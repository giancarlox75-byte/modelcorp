"use client";

import { useActionState, useRef } from "react";
import { accountsOpen } from "@/config/site";
import { track } from "@/lib/analytics";
import { signIn, signUp, type AuthState } from "@/lib/auth-actions";

export function AuthForm({ mode, plan = "starter", billing = "monthly", quick = false }: { mode: "signup" | "login"; plan?: string; billing?: string; quick?: boolean }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "signup" ? signUp : signIn, undefined);
  const started = useRef(false);

  if (state?.sent)
    return (
      <div className="notice" role="status">
        <b>Check your inbox.</b> {mode === "signup" ? `We sent a link to ${state.sent}. Open it in this browser to finish.` : `If ${state.sent} has an account, a sign-in link is on its way.`}
      </div>
    );

  return (
    <>
      {!accountsOpen && (
        <div className="notice" role="status">
          <b>Accounts aren&rsquo;t open yet.</b> This form will work once they are. Nothing you type is saved. Until then, <a className="textlink" href="/platform#demo">watch the demo</a>.
        </div>
      )}
      <form
        action={action}
        onFocus={() => {
          if (started.current || mode !== "signup") return;
          started.current = true;
          track("registration_start", { plan });
        }}
      >
        {mode === "signup" && !quick && (
          <div className="field">
            <label htmlFor="name">Name (optional)</label>
            <input id="name" name="name" autoComplete="name" maxLength={120} disabled={!accountsOpen} />
          </div>
        )}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required disabled={!accountsOpen} aria-describedby={state?.error ? "auth-error" : undefined} />
        </div>
        <input type="hidden" name="plan" value={plan} />
        <input type="hidden" name="billing" value={billing} />
        {state?.error && (
          <p id="auth-error" role="alert">
            {state.error}
          </p>
        )}
        <button type="submit" className="btn btn-solid" disabled={!accountsOpen || pending}>
          {pending ? "Sending the link…" : mode === "signup" ? "Create free account" : "Email me a sign-in link"}
        </button>
      </form>
    </>
  );
}
