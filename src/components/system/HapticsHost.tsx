"use client";

import { useEffect } from "react";
import { haptics, lastHapticAt } from "@/lib/haptics";

const TARGETS = "button, a[href], [role='button'], [role='tab'], [role='option'], [role='menuitem'], [role='switch'], [role='checkbox'], [role='radio'], summary, label[for], input[type='checkbox'], input[type='radio'], input[type='range'], [data-haptic]";
const FEELS: Record<string, () => void> = { tap: haptics.tap, select: haptics.select, toggle: haptics.toggle, success: haptics.success, warning: haptics.warning, like: haptics.like };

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
  return null;
}
