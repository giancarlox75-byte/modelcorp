"use client";

import { useEffect, useState } from "react";

const PROMPTS = [
  "Make this bathroom modern luxury.",
  "Replace the bathtub with a walk-in shower.",
  "Add a double vanity. Keep the plumbing where it is.",
  "Marble floors, black fixtures, gold accents.",
  "What would a $20,000 version look like?",
  "Show me three different directions.",
];

/** Types example requests the assistant understands. These are prompts, not results. */
export function PromptTicker() {
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  const [del, setDel] = useState(false);

  useEffect(() => {
    const full = PROMPTS[i];
    const t = setTimeout(
      () => {
        if (!del && n < full.length) setN(n + 1);
        else if (!del && n === full.length) setDel(true);
        else if (del && n > 0) setN(n - 1);
        else {
          setDel(false);
          setI((i + 1) % PROMPTS.length);
        }
      },
      !del && n === full.length ? 2200 : del ? 18 : 42
    );
    return () => clearTimeout(t);
  }, [i, n, del]);

  return (
    <div className="flex min-h-[2.4em] items-start text-[clamp(1.6rem,3.6vw,3.2rem)] leading-[1.15] tracking-[-0.03em]">
      <span className="mr-4 mt-[0.35em] font-mono text-sm text-mute">›</span>
      <span>
        {PROMPTS[i].slice(0, n)}
        <span className="caret ml-0.5 inline-block h-[0.9em] w-[3px] translate-y-[0.1em] bg-white" />
      </span>
    </div>
  );
}
