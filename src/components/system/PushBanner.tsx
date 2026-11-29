"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { haptic } from "@/lib/haptics";

type Alert = { id: number; title: string; body: string; url: string };

/** Pop-up banner for alerts that arrive while the app is open. The service worker (public/push-handler.js) sends them here. */
export default function PushBanner() {
  const router = useRouter();
  const [alert, setAlert] = useState<Alert | null>(null);
  const [shown, setShown] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startY = useRef<number | null>(null);

  const close = () => {
    setShown(false);
    if (timer.current) clearTimeout(timer.current);
    setTimeout(() => setAlert(null), 250);
  };

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (e: MessageEvent) => {
      const d = e.data;
      if (!d || d.type !== "parrel:push") return;
      // Already looking at the thing the alert is about
      const here = location.pathname + location.search;
      if (d.url && (here === d.url || (d.url.startsWith("/chat") && here.startsWith("/chat") && location.search === new URL(d.url, location.origin).search))) return;
      setAlert({ id: Date.now(), title: String(d.title || "Parrel"), body: String(d.body || ""), url: String(d.url || "/") });
      requestAnimationFrame(() => setShown(true));
      haptic(12);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(close, 5000);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, []);

  if (!alert) return null;
  return (
    <div
      className="fixed inset-x-0 top-0 z-[1000] flex justify-center px-3 pointer-events-none"
      style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 8px)" }}
    >
      <button
        key={alert.id}
        onClick={() => { close(); router.push(alert.url); }}
        onTouchStart={(e) => { startY.current = e.touches[0].clientY; }}
        onTouchEnd={(e) => { if (startY.current !== null && startY.current - e.changedTouches[0].clientY > 24) close(); startY.current = null; }}
        className={`pointer-events-auto w-full max-w-md text-left rounded-2xl border border-black/10 dark:border-white/10 bg-white/90 dark:bg-[#0b0b2e]/90 backdrop-blur-xl shadow-xl px-4 py-3 transition-all duration-250 ${shown ? "translate-y-0 opacity-100" : "-translate-y-6 opacity-0"}`}
      >
        <p className="text-sm font-semibold text-[#5a001e] dark:text-white truncate">{alert.title}</p>
        {alert.body && <p className="text-sm text-gray-700 dark:text-gray-300 line-clamp-2">{alert.body}</p>}
      </button>
    </div>
  );
}
