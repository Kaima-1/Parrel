"use client";
import { useEffect } from "react";

// The phone view: a narrow window or any touch screen. Desktop windows are never affected.
const PHONE_VIEW = "(max-width: 767px), (pointer: coarse)";
const EDITABLE = 'input, textarea, [contenteditable="true"], [data-selectable]';

const elementOf = (t: EventTarget | null): Element | null =>
  t instanceof Element ? t : t instanceof Node ? t.parentElement : null;

/** Registers the service worker so the site can be installed (production only), and makes the phone view behave like an installed app. */
export default function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  useEffect(() => {
    const phone = () => window.matchMedia(PHONE_VIEW).matches;
    const editable = (e: Event) => !!elementOf(e.target)?.closest(EDITABLE);

    // iPhones ignore the viewport zoom lock, so pinch zoom is cancelled here
    const noPinch = (e: Event) => { if (phone()) e.preventDefault(); };
    // No text selection and no browser pop up menu on long press, except in text fields
    const noSelect = (e: Event) => { if (phone() && !editable(e)) e.preventDefault(); };

    const pinch = ["gesturestart", "gesturechange", "gestureend"] as const;
    pinch.forEach((t) => document.addEventListener(t, noPinch, { passive: false }));
    document.addEventListener("selectstart", noSelect);
    document.addEventListener("contextmenu", noSelect);
    return () => {
      pinch.forEach((t) => document.removeEventListener(t, noPinch));
      document.removeEventListener("selectstart", noSelect);
      document.removeEventListener("contextmenu", noSelect);
    };
  }, []);

  return null;
}
