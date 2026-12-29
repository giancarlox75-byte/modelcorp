"use client";

import { useActionState, useEffect, useRef } from "react";
import { accountsOpen, googleOn } from "@/config/site";
import { track } from "@/lib/analytics";
import { signIn, signUp, withCode, withGoogle, type AuthState } from "@/lib/auth-actions";

function Code({ email }: { email: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(withCode, undefined);
  // A full page load, so the new session is used from the start.
  useEffect(() => {
    if (state?.done) location.assign("/auth/callback?in=1");
  }, [state]);
  return (
    <form action={action}>
      <input type="hidden" name="email" value={email} />
      <div className="field">
        <label htmlFor="code">Reading it on another device? Type the code from the email here.</label>
        <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={12} />
      </div>
      {state?.error && <p role="alert">{state.error}</p>}
      <button type="submit" className="btn btn-line" disabled={pending || state?.done}>
        {pending || state?.done ? "Checking" : "Use the code"}
      </button>
    </form>
  );
}

const Google = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

export function AuthForm({ mode, plan = "starter", billing = "monthly", quick = false }: { mode: "signup" | "login"; plan?: string; billing?: string; quick?: boolean }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "signup" ? signUp : signIn, undefined);
  const started = useRef(false);

  if (state?.sent)
    return (
      <>
      <div className="notice" role="status">
        <b>Check your inbox.</b> {mode === "signup" ? `We sent a link to ${state.sent}. Open it in this browser to finish.` : `If ${state.sent} has an account, a sign-in link is on its way.`}
      </div>
      <Code email={state.sent} />
      </>
    );

  return (
    <>
      {!accountsOpen && (
        <div className="notice" role="status">
          <b>Accounts aren&rsquo;t open yet.</b> This form will work once they are. Nothing you type is saved. Until then, <a className="textlink" href="/platform#demo">watch the demo</a>.
        </div>
      )}
      {googleOn && accountsOpen && (
        <form action={withGoogle} className="with-google" onSubmit={() => mode === "signup" && track("registration_start", { plan })}>
          {mode === "signup" && (
            <>
              <input type="hidden" name="plan" value={plan} />
              <input type="hidden" name="billing" value={billing} />
            </>
          )}
          <button type="submit" className="btn btn-line">
            <Google />
            Continue with Google
          </button>
          <p>or use your email</p>
        </form>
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
