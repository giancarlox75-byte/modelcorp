"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";

/** Counts a completed registration once per browser session. */
export function Registered() {
  useEffect(() => {
    if (sessionStorage.getItem("registered")) return;
    sessionStorage.setItem("registered", "1");
    track("registration_complete", { plan: "starter" });
  }, []);
  return null;
}
