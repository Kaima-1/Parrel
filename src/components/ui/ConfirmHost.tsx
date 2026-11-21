"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ConfirmRequest, registerConfirmHost } from "@/lib/confirm";
import { haptics } from "@/lib/haptics";

/** One popup for every "are you sure?" in the app. Mounted once in the root layout. */
export default function ConfirmHost() {
  const [req, setReq] = useState<ConfirmRequest | null>(null);

  useEffect(() => {
    registerConfirmHost((r) => { haptics.warning(); setReq(r); });
    return () => registerConfirmHost(null);
  }, []);

  useEffect(() => {
    if (!req) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") answer(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [req]);

  const answer = (ok: boolean) => {
    if (!req) return;
    req.resolve(ok);
    setReq(null);
  };

  if (!req) return null;
  return createPortal(
    <div className="fixed inset-0 z-[500] flex items-end md:items-center justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" role="alertdialog" aria-modal="true" aria-label={req.title}>
      <div onClick={() => answer(false)} className="absolute inset-0 scrim anim-fade" />
      <div className="relative w-full max-w-[360px] anim-pop" style={{ transformOrigin: "center bottom" }}>
        <div className="glass-strong rounded-[26px] border border-[var(--glass-line)] overflow-hidden shadow-2xl">
          <div className="px-5 pt-5 pb-4 text-center">
            <p className="text-[17px] font-extrabold leading-snug">{req.title}</p>
            {req.body && <p className="mt-1.5 text-[13.5px] leading-snug text-gray-500">{req.body}</p>}
          </div>
          <button onClick={() => answer(true)} className={`w-full h-[52px] border-t border-[var(--glass-line)] text-[17px] font-bold press ${req.danger ? "text-red-500" : "text-blue-500"}`}>{req.confirmLabel || "OK"}</button>
        </div>
        <button onClick={() => answer(false)} className="mt-2 w-full h-[52px] rounded-[26px] glass-strong border border-[var(--glass-line)] text-[17px] font-semibold press shadow-xl">{req.cancelLabel || "Cancel"}</button>
      </div>
    </div>,
    document.body
  );
}
