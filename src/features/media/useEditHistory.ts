"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/**
 * One undo and redo for everything done in an editor: looks, crop, words and drawing alike.
 * Give it the whole edit as one value (memoised) and a way to put such a value back. Changes that arrive close together
 * (a finger drawing one line, a slider being dragged) become a single step.
 */
export function useEditHistory<T>(snapshot: T, apply: (s: T) => void, settleMs = 380) {
  // The caller keeps the snapshot object the same until something really changes, so this only runs then
  const key = useMemo(() => JSON.stringify(snapshot), [snapshot]);
  const past = useRef<string[]>([]);
  const future = useRef<string[]>([]);
  const current = useRef(key);
  const committed = useRef(key);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [, bump] = useState(0);
  const applyRef = useRef(apply);
  applyRef.current = apply;

  useEffect(() => {
    if (key === current.current) return;
    // A change made by undo or redo itself is already accounted for
    current.current = key;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (committed.current !== current.current) {
        past.current.push(committed.current);
        if (past.current.length > 60) past.current.shift();
        committed.current = current.current;
        future.current = [];
        bump((n) => n + 1);
      }
    }, settleMs);
  }, [key, settleMs]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // Anything still waiting to settle becomes a step first, so Undo never skips the last thing you did
  const flush = () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (committed.current !== current.current) { past.current.push(committed.current); committed.current = current.current; future.current = []; }
  };

  const undo = useCallback(() => {
    flush();
    const prev = past.current.pop();
    if (prev === undefined) return;
    future.current.push(committed.current);
    committed.current = prev; current.current = prev;
    applyRef.current(JSON.parse(prev));
    bump((n) => n + 1);
  }, []);
  const redo = useCallback(() => {
    flush();
    const next = future.current.pop();
    if (next === undefined) return;
    past.current.push(committed.current);
    committed.current = next; current.current = next;
    applyRef.current(JSON.parse(next));
    bump((n) => n + 1);
  }, []);
  const clear = useCallback(() => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } past.current = []; future.current = []; committed.current = current.current; bump((n) => n + 1); }, []);

  const pending = committed.current !== key;
  return { undo, redo, clear, canUndo: past.current.length > 0 || pending, canRedo: future.current.length > 0 };
}
