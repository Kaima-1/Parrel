"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ConfirmRequest, registerConfirmHost } from "@/lib/confirm";
import { haptics } from "@/lib/haptics";
import PopRow from "@/components/ui/PopRow";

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
  // The universal confirmation: a short title and line of text, one glass row that explains itself, no Cancel button (tap outside to cancel)
  return createPortal(
    <div data-popup className="fixed inset-0 z-[500] flex items-end md:items-center justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" role="alertdialog" aria-modal="true" aria-label={req.title} onClick={() => answer(false)}>
      <div className="absolute inset-0 scrim anim-fade" />
      <div className="relative w-full max-w-[400px] anim-sheet-calm md:anim-pop" onClick={(e) => e.stopPropagation()}>
        <div className="glass-pop rounded-[26px] p-1.5 shadow-2xl">
          <div className="px-5 pt-4 pb-2.5 text-center">
            <p className="text-[13px] font-semibold text-gray-500">{req.title}</p>
            {req.body && <p className="mt-0.5 text-[13px] leading-snug text-gray-500">{req.body}</p>}
          </div>
          <PopRow label={req.confirmLabel || "OK"} hint={req.confirmHint} danger={req.danger} center onClick={() => answer(true)} />
        </div>
      </div>
    </div>,
    document.body
  );
}
