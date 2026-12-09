"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { ATTR_FIELDS, readAttr, type Attr } from "./Attribution";
import { BUDGET_OPTIONS, FINANCING_OPTIONS, HOME_AGE_OPTIONS, INQUIRY_OPTIONS, ROOM_OPTIONS, TIMELINE_OPTIONS } from "@/lib/leadOptions";
import { ECOSYSTEMS, SMART_FEATURES } from "@/lib/modernization";
import type { BookState } from "@/app/(site)/book/actions";
import { site, telHref } from "@/lib/site";

type Action = (prev: BookState, form: FormData) => Promise<BookState>;

const input =
  "h-13 w-full rounded-xl border border-line-strong bg-transparent px-4 text-[16px] text-white placeholder:text-white/30 outline-none transition-colors focus:border-white aria-[invalid=true]:border-red-400/70";

export type PackageOption = { slug: string; name: string };

export function BookForm({
  action,
  initialRoom,
  initialInquiry = "remodel",
  initialPackage,
  packages = [],
}: {
  action: Action;
  initialRoom?: string;
  initialInquiry?: string;
  initialPackage?: string;
  packages?: PackageOption[];
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [inquiry, setInquiry] = useState(initialInquiry);
  const smart = inquiry === "smartliving";
  const [attr, setAttr] = useState<Attr>({});
  const [t, setT] = useState("");
  const done = useRef(false);
  useEffect(() => {
    setAttr(readAttr());
    setT(String(Date.now()));
  }, []);
  useEffect(() => {
    if (state?.ok && !done.current) {
      done.current = true;
      // Conversion event for Google Tag Manager, if it's installed.
      (window as unknown as { dataLayer?: unknown[] }).dataLayer?.push({ event: "consultation_requested" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [state?.ok]);

  if (state?.ok) {
    return (
      <div className="rounded-[28px] border border-line p-8 md:p-12">
        <p className="eyebrow">Request received</p>
        <h2 className="display mt-6 text-[clamp(2.2rem,5vw,3.6rem)]">Thank you. We&apos;ll be in touch.</h2>
        <p className="mt-6 max-w-lg text-[16px] leading-relaxed text-white/65">
          Someone from our team will contact you to pick a time for your consultation{site.hours ? ` (${site.hours})` : ""}. There&apos;s nothing else you need to do right now.
        </p>
        {site.phone && (
          <p className="mt-6 text-[16px] text-white/65">
            Prefer to talk now? Call{" "}
            <a href={telHref(site.phone)} className="text-white underline underline-offset-4">
              {site.phone}
            </a>
            .
          </p>
        )}
        <Link href="/" className="mt-10 inline-flex h-12 items-center rounded-full border border-line-strong px-6 text-[15px] transition-colors hover:border-white">
          Back to home
        </Link>
      </div>
    );
  }

  const fe = state?.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-12" noValidate>
      {/* Bot traps and attribution */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Company website
          <input name="company_website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <input type="hidden" name="t" value={t} />
      {ATTR_FIELDS.map((k) => (
        <input key={k} type="hidden" name={k} value={attr[k] ?? ""} />
      ))}
      <input type="hidden" name="landing_path" value={attr.landing_path ?? ""} />
      <input type="hidden" name="referrer" value={attr.referrer ?? ""} />

      <Group n="01" title="What can we help with?">
        <Choices name="inquiry" options={INQUIRY_OPTIONS} defaultValue={inquiry} onChange={setInquiry} />
        <div className="mt-8">
          <p className="mb-3 text-[14px] text-white/60">{inquiry === "remodel" ? "Which space?" : "Any particular space?"}</p>
          <Choices name="room_type" options={ROOM_OPTIONS} defaultValue={initialRoom ?? (inquiry === "assessment" ? "whole_home" : undefined)} key={inquiry} />
        </div>
      </Group>

      {smart && (
        <Group n="01b" title="Your SmartLiving system" sub="All optional. Choose anything you're curious about.">
          <div className="space-y-8">
            <div>
              <p className="mb-3 text-[14px] text-white/60">What would you like to control?</p>
              <Checks name="features" options={SMART_FEATURES.map((f) => ({ v: f.k, l: f.l }))} />
            </div>
            {packages.length > 0 && (
              <div>
                <p className="mb-3 text-[14px] text-white/60">Package you&apos;re interested in</p>
                <Choices name="package" options={[...packages.map((p) => ({ v: p.slug, l: p.name })), { v: "", l: "Not sure" }]} defaultValue={initialPackage} />
              </div>
            )}
            <div>
              <p className="mb-3 text-[14px] text-white/60">Do you already use a platform?</p>
              <Choices name="ecosystem" options={[...ECOSYSTEMS.map((e) => ({ v: e.k, l: e.l })), { v: "none", l: "None yet" }, { v: "unsure", l: "Not sure" }]} />
            </div>
            <Field label="Smart devices you already have" hint="optional">
              <textarea name="existing" rows={2} maxLength={1000} className={`${input} h-auto py-3 leading-relaxed`} placeholder="e.g. a video doorbell, two smart thermostats, smart speakers…" />
            </Field>
          </div>
        </Group>
      )}

      {(smart || inquiry === "assessment") && (
        <div>
          <p className="mb-3 text-[14px] text-white/60">About how old is the home?</p>
          <Choices name="home_age" options={HOME_AGE_OPTIONS} />
        </div>
      )}

      <Group n="02" title="How can we reach you?">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" error={fe.full_name} className="sm:col-span-2">
            <input name="full_name" autoComplete="name" required className={input} aria-invalid={!!fe.full_name} />
          </Field>
          <Field label="Phone" error={fe.phone}>
            <input name="phone" type="tel" inputMode="tel" autoComplete="tel" className={input} aria-invalid={!!fe.phone} />
          </Field>
          <Field label="Email" error={fe.email}>
            <input name="email" type="email" inputMode="email" autoComplete="email" className={input} aria-invalid={!!fe.email} />
          </Field>
          <Field label="Street address" hint="optional" className="sm:col-span-2">
            <input name="address_line1" autoComplete="address-line1" className={input} />
          </Field>
          <Field label="City" hint="optional">
            <input name="city" autoComplete="address-level2" className={input} />
          </Field>
          <Field label="ZIP code">
            <input name="postal_code" inputMode="numeric" autoComplete="postal-code" className={input} />
          </Field>
        </div>
      </Group>

      <Group n="03" title="A little about the project" sub="All optional. It helps us bring the right ideas to your home.">
        <div className="space-y-8">
          <div>
            <p className="mb-3 text-[14px] text-white/60">When would you like to start?</p>
            <Choices name="timeline" options={TIMELINE_OPTIONS} />
          </div>
          <div>
            <p className="mb-3 text-[14px] text-white/60">Rough budget in mind</p>
            <Choices name="budget_range" options={BUDGET_OPTIONS} />
          </div>
          <div>
            <p className="mb-3 text-[14px] text-white/60">Interested in financing options?</p>
            <Choices name="financing_interest" options={FINANCING_OPTIONS} />
          </div>
          <Field label="Anything we should know?" hint="optional">
            <textarea name="message" rows={4} maxLength={4000} className={`${input} h-auto py-3 leading-relaxed`} placeholder="What you'd like to change, what's not working today, ideas you love…" />
          </Field>
        </div>
      </Group>

      <div className="space-y-6 border-t border-line pt-10">
        <label className="flex cursor-pointer items-start gap-3 text-[14px] leading-relaxed text-white/70">
          <input type="checkbox" name="consent" className="mt-1 h-5 w-5 shrink-0 accent-white" aria-invalid={!!fe.consent} />
          <span>
            I agree that {site.name} may contact me by phone, text or email about my project. Message and data rates may apply. Consent isn&apos;t a condition of purchase. See our{" "}
            <Link href="/privacy" className="underline underline-offset-4">
              privacy policy
            </Link>
            .
            {fe.consent && <span className="mt-1 block text-red-300">{fe.consent}</span>}
          </span>
        </label>
        {state?.error && <p role="alert" className="rounded-xl border border-red-400/40 px-4 py-3 text-[14px] text-red-200">{state.error}</p>}
        <button
          type="submit"
          disabled={pending}
          className="group inline-flex h-14 w-full items-center justify-center gap-3 rounded-full bg-white px-8 text-[16px] font-medium text-black transition-transform duration-500 hover:scale-[1.01] disabled:opacity-60 sm:w-auto"
        >
          {pending ? "Sending…" : inquiry === "assessment" ? "Request an assessment" : "Request my consultation"}
          {!pending && <span className="transition-transform duration-500 group-hover:translate-x-1">→</span>}
        </button>
        <p className="text-[13px] text-white/40">{inquiry === "assessment" ? "We\u2019ll call to talk through the assessment and set a time." : "The consultation is free, with no obligation. We\u2019ll call to set a time that works for you."}</p>
      </div>
    </form>
  );
}

function Group({ n, title, sub, children }: { n: string; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-6 w-full">
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/35">{n}</span>
        <span className="mt-2 block text-[22px] tracking-[-0.02em]">{title}</span>
        {sub && <span className="mt-1 block text-[14px] text-white/45">{sub}</span>}
      </legend>
      {children}
    </fieldset>
  );
}

function Field({ label, hint, error, className = "", children }: { label: string; hint?: string; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-2 flex items-baseline justify-between text-[14px] text-white/60">
        {label}
        {hint && <span className="text-[12px] text-white/30">{hint}</span>}
      </span>
      {children}
      {error && <span className="mt-1.5 block text-[13px] text-red-300">{error}</span>}
    </label>
  );
}

function Choices({
  name,
  options,
  defaultValue,
  onChange,
}: {
  name: string;
  options: readonly { v: string; l: string }[];
  defaultValue?: string;
  onChange?: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <label key={o.v} className="cursor-pointer">
          <input type="radio" name={name} value={o.v} defaultChecked={defaultValue === o.v} onChange={onChange ? () => onChange(o.v) : undefined} className="peer sr-only" />
          <span className="inline-flex h-11 items-center rounded-full border border-line-strong px-5 text-[15px] text-white/75 transition-colors hover:border-white/60 peer-checked:border-white peer-checked:bg-white peer-checked:text-black peer-focus-visible:ring-2 peer-focus-visible:ring-white/60">
            {o.l}
          </span>
        </label>
      ))}
    </div>
  );
}

function Checks({ name, options }: { name: string; options: readonly { v: string; l: string }[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <label key={o.v} className="cursor-pointer">
          <input type="checkbox" name={name} value={o.v} className="peer sr-only" />
          <span className="inline-flex h-11 items-center rounded-full border border-line-strong px-5 text-[15px] text-white/75 transition-colors hover:border-white/60 peer-checked:border-white peer-checked:bg-white peer-checked:text-black peer-focus-visible:ring-2 peer-focus-visible:ring-white/60">
            {o.l}
          </span>
        </label>
      ))}
    </div>
  );
}
