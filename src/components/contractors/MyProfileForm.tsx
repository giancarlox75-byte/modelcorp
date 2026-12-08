"use client";

import { applyAsContractor, updateMyContractor } from "@/app/app/contractors/manage";
import { TRADES, TRADE_LABEL } from "@/lib/finance/types";
import { ActionForm, Label, inputCls } from "@/components/jobsite/kit";

type Biz = {
  business_name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  trades: string[];
  service_areas: string[];
  license_number: string | null;
  license_state: string | null;
  insurance_carrier: string | null;
  insurance_expires_on: string | null;
  status: string;
};

/** The contractor's own profile. Verified license and insurance details are read-only here. */
export function MyProfileForm({ biz, defaults }: { biz: Biz | null; defaults: { name: string; email: string } }) {
  const locked = biz?.status === "verified";
  return (
    <ActionForm action={biz ? updateMyContractor : applyAsContractor} submit={biz ? "Save profile" : "Submit for review"} successText={biz ? "Saved." : undefined}>
      {!biz && (
        <label className="block">
          <Label>Company name</Label>
          <input name="business_name" required maxLength={160} className={inputCls} />
        </label>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <Label>Contact person</Label>
          <input name="contact_name" maxLength={120} defaultValue={biz?.contact_name ?? defaults.name} className={inputCls} />
        </label>
        <label className="block">
          <Label>Phone</Label>
          <input name="phone" type="tel" maxLength={40} defaultValue={biz?.phone ?? ""} className={inputCls} />
        </label>
        <label className="block">
          <Label>Email</Label>
          <input name="email" type="email" maxLength={200} defaultValue={biz?.email ?? defaults.email} className={inputCls} />
        </label>
        <label className="block">
          <Label>Business address</Label>
          <input name="address" maxLength={300} defaultValue={biz?.address ?? ""} className={inputCls} />
        </label>
      </div>
      <fieldset>
        <Label>Trades</Label>
        <div className="flex flex-wrap gap-2">
          {TRADES.map((t) => (
            <label key={t} className="flex cursor-pointer items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 text-[13px] has-[:checked]:border-white has-[:checked]:bg-white has-[:checked]:text-black">
              <input type="checkbox" name="trades" value={t} defaultChecked={biz?.trades.includes(t)} className="sr-only" />
              {TRADE_LABEL[t]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <Label hint="cities or ZIP codes, comma-separated">Service areas</Label>
        <input name="service_areas" maxLength={1000} defaultValue={(biz?.service_areas ?? []).join(", ")} className={inputCls} />
      </label>
      {locked ? (
        <div className="rounded-xl border border-white/10 p-4 text-[13.5px] text-white/60">
          <p>
            License {biz?.license_number ?? "—"} {biz?.license_state ? `(${biz.license_state})` : ""} · Insurance {biz?.insurance_carrier ?? "—"}
            {biz?.insurance_expires_on ? `, expires ${biz.insurance_expires_on}` : ""}
          </p>
          <p className="mt-1 text-white/40">Verified by Model Corp. To change these, upload the new document below.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <Label>License number</Label>
            <input name="license_number" maxLength={80} defaultValue={biz?.license_number ?? ""} className={inputCls} />
          </label>
          <label className="block">
            <Label>License state</Label>
            <input name="license_state" maxLength={40} defaultValue={biz?.license_state ?? ""} className={inputCls} />
          </label>
          <label className="block">
            <Label>Insurance carrier</Label>
            <input name="insurance_carrier" maxLength={120} defaultValue={biz?.insurance_carrier ?? ""} className={inputCls} />
          </label>
          <label className="block">
            <Label>Insurance expires</Label>
            <input type="date" name="insurance_expires_on" defaultValue={biz?.insurance_expires_on ?? ""} className={`${inputCls} [color-scheme:dark]`} />
          </label>
        </div>
      )}
    </ActionForm>
  );
}
