"use client";

import { useEffect } from "react";

/** Opens a page at its top. Next stays scrolled down after a form at the bottom of one page leads to another. */
export function Top() {
  // Braces, because newer browsers return a promise here and React would take it for a clean-up function.
  useEffect(() => {
    scrollTo(0, 0);
  }, []);
  return null;
}
