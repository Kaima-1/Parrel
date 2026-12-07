"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * One undo and redo for everything done in an editor: looks, crop, words and drawing alike.
 * Give it the whole edit as one value (memoised) and a way to put such a value back. Changes that arrive close together
 * (a finger drawing one line, a slider being dragged) become a single step.
 *
 * The snapshot is only turned into a string after the gesture has settled. Dragging a word around used to stringify
 * every stroke on every frame, which is what made moving things slower after a long editing session.
 */
export function useEditHistory<T>(snapshot: T, apply: (s: T) => void, settleMs = 380) {
  const latest = useRef(snapshot);
  const last = useRef(snapshot);
  const committed = useRef(JSON.stringify(snapshot));
  const past = useRef<string[]>([]);
  const future = useRef<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  const suppress = useRef(false);
  const [, bump] = useState(0);
  const applyRef = useRef(apply);
  applyRef.current = apply;
  latest.current = snapshot;

  // A new snapshot identity means something changed. Only serialise once the changes stop.
  useEffect(() => {
    if (snapshot === last.current) return;
    last.current = snapshot;
    if (suppress.current) { suppress.current = false; return; }
    dirty.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      const key = JSON.stringify(latest.current);
      if (key === committed.current) { dirty.current = false; bump((n) => n + 1); return; }
      past.current.push(committed.current);
      if (past.current.length > 60) past.current.shift();
      committed.current = key;
      future.current = [];
      dirty.current = false;
      bump((n) => n + 1);
    }, settleMs);
  });

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // Anything still waiting to settle becomes a step first, so Undo never skips the last thing you did
  const flush = () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const key = JSON.stringify(latest.current);
    if (key !== committed.current) {
      past.current.push(committed.current);
      committed.current = key;
      future.current = [];
    }
    dirty.current = false;
  };

  const undo = useCallback(() => {
    flush();
    const prev = past.current.pop();
    if (prev === undefined) return;
    future.current.push(committed.current);
    committed.current = prev;
    suppress.current = true;
    applyRef.current(JSON.parse(prev));
    bump((n) => n + 1);
  }, []);
  const redo = useCallback(() => {
    flush();
    const next = future.current.pop();
    if (next === undefined) return;
    past.current.push(committed.current);
    committed.current = next;
    suppress.current = true;
    applyRef.current(JSON.parse(next));
    bump((n) => n + 1);
  }, []);
  const clear = useCallback(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    past.current = [];
    future.current = [];
    committed.current = JSON.stringify(latest.current);
    dirty.current = false;
    bump((n) => n + 1);
  }, []);

  return { undo, redo, clear, canUndo: past.current.length > 0 || dirty.current, canRedo: future.current.length > 0 };
}
