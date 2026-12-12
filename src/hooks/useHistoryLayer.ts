"use client";

import { useEffect, useRef } from "react";
import { isPhone } from "@/lib/deviceMedia";

/**
 * Makes a phone full screen layer (notifications, chat details) behave like its own page:
 * opening it adds a history step, so the back button or swipe back closes only the layer and
 * returns to where the person was, instead of jumping to an unrelated page.
 * Closing it with its own close button removes that step again.
 */
export function useHistoryLayer(open: boolean, onClose: () => void, everywhere = false) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const pushed = useRef(false);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    if (!everywhere && !isPhone()) return;
    const marker = { parrelLayer: Math.random().toString(36).slice(2) };
    window.history.pushState({ ...(window.history.state || {}), ...marker }, "");
    pushed.current = true;
    let closedByBack = false;
    const onPop = () => { closedByBack = true; pushed.current = false; closeRef.current(); };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      // Closed from inside the layer: take our history step back off
      if (!closedByBack && pushed.current && window.history.state?.parrelLayer === marker.parrelLayer) {
        pushed.current = false;
        window.history.back();
      }
    };
  }, [open]);
}
