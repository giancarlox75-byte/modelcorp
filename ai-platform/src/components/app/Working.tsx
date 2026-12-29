"use client";

import { useEffect, useState } from "react";

/** One line under the conversation: what is happening now, and for how long. */
export function Working({ on, children }: { on: boolean; children: string }) {
  const [s, setS] = useState(0);
  useEffect(() => {
    if (!on) return;
    setS(0);
    const t = setInterval(() => setS((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [on]);
  return (
    <div className="working-row">
      {on && (
        <span className="pulse" aria-hidden>
          <i />
          <i />
          <i />
          <i />
        </span>
      )}
      <p className="working" role="status">
        {children}
      </p>
      {on && s > 1 && <span aria-hidden>{s}s</span>}
    </div>
  );
}
