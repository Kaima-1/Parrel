"use client";

import { haptics } from "@/lib/haptics";
import { EDIT_ICON } from "@/features/media/editorIcons";

const glassBtn = "w-10 h-10 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center press disabled:opacity-30";

/** Undo and redo for the whole edit: sits left of the Done button */
export function UndoRedo({ undo, redo, canUndo, canRedo, disabled = false }: { undo: () => void; redo: () => void; canUndo: boolean; canRedo: boolean; disabled?: boolean }) {
  return (
    <div className="flex items-center gap-1.5">
      <button onPointerDown={(e) => e.preventDefault()} onClick={() => { haptics.tap(); undo(); }} disabled={!canUndo || disabled} aria-label="Undo" className={glassBtn}>
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={EDIT_ICON.undo} /></svg>
      </button>
      <button onPointerDown={(e) => e.preventDefault()} onClick={() => { haptics.tap(); redo(); }} disabled={!canRedo || disabled} aria-label="Redo" className={glassBtn}>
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

/** HD chip in glass, for editors opened from the chat tray */
export function HdChip({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => { haptics.select(); onChange(!on); }} aria-pressed={on} aria-label={on ? "HD on, original quality" : "HD off, compressed"} className={`h-9 px-3.5 rounded-full inline-flex items-center gap-1.5 backdrop-blur-xl border press transition-all ${on ? "bg-white/25 border-white/60 shadow-[0_0_16px_-4px_rgba(255,255,255,.8)]" : "bg-white/10 border-white/20"}`}>
      <span className={`text-[13px] font-black tracking-wide ${on ? "text-white" : "text-white/70"}`}>HD</span>
      <span className="text-[11px] font-semibold text-white/70">{on ? "On" : "Off"}</span>
    </button>
  );
}
