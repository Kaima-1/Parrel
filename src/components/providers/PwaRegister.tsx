"use client";
import { useEffect, useRef, useState } from "react";
import { isPhoneView } from "@/lib/deviceMedia";
import { initCache } from "@/lib/cache";

// The phone view: a narrow window or any touch screen. Desktop windows are never affected.
const EDITABLE = 'input, textarea, [contenteditable="true"], [data-selectable]';

const elementOf = (t: EventTarget | null): Element | null =>
  t instanceof Element ? t : t instanceof Node ? t.parentElement : null;

/** Registers the service worker so the site can be installed (production only), and makes the phone view behave like an installed app. */
export default function PwaRegister() {
  const [update, setUpdate] = useState(false);
  const registration = useRef<ServiceWorkerRegistration | null>(null);

  useEffect(() => { initCache(); }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let hadController = !!navigator.serviceWorker.controller;
    const onController = () => {
      // The very first install has no previous controller: that is not an update
      if (hadController) setUpdate(true);
      hadController = true;
    };
    navigator.serviceWorker.addEventListener("controllerchange", onController);
    navigator.serviceWorker.register("/sw.js").then((reg) => {
      registration.current = reg;
      const check = () => { if (reg.waiting && navigator.serviceWorker.controller) setUpdate(true); };
      check();
      reg.addEventListener("updatefound", () => {
        const worker = reg.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "installed" && navigator.serviceWorker.controller) setUpdate(true);
        });
      });
    }).catch(() => {});
    return () => navigator.serviceWorker.removeEventListener("controllerchange", onController);
  }, []);

  const reload = () => {
    const waiting = registration.current?.waiting;
    if (!waiting) { window.location.reload(); return; }
    let done = false;
    const go = () => { if (done) return; done = true; window.location.reload(); };
    navigator.serviceWorker.addEventListener("controllerchange", go, { once: true });
    waiting.postMessage({ type: "SKIP_WAITING" });
    setTimeout(go, 1200);
  };

  useEffect(() => {
    const phone = () => isPhoneView();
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

  if (!update) return null;
  return (
    <div role="status" className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+76px)] z-[900] flex justify-center px-4 md:bottom-6">
      <div className="glass-pop anim-pop flex items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5 shadow-2xl">
        <span className="text-[13px] font-semibold">A new version is ready</span>
        <button type="button" onClick={reload} className="h-8 rounded-full bg-[var(--accent)] px-3.5 text-[13px] font-bold text-white active:scale-95">
          Reload
        </button>
      </div>
    </div>
  );
}
