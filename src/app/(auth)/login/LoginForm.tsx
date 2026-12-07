"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, type AuthState } from "../actions";
import { Button, Field, Input, Notice, Spinner } from "@/components/ui/form";

export function LoginForm({ next, configured }: { next?: string; configured: boolean }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, undefined);
  return (
    <form action={action} className="space-y-6">
      <h1 className="display text-5xl">Sign in</h1>
      <p className="text-white/50">Welcome back.</p>
      {!configured && (
        <Notice tone="warn">
          Authentication isn&rsquo;t configured on this deployment yet. <Link href="/setup" className="underline">Setup guide</Link>
        </Notice>
      )}
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Email">
        <Input name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password">
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>
      <Button type="submit" className="w-full" disabled={pending || !configured}>
        {pending ? <Spinner /> : "Sign in"}
      </Button>
      <p className="text-center text-[14px] text-white/50">
        New here?{" "}
        <Link href="/signup" className="text-white underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
