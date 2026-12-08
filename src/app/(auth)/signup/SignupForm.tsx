"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signUp, type AuthState } from "../actions";
import { Button, Field, Input, Notice, Spinner } from "@/components/ui/form";

const ROLES = [
  { k: "customer", l: "Homeowner" },
  { k: "contractor", l: "Contractor" },
] as const;

export function SignupForm({ initialRole, intent, configured, invite }: { initialRole: "customer" | "contractor"; intent?: string; configured: boolean; invite?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, undefined);
  const [role, setRole] = useState(initialRole);
  const consult = intent === "consultation";

  if (state?.message) {
    return (
      <div className="space-y-6">
        <h1 className="display text-5xl">Almost there.</h1>
        <p className="text-white/60">{state.message}</p>
        <Link href="/login" className="inline-block underline underline-offset-4">Go to sign in</Link>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-6">
      <h1 className="display text-5xl">{consult ? "Book a consultation" : "Create account"}</h1>
      <p className="text-white/50">
        {consult
          ? "Tell us how to reach you. A design consultant will contact you to schedule an in-home visit, where we offer them."
          : role === "contractor"
            ? "Apply to receive project leads. Every contractor is verified before going live."
            : "Start designing your remodel. Free to begin."}
      </p>
      {!configured && (
        <Notice tone="warn">
          Authentication isn&rsquo;t configured on this deployment yet. <Link href="/setup" className="underline">Setup guide</Link>
        </Notice>
      )}
      {state?.error && <Notice tone="error">{state.error}</Notice>}

      {!consult && !invite && (
        <div className="grid grid-cols-2 rounded-full border border-line-strong p-1">
          {ROLES.map((r) => (
            <button
              type="button"
              key={r.k}
              onClick={() => setRole(r.k)}
              className={`rounded-full py-2.5 text-[14px] transition-colors ${role === r.k ? "bg-white text-black" : "text-white/60"}`}
            >
              {r.l}
            </button>
          ))}
        </div>
      )}
      <input type="hidden" name="role" value={consult ? "customer" : role} />
      <input type="hidden" name="intent" value={intent ?? ""} />
      {invite && <input type="hidden" name="invite" value={invite} />}

      <Field label={role === "contractor" && !consult ? "Your name" : "Full name"}>
        <Input name="full_name" autoComplete="name" required />
      </Field>
      <Field label="Email">
        <Input name="email" type="email" autoComplete="email" required />
      </Field>
      {consult && (
        <div className="grid grid-cols-2 gap-4">
          <Field label="Phone">
            <Input name="phone" type="tel" autoComplete="tel" />
          </Field>
          <Field label="ZIP code">
            <Input name="postal_code" autoComplete="postal-code" inputMode="numeric" />
          </Field>
        </div>
      )}
      <Field label="Password" hint="At least 8 characters.">
        <Input name="password" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <Button type="submit" className="w-full" disabled={pending || !configured}>
        {pending ? <Spinner /> : consult ? "Request consultation" : "Create account"}
      </Button>
      <p className="text-center text-[14px] text-white/50">
        Already have an account?{" "}
        <Link href="/login" className="text-white underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
