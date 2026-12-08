"use client";

import { useTransition } from "react";
import { markNotificationsRead } from "@/app/app/jobsite/actions";

export function MarkAllRead() {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(() => markNotificationsRead())} className="h-10 rounded-full border border-white/20 px-4 text-[13.5px] hover:border-white/60 disabled:opacity-50">
      Mark all read
    </button>
  );
}
