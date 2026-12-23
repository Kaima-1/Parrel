"use client";

import { useCallback, useRef, useState } from "react";
import { haptics } from "@/lib/haptics";
import { attachIosTick, fromIosTick } from "@/lib/iosTick";

interface Options {
  onLongPress: () => void;
  ms?: number;
}

// An iPad that asks for the desktop site reports a fine pointer, so the last real touch is remembered as well
let lastTouchAt = 0;
const isCoarse = () => typeof window !== "undefined" && (window.matchMedia("(pointer: coarse)").matches || Date.now() - lastTouchAt < 1500);

/**
 * Press and hold for phones. While a finger is down the whole page is marked as "pressing" so the browser
 * cannot start its own text selection, magnifier or context menu. The selectstart and contextmenu events
 * are also blocked on the pressed element, which is what iOS Safari and Android Chrome actually obey.
 */
export function useLongPress({ onLongPress, ms = 450 }: Options) {
  const timer = useRef<any>(null);
  const visual = useRef<any>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const cleanup = useRef<(() => void) | null>(null);
  const callback = useRef(onLongPress);
  callback.current = onLongPress;
  const [pressing, setPressing] = useState(false);

  const root = () => document.documentElement;

  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    clearTimeout(visual.current);
    setPressing(false);
    start.current = null;
    root().classList.remove("is-pressing");
  }, []);

  // Attach the native listeners that stop selection and the browser menu
  const ref = useCallback((el: HTMLElement | null) => {
    cleanup.current?.();
    cleanup.current = null;
    if (!el) return;
    const block = (e: Event) => { if (isCoarse()) e.preventDefault(); };
    el.addEventListener("selectstart", block);
    el.addEventListener("contextmenu", block);
    el.addEventListener("dragstart", block);
    // The phone needs a real switch under the finger for the hold to tick on iOS 26.5 and newer
    attachIosTick(el, true);
    cleanup.current = () => {
      el.removeEventListener("selectstart", block);
      el.removeEventListener("contextmenu", block);
      el.removeEventListener("dragstart", block);
    };
  }, []);

  const bind = {
    ref,
    onPointerDown: (e: React.PointerEvent) => {
      // React events from a portaled menu bubble through this component too.
      if (!e.currentTarget.contains(e.target as Node)) return;
      fired.current = false;
      if (e.pointerType === "mouse") return;
      lastTouchAt = Date.now();
      start.current = { x: e.clientX, y: e.clientY };
      fired.current = false;
      root().classList.add("is-pressing");
      // The squeeze animation starts a moment later so a quick tap never moves the thing being tapped
      visual.current = setTimeout(() => setPressing(true), 170);
      timer.current = setTimeout(() => {
        fired.current = true;
        setPressing(false);
        window.getSelection()?.removeAllRanges();
        haptics.longPress();
        callback.current();
      }, ms);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    // A long press must not also open the link or media underneath it. The tap still reaches the hidden
    // switch, so the system can play its tick, but nothing else on the page hears the click.
    onClickCapture: (e: React.MouseEvent) => {
      if (!e.currentTarget.contains(e.target as Node)) return;
      if (fired.current) {
        fired.current = false;
        if (!fromIosTick(e.target)) e.preventDefault();
        e.stopPropagation();
      }
    },
  };

  return { pressing, bind };
}
