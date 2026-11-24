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
  // Same look as the iOS delete confirmation: a short title and line of text, one clear action, and a separate Cancel
  return createPortal(
    <div className="fixed inset-0 z-[500] flex items-end md:items-center justify-center p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]" role="alertdialog" aria-modal="true" aria-label={req.title}>
      <div onClick={() => answer(false)} className="absolute inset-0 scrim anim-fade" />
      <div className="relative w-full max-w-[400px] anim-sheet-calm md:anim-pop">
        <div className="rounded-[18px] overflow-hidden bg-[var(--app-bg)] border border-[var(--glass-line)] shadow-2xl">
          <div className="px-5 pt-4 pb-3 text-center">
            <p className="text-[13px] font-semibold text-gray-500">{req.title}</p>
            {req.body && <p className="mt-0.5 text-[13px] leading-snug text-gray-500">{req.body}</p>}
          </div>
          <button onClick={() => answer(true)} className={`w-full h-[56px] border-t border-[var(--glass-line)] text-[20px] active:bg-black/5 dark:active:bg-white/10 ${req.danger ? "text-red-500 font-normal" : "text-[var(--accent)] font-semibold"}`}>{req.confirmLabel || "OK"}</button>
        </div>
        <button onClick={() => answer(false)} className="mt-2 w-full h-[56px] rounded-[18px] bg-[var(--app-bg)] border border-[var(--glass-line)] text-[20px] font-semibold active:bg-black/5 dark:active:bg-white/10">{req.cancelLabel || "Cancel"}</button>
      </div>
    </div>,
    document.body
  );
}
