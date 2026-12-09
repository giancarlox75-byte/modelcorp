"use client";

import Link from "next/link";
import { useState } from "react";
import type { JobState } from "@/app/app/jobsite/actions";
import { ActionForm, Label, SiteUpload, inputCls } from "@/components/jobsite/kit";
import { BUDGET_OPTIONS, HOME_AGE_OPTIONS, INQUIRY_OPTIONS, ROOM_OPTIONS, TIMELINE_OPTIONS } from "@/lib/leadOptions";
import { ECOSYSTEMS, SMART_FEATURES } from "@/lib/modernization";
import { site } from "@/lib/site";

const chip =
  "inline-flex h-9 items-center rounded-full border border-white/15 px-3.5 text-[13px] text-white/70 transition-colors peer-checked:border-white peer-checked:bg-white peer-checked:text-black peer-focus-visible:ring-2 peer-focus-visible:ring-white/50";

function Chips({ name, options, type = "checkbox", value, onChange }: { name: string; options: readonly { v: string; l: string }[]; type?: "checkbox" | "radio"; value?: string; onChange?: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <label key={o.v} className="cursor-pointer">
          <input type={type} name={name} value={o.v} defaultChecked={value === o.v} onChange={onChange ? () => onChange(o.v) : undefined} className="peer sr-only" />
          <span className={chip}>{o.l}</span>
        </label>
      ))}
    </div>
  );
}

export function RequestServiceForm({
  userId,
  initialInquiry,
  categories,
  packages,
  hasPhone,
  action,
}: {
  userId: string;
  initialInquiry: string;
  categories: { key: string; label: string }[];
  packages: { slug: string; name: string }[];
  hasPhone: boolean;
  action: (s: JobState, f: FormData) => Promise<JobState>;
}) {
  const [inquiry, setInquiry] = useState(initialInquiry);
  const [features, setFeatures] = useState<string[]>([]);
  const [sent, setSent] = useState(false);
  const smart = inquiry === "smartliving";

  if (sent)
    return (
      <div className="rounded-3xl border border-line p-8">
        <p className="eyebrow">Request received</p>
        <h2 className="mt-4 text-[28px] tracking-[-0.03em]">Thank you. We&apos;ll be in touch.</h2>
        <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/60">Someone from our team will contact you to talk it through and schedule a consultation.</p>
        <Link href="/app" className="mt-6 inline-flex h-11 items-center rounded-full border border-line-strong px-5 text-[14px] hover:border-white">
          Back to overview
        </Link>
      </div>
    );

  return (
    <ActionForm action={action} submit="Send request" onDone={() => setSent(true)} className="space-y-8">
      <section>
        <Label>What can we help with?</Label>
        <Chips name="inquiry" type="radio" options={INQUIRY_OPTIONS} value={inquiry} onChange={setInquiry} />
      </section>

      {categories.length > 0 && (
        <section>
          <Label hint="choose any">Services you&apos;re interested in</Label>
          <Chips name="service_categories" options={categories.map((c) => ({ v: c.key, l: c.label }))} />
        </section>
      )}

      {smart && (
        <section className="space-y-6 rounded-2xl border border-line p-5">
          <div>
            <Label>What would you like to control?</Label>
            <div className="flex flex-wrap gap-1.5">
              {SMART_FEATURES.map((f) => (
                <label key={f.k} className="cursor-pointer">
                  <input
                    type="checkbox"
                    name="features"
                    value={f.k}
                    onChange={(e) => setFeatures((x) => (e.target.checked ? [...x, f.k] : x.filter((y) => y !== f.k)))}
                    className="peer sr-only"
                  />
                  <span className={chip}>{f.l}</span>
                </label>
              ))}
            </div>
          </div>
          {features.includes("control_panel") && (
            <label className="block">
              <Label hint="optional">Wall control panel: where would you like it, and what should it control?</Label>
              <textarea name="panel_notes" rows={2} maxLength={1000} className={inputCls} placeholder="e.g. Kitchen wall by the back door; lights, thermostat and front door camera" />
            </label>
          )}
          {packages.length > 0 && (
            <div>
              <Label>Package you&apos;re interested in</Label>
              <Chips name="package" type="radio" options={[...packages.map((p) => ({ v: p.slug, l: p.name })), { v: "", l: "Not sure" }]} />
            </div>
          )}
          <div>
            <Label>Platform you use now</Label>
            <Chips name="ecosystem" type="radio" options={[...ECOSYSTEMS.map((e) => ({ v: e.k, l: e.l })), { v: "none", l: "None yet" }, { v: "unsure", l: "Not sure" }]} />
          </div>
          <label className="block">
            <Label hint="optional">Smart devices or systems you already have</Label>
            <textarea name="existing" rows={2} maxLength={1000} className={inputCls} placeholder="e.g. Ring doorbell, Nest thermostat, Wi-Fi mesh system" />
          </label>
        </section>
      )}

      <section className="grid gap-6 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label>Which part of the home?</Label>
          <Chips name="room_type" type="radio" options={ROOM_OPTIONS} value={inquiry === "assessment" ? "whole_home" : undefined} key={inquiry} />
        </div>
        <div className="sm:col-span-2">
          <Label>About how old is the home?</Label>
          <Chips name="home_age" type="radio" options={HOME_AGE_OPTIONS} />
        </div>
        <div className="sm:col-span-2">
          <Label>When would you like to start?</Label>
          <Chips name="timeline" type="radio" options={TIMELINE_OPTIONS} />
        </div>
        <div className="sm:col-span-2">
          <Label>Rough budget</Label>
          <Chips name="budget_range" type="radio" options={BUDGET_OPTIONS} />
        </div>
      </section>

      <section>
        <Label hint="optional, up to 12">Photos of the spaces or equipment</Label>
        <SiteUpload projectId="" userId={userId} folder={`inquiries/${userId}`} name="photos" max={12} label="Add photos" />
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {!hasPhone && (
          <label>
            <Label>Phone</Label>
            <input name="phone" type="tel" autoComplete="tel" maxLength={40} className={inputCls} />
          </label>
        )}
        <label className={hasPhone ? "sm:col-span-2" : ""}>
          <Label hint="optional">Street address</Label>
          <input name="address_line1" autoComplete="address-line1" maxLength={200} className={inputCls} />
        </label>
        <label>
          <Label hint="optional">City</Label>
          <input name="city" autoComplete="address-level2" maxLength={120} className={inputCls} />
        </label>
        <label>
          <Label hint="optional">ZIP code</Label>
          <input name="postal_code" inputMode="numeric" maxLength={20} className={inputCls} />
        </label>
        <label className="sm:col-span-2">
          <Label hint="optional">Anything else?</Label>
          <textarea name="message" rows={3} maxLength={3000} className={inputCls} placeholder="What you'd like to change, what isn't working today…" />
        </label>
      </section>

      <label className="flex items-start gap-3 text-[13.5px] leading-relaxed text-white/65">
        <input type="checkbox" name="consent" className="mt-1 h-4 w-4 accent-white" />
        I agree that {site.name} may contact me by phone, text or email about this request.
      </label>
    </ActionForm>
  );
}
