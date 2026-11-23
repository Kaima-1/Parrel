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
      <div className="relative w-full max-w-[380px] anim-sheet md:anim-pop" style={{ transformOrigin: "center bottom" }}>
        <div className="glass-strong rounded-[28px] border border-[var(--glass-line)] overflow-hidden shadow-2xl">
          <div className="px-6 pt-6 pb-5 text-center">
            <span className={`mx-auto mb-3 w-12 h-12 rounded-full flex items-center justify-center ${req.danger ? "bg-red-500/12 text-red-500" : "bg-[var(--accent)]/12 text-[var(--accent)]"}`}>
              {req.danger
                ? <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                : <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
            </span>
            <p className="text-[18px] font-extrabold leading-snug">{req.title}</p>
            {req.body && <p className="mt-1.5 text-[14px] leading-snug text-gray-500">{req.body}</p>}
          </div>
          <div className="grid grid-cols-2 border-t border-[var(--glass-line)]">
            <button onClick={() => answer(false)} className="h-[54px] text-[16px] font-semibold press border-r border-[var(--glass-line)]">{req.cancelLabel || "Cancel"}</button>
            <button onClick={() => answer(true)} className={`h-[54px] text-[16px] font-extrabold press ${req.danger ? "text-red-500" : "text-[var(--accent)]"}`}>{req.confirmLabel || "OK"}</button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
