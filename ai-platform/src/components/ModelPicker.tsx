"use client";

import { useEffect, useSyncExternalStore } from "react";
import { AUTO, onPick, pickedModel, pickModel } from "@/config/models";

export type ModelOption = { id: string; name: string; locked?: boolean };

/** One choice, remembered in this browser and shared by the home page and the app. */
export function ModelPicker({ options }: { options: ModelOption[] }) {
  const picked = useSyncExternalStore(onPick, pickedModel, () => AUTO);
  const value = options.some((o) => o.id === picked && !o.locked) ? picked : AUTO;
  // Don't keep sending a model this plan can't use.
  useEffect(() => {
    if (value !== picked) pickModel(value);
  }, [value, picked]);
  return (
    <span className="picker">
      <select aria-label="AI model" value={value} onChange={(e) => pickModel(e.target.value)}>
        <option value={AUTO}>Best AI for the job</option>
        {options.map((o) => (
          <option key={o.id} value={o.id} disabled={o.locked}>
            {o.name}
            {o.locked ? " (Pro and Business)" : ""}
          </option>
        ))}
      </select>
      <svg width="10" height="6" viewBox="0 0 10 6" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
        <path d="m1 1 4 4 4-4" />
      </svg>
    </span>
  );
}
