"use client";

import { useActionState } from "react";
import { updateProfile, type SettingsState } from "./actions";
import { Button, Field, Input, Notice, Spinner } from "@/components/ui/form";

export function SettingsForm({ initial, showCompany }: { initial: { full_name: string; phone: string; company_name: string }; showCompany: boolean }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(updateProfile, undefined);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-7">
      <Field label="Full name" htmlFor="full_name" hint={fe.full_name}>
        <Input id="full_name" name="full_name" defaultValue={initial.full_name} autoComplete="name" required />
      </Field>
      <Field label="Phone" htmlFor="phone" hint={fe.phone ?? "Used by your design consultant or contractor to reach you."}>
        <Input id="phone" name="phone" type="tel" defaultValue={initial.phone} autoComplete="tel" placeholder="(555) 555-0123" />
      </Field>
      {showCompany && (
        <Field label="Company" htmlFor="company_name" hint={fe.company_name}>
          <Input id="company_name" name="company_name" defaultValue={initial.company_name} autoComplete="organization" />
        </Field>
      )}
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && <Notice>Saved.</Notice>}
      <Button type="submit" disabled={pending}>
        {pending && <Spinner />}
        Save changes
      </Button>
    </form>
  );
}
