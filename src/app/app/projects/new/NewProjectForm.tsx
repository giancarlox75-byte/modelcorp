"use client";

import { useActionState, useState } from "react";
import { createProject, type FormState } from "../actions";
import { Button, Field, Input, Notice, Spinner, Textarea } from "@/components/ui/form";
import { ROOM_TYPES } from "@/lib/design/types";

function Dim({ label, name, err }: { label: string; name: string; err?: string }) {
  return (
    <Field label={label}>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Input name={`${name}_ft`} type="number" min={0} step={1} inputMode="numeric" placeholder="0" aria-label={`${label} feet`} />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[13px] text-white/35">ft</span>
        </div>
        <div className="relative flex-1">
          <Input name={`${name}_in`} type="number" min={0} max={11.9} step={0.5} inputMode="decimal" placeholder="0" aria-label={`${label} inches`} />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[13px] text-white/35">in</span>
        </div>
      </div>
      {err && <span className="mt-2 block text-[12px] text-red-300">{err}</span>}
    </Field>
  );
}

export function NewProjectForm({ categories }: { categories: { key: string; label: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createProject, undefined);
  const [room, setRoom] = useState("bathroom");
  const [cats, setCats] = useState<string[]>(["remodeling"]);
  const rooms = [...ROOM_TYPES.map((r) => ({ value: r.value as string, label: r.label })), { value: "whole_home", label: "Whole home" }];
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-14">
      {state?.error && <Notice tone="error">{state.error}</Notice>}

      <section className="grid gap-8 md:grid-cols-12">
        <div className="md:col-span-4">
          <p className="text-lg tracking-tight">The project</p>
          <p className="mt-2 text-[14px] text-white/45">What you&rsquo;re improving, and which services it involves.</p>
        </div>
        <div className="space-y-6 md:col-span-8">
          <Field label="Project name">
            <Input name="name" placeholder="e.g. Primary bathroom" required maxLength={120} />
            {fe.name && <span className="mt-2 block text-[12px] text-red-300">{fe.name}</span>}
          </Field>
          <div>
            <span className="eyebrow mb-3 block">Room type</span>
            <input type="hidden" name="room_type" value={room} />
            <div className="flex flex-wrap gap-2">
              {rooms.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setRoom(r.value)}
                  className={`rounded-full border px-5 py-2.5 text-[14px] transition-colors ${room === r.value ? "border-white bg-white text-black" : "border-line-strong text-white/70 hover:border-white/60"}`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
          {categories.length > 0 && (
            <div>
              <span className="eyebrow mb-3 block">Services</span>
              {cats.map((c) => (
                <input key={c} type="hidden" name="service_categories" value={c} />
              ))}
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => {
                  const on = cats.includes(c.key);
                  return (
                    <button
                      key={c.key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setCats((x) => (on ? x.filter((k) => k !== c.key) : [...x, c.key]))}
                      className={`rounded-full border px-4 py-2 text-[13.5px] transition-colors ${on ? "border-white bg-white text-black" : "border-line-strong text-white/70 hover:border-white/60"}`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
              {fe.service_categories && <span className="mt-2 block text-[12px] text-red-300">{fe.service_categories}</span>}
            </div>
          )}
        </div>
      </section>

      <section className="grid gap-8 border-t border-line pt-14 md:grid-cols-12">
        <div className="md:col-span-4">
          <p className="text-lg tracking-tight">Dimensions</p>
          <p className="mt-2 text-[14px] text-white/45">Approximate is fine. Leave blank if unknown. We&rsquo;ll mark these as entered by hand until verified on site.</p>
        </div>
        <div className="grid gap-6 sm:grid-cols-3 md:col-span-8">
          <Dim label="Width" name="width" />
          <Dim label="Length" name="depth" />
          <Dim label="Ceiling" name="height" />
        </div>
      </section>

      <section className="grid gap-8 border-t border-line pt-14 md:grid-cols-12">
        <div className="md:col-span-4">
          <p className="text-lg tracking-tight">Budget</p>
          <p className="mt-2 text-[14px] text-white/45">Helps the AI keep recommendations realistic.</p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 md:col-span-8">
          <Field label="Minimum (USD)">
            <Input name="budget_min" type="number" min={0} step={500} inputMode="numeric" placeholder="10,000" />
            {fe.budget_min && <span className="mt-2 block text-[12px] text-red-300">{fe.budget_min}</span>}
          </Field>
          <Field label="Maximum (USD)">
            <Input name="budget_max" type="number" min={0} step={500} inputMode="numeric" placeholder="25,000" />
          </Field>
        </div>
      </section>

      <section className="grid gap-8 border-t border-line pt-14 md:grid-cols-12">
        <div className="md:col-span-4">
          <p className="text-lg tracking-tight">Your vision</p>
          <p className="mt-2 text-[14px] text-white/45">What do you want to change? What must stay?</p>
        </div>
        <div className="md:col-span-8">
          <Field label="Description">
            <Textarea name="description" maxLength={4000} placeholder="Replace the tub with a walk-in shower, double vanity, warm modern look. Keep the window and the toilet location." />
          </Field>
        </div>
      </section>

      <div className="flex justify-end border-t border-line pt-10">
        <Button type="submit" disabled={pending} className="min-w-44">
          {pending ? <Spinner /> : "Create project →"}
        </Button>
      </div>
    </form>
  );
}
