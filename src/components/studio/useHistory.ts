"use client";

import { useCallback, useRef, useState } from "react";

/**
 * Undo/redo for an immutable value. `commit` records a step; `live` updates
 * continuously (drags, sliders) and `endLive` records the whole gesture once.
 */
export function useHistory<T>(initial: T, limit = 100) {
  const [state, setState] = useState({ past: [] as T[], present: initial, future: [] as T[] });
  const base = useRef<T | null>(null);
  const commit = useCallback((fn: (p: T) => T) => setState((s) => {
    const next = fn(s.present);
    return next === s.present ? s : { past: [...s.past.slice(-limit), s.present], present: next, future: [] };
  }), [limit]);
  const live = useCallback((fn: (p: T) => T) => {
    setState((s) => {
      if (!base.current) base.current = s.present;
      return { ...s, present: fn(s.present) };
    });
  }, []);
  const endLive = useCallback(() => {
    const b = base.current;
    base.current = null;
    if (b) setState((s) => (s.present === b ? s : { past: [...s.past.slice(-limit), b], present: s.present, future: [] }));
  }, [limit]);
  const undo = useCallback(() => setState((s) => (s.past.length ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future] } : s)), []);
  const redo = useCallback(() => setState((s) => (s.future.length ? { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1) } : s)), []);
  /** Replace without history (e.g. after loading a saved version). */
  const reset = useCallback((v: T) => setState({ past: [], present: v, future: [] }), []);
  return { value: state.present, commit, live, endLive, undo, redo, reset, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}
