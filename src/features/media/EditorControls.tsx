"use client";

import { haptics } from "@/lib/haptics";
import { EDIT_ICON } from "@/features/media/editorIcons";

/** Undo and redo for the whole edit: one pill, split down the middle, left of the Done button */
export function UndoRedo({ undo, redo, canUndo, canRedo, disabled = false }: { undo: () => void; redo: () => void; canUndo: boolean; canRedo: boolean; disabled?: boolean }) {
  return (
    <div className="flex items-center h-10 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 overflow-hidden shrink-0">
      <button onPointerDown={(e) => e.preventDefault()} onClick={() => { haptics.tap(); undo(); }} disabled={!canUndo || disabled} aria-label="Undo" className="w-9 h-full flex items-center justify-center press disabled:opacity-30">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={EDIT_ICON.undo} /></svg>
      </button>
      <span aria-hidden className="w-px h-5 bg-white/25 shrink-0" />
      <button onPointerDown={(e) => e.preventDefault()} onClick={() => { haptics.tap(); redo(); }} disabled={!canRedo || disabled} aria-label="Redo" className="w-9 h-full flex items-center justify-center press disabled:opacity-30">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ transform: "scaleX(-1)" }}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={EDIT_ICON.undo} /></svg>
      </button>
    </div>
  );
}

/**
 * Finishes one tool (text, draw, crop) and goes back to the editor.
 * A round tick, so it never reads as the Done that saves the whole photo or video.
 */
export function ApplyTool({ onClick, label = "Apply" }: { onClick: () => void; label?: string }) {
  return (
    <button onPointerDown={(e) => e.preventDefault()} onClick={() => { haptics.success(); onClick(); }} aria-label={label} title={label} className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center press shadow-[0_0_18px_-4px_rgba(255,255,255,.7)]">
      <svg className="w-[22px] h-[22px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
    </button>
  );
}

/** HD chip in glass. It only ever says "HD"; the lit state is the on/off signal. */
export function HdChip({ on, onChange, compact = false }: { on: boolean; onChange: (v: boolean) => void; compact?: boolean }) {
  return (
    <button onClick={() => { haptics.select(); onChange(!on); }} aria-pressed={on} aria-label={on ? "HD on, original quality" : "HD off, compressed"} className={`h-9 ${compact ? "px-3" : "px-4"} rounded-full inline-flex items-center justify-center backdrop-blur-xl border press transition-all shrink-0 ${on ? "bg-white/25 border-white/60 shadow-[0_0_16px_-4px_rgba(255,255,255,.8)]" : "bg-white/10 border-white/20"}`}>
      <span className={`text-[13px] font-black tracking-wide ${on ? "text-white" : "text-white/70"}`}>HD</span>
      {on && <span aria-hidden className="ml-1.5 w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,.9)]" />}
    </button>
  );
}

/** The top-right pill that saves the whole edit. In the camera flow it reads Send, with a paper plane. */
export function DonePill({ onClick, disabled, busyText, label = "Done" }: { onClick: () => void; disabled?: boolean; busyText?: string; label?: string }) {
  const send = label === "Send";
  return (
    <button onClick={onClick} disabled={disabled} className="h-10 px-4 rounded-full bg-white/20 backdrop-blur-xl border border-white/20 text-white text-[14.5px] font-bold disabled:opacity-50 press tabular-nums inline-flex items-center gap-1.5">
      {busyText ?? label}
      {send && !busyText && <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>}
    </button>
  );
}
