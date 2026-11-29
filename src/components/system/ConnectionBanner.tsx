"use client";
import { useEffect, useState } from "react";

/** Tells people when the phone has lost its connection, and when it is back. A weak network is normal, so this explains why things are slow. */
export default function ConnectionBanner() {
  const [state, setState] = useState<"online" | "offline" | "back">("online");

  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) setState("offline");
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = () => { clearTimeout(timer); setState("offline"); };
    const on = () => { setState("back"); clearTimeout(timer); timer = setTimeout(() => setState("online"), 2500); };
    window.addEventListener("offline", off);
    window.addEventListener("online", on);
    return () => { window.removeEventListener("offline", off); window.removeEventListener("online", on); clearTimeout(timer); };
  }, []);

  if (state === "online") return null;
  return (
    <div role="status" aria-live="polite"
      className={`fixed left-0 right-0 z-[300] text-center text-xs font-bold py-1.5 pointer-events-none ${state === "offline" ? "bg-gray-900 text-white" : "bg-green-600 text-white"}`}
      style={{ top: 0, paddingTop: "max(0.375rem, env(safe-area-inset-top, 0px))" }}>
      {state === "offline" ? "You are offline. Some things may not load or send until you reconnect." : "Back online"}
    </div>
  );
}
