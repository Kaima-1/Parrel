"use client";

import { useEffect } from "react";
import { haptics, lastHapticAt, needsIosSwitch } from "@/lib/haptics";
import { attachIosTick, hasIosTick, TICK_MARK } from "@/lib/iosTick";

const TARGETS = "button, a[href], [role='button'], [role='tab'], [role='option'], [role='menuitem'], [role='switch'], [role='checkbox'], [role='radio'], summary, label[for], input[type='checkbox'], input[type='radio'], input[type='range'], [data-haptic]";
const FEELS: Record<string, () => void> = { tap: haptics.tap, select: haptics.select, toggle: haptics.toggle, success: haptics.success, warning: haptics.warning, like: haptics.like };

/** The tap targets that get an iPhone switch laid over them, so they tick without script */
const TICK_TARGETS = "button, [role='button'], [role='tab'], [role='option'], [role='menuitem'], [data-haptic]";

/**
 * One listener gives every button, link, tab, switch and option in the app a haptic tick, so no screen is silent.
 * Places that already fire their own feeling (like, success, long press) keep it: this only adds a tick when
 * nothing fired during the tap. Opt out with data-no-haptic, or pick the feeling with data-haptic="select|toggle|success|warning|like".
 * Runs on click, which is the moment iPhone allows its tick.
 */
export default function HapticsHost() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      const el = t?.closest?.(TARGETS) as HTMLElement | null;
      if (!el || el.closest("[data-no-haptic]")) return;
      if ((el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") return;
      // The component's own handler already ran (it sits lower in the tree) and gave its own feeling
      if (Date.now() - lastHapticAt() < 60) return;
      const forced = el.getAttribute("data-haptic");
      if (forced && FEELS[forced]) return FEELS[forced]();
      const role = el.getAttribute("role");
      if (role === "switch" || role === "checkbox" || role === "radio" || el.matches("input[type='checkbox'], input[type='radio']")) return haptics.toggle();
      if (role === "tab" || role === "option") return haptics.select();
      haptics.tap();
    };
    document.addEventListener("click", onClick, { passive: true });
    return () => document.removeEventListener("click", onClick);
  }, []);

  // iPhone only plays its tick for a finger on a real switch, so a switch is kept under every tap target.
  // Pages render targets all the time, so every element that arrives gets one too.
  useEffect(() => {
    if (!needsIosSwitch() || typeof document === "undefined") return;
    const cover = (root: ParentNode) => {
      if (root instanceof HTMLElement && root.matches(TICK_TARGETS)) attachIosTick(root);
      root.querySelectorAll?.(TICK_TARGETS).forEach((el) => attachIosTick(el as HTMLElement));
    };
    cover(document);

    const observer = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type !== "childList") continue;
        r.addedNodes.forEach((n) => { if (n instanceof HTMLElement) cover(n); });
        // React re-rendering the inside of an element can drop the switch: put it back
        let dropped = false;
        r.removedNodes.forEach((n) => {
          if (n instanceof HTMLElement && (n.hasAttribute(TICK_MARK) || !!n.querySelector(`[${TICK_MARK}]`))) dropped = true;
        });
        if (!dropped) continue;
        const host = (r.target as HTMLElement | null)?.closest?.(`${TICK_TARGETS}, [data-ios-tick-host]`) as HTMLElement | null;
        if (host && !hasIosTick(host)) attachIosTick(host);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return null;
}
