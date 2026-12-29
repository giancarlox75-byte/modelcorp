"use client";

import { usePathname } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import { hues, picture, type IconName } from "./Icon";

/** Gives each part of the app its own colour, and puts its icon beside the page's title. */
export function Section({ children }: { children: ReactNode }) {
  const name = usePathname().split("/")[2] as IconName | undefined;
  const hue = name && hues[name];
  return (
    <div className="section" data-section={hue ? name : undefined} style={hue ? ({ "--hue": hue, "--pic": picture(name) } as CSSProperties) : undefined}>
      {children}
    </div>
  );
}
