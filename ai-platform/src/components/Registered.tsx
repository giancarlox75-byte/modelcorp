"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";

/** Counts a completed registration once, then cleans the address so a reload doesn't count again. */
export function Registered({ plan }: { plan: string }) {
  useEffect(() => {
    if (!location.search.includes("welcome")) return;
    history.replaceState(null, "", "/account");
    track("registration_complete", { plan });
  }, [plan]);
  return null;
}
