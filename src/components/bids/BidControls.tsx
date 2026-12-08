"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { BidResult } from "@/app/app/bids/actions";

type Act = () => Promise<BidResult>;

export function InviteResponse({ accept, decline }: { accept: Act; decline: Act }) {
  const router = useRouter();
  const [pending, go] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const run = (f: Act, confirmText?: string) => {
    if (confirmText && !confirm(confirmText)) return;
    go(async () => {
      const r = await f();
      if (!r.ok) setErr(r.error);
      else router.refresh();
    });
  };
  return (
    <div className="rounded-[22px] border border-white/30 p-6">
      <p className="text-[17px]">You&apos;re invited to bid on this project.</p>
      <p className="mt-1 text-[14px] text-white/55">Agree to bid to see the address and submit your price. You can also submit a quote directly below.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button disabled={pending} onClick={() => run(accept)} className="h-11 rounded-full bg-white px-6 text-[13.5px] font-medium text-black disabled:opacity-40">
          Agree to bid
        </button>
        <button disabled={pending} onClick={() => run(decline, "Decline this bid request?")} className="h-11 rounded-full border border-line-strong px-6 text-[13.5px] text-white/80 disabled:opacity-40">
          Decline
        </button>
      </div>
      {err && <p className="mt-3 text-[13px] text-red-300">{err}</p>}
    </div>
  );
}

export function WithdrawButton({ withdraw }: { withdraw: Act }) {
  const router = useRouter();
  const [pending, go] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <button
        disabled={pending}
        onClick={() =>
          confirm("Withdraw your quote? You can submit a new one while the request is open.") &&
          go(async () => {
            const r = await withdraw();
            if (!r.ok) setErr(r.error);
            else router.refresh();
          })
        }
        className="text-[13px] text-white/45 hover:text-red-200"
      >
        Withdraw quote
      </button>
      {err && <p className="mt-2 text-[13px] text-red-300">{err}</p>}
    </>
  );
}
