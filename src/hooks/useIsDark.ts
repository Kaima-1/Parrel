"use client";
import { useSyncExternalStore } from "react";

// True while the app is in dark mode. Follows the theme switch and the phone's own setting live.
const subscribe = (cb: () => void) => {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", cb);
  return () => { mo.disconnect(); mq.removeEventListener("change", cb); };
};
const snapshot = () => {
  const cl = document.documentElement.classList;
  if (cl.contains("dark")) return true;
  if (cl.contains("light")) return false;
  // Between theme repaints neither class is set: the saved choice (or the phone's setting) decides
  try {
    const saved = localStorage.getItem("ui-theme") || "system";
    if (saved === "dark") return true;
    if (saved === "light") return false;
  } catch { /* storage blocked */ }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
};
export function useIsDark() {
  return useSyncExternalStore(subscribe, snapshot, () => true);
}
