"use client";

import { useEffect, useState } from "react";
import { QUICK_REACTIONS, firstEmoji } from "@/features/chat/media/types";

export interface OverlayAction {
  label: string;
  /** SVG path data for a 24px outline icon */
  icon: string;
  danger?: boolean;
  onClick: () => void;
}

interface Props {
  /** The pressed item, shown lifted above the menu */
  preview: React.ReactNode;
  align?: "left" | "right";
  actions: OverlayAction[];
  /** Shows the emoji reaction row (with a + button for any emoji from the keyboard) */
  onReact?: (emoji: string) => void;
  onClose: () => void;
}

// Press and hold popup for phones: blurred background, the pressed item lifted up, reactions and a menu
export default function ActionOverlay({ preview, align = "left", actions, onReact, onClose }: Props) {
  const [custom, setCustom] = useState(false);
  const [typed, setTyped] = useState("");

  useEffect(() => {
    window.getSelection()?.removeAllRanges();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const side = align === "right" ? "items-end" : "items-start";

  return (
    <div data-overlay className="fixed inset-0 z-[230] md:hidden touch-nosel" onClick={onClose}>
      <div className="absolute inset-0 bg-black/55 backdrop-blur-xl anim-fade" />
      <div className={`absolute inset-0 flex flex-col justify-center gap-3 px-4 py-10 overflow-y-auto ${side}`} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        {onReact && (
          <div className="max-w-full anim-pop">
            {custom ? (
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-[#2a2a2a] shadow-xl">
                <input
                  autoFocus
                  value={typed}
                  onChange={(e) => {
                    setTyped(e.target.value);
                    const emoji = firstEmoji(e.target.value);
                    if (emoji) onReact(emoji);
                  }}
                  placeholder="Type an emoji"
                  className="w-36 bg-transparent outline-none text-xl"
                />
                <button onClick={() => { setCustom(false); setTyped(""); }} aria-label="Back to reactions" className="text-gray-500 text-sm font-semibold">Cancel</button>
              </div>
            ) : (
              <div className="flex items-center gap-1 px-2 py-1.5 rounded-full bg-white dark:bg-[#2a2a2a] shadow-xl">
                {QUICK_REACTIONS.map((e) => <button key={e} onClick={() => onReact(e)} className="text-[28px] w-11 h-11 rounded-full flex items-center justify-center active:scale-125 active:bg-gray-100 dark:active:bg-[#3a3a3a] transition-transform">{e}</button>)}
                <button onClick={() => setCustom(true)} aria-label="Choose any emoji" className="w-11 h-11 rounded-full bg-gray-100 dark:bg-[#3a3a3a] flex items-center justify-center text-gray-600 dark:text-gray-300 active:scale-90 transition-transform">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 5v14m7-7H5" /></svg>
                </button>
              </div>
            )}
          </div>
        )}

        <div className="max-w-full pointer-events-none anim-pop" style={{ filter: "drop-shadow(0 10px 30px rgba(0,0,0,.35))" }}>{preview}</div>

        <div className="w-[270px] max-w-full rounded-2xl bg-white/95 dark:bg-[#2a2a2a]/95 backdrop-blur-xl shadow-2xl overflow-hidden anim-pop">
          {actions.map((a, i) => (
            <button key={a.label} onClick={a.onClick} className={`w-full flex items-center justify-between gap-4 px-5 py-3.5 text-left text-[16px] active:bg-gray-100 dark:active:bg-[#3a3a3a] ${i > 0 ? "border-t border-gray-200 dark:border-gray-700" : ""} ${a.danger ? "text-red-500 font-semibold" : "text-gray-900 dark:text-white"}`}>
              <span>{a.label}</span>
              <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={a.icon} /></svg>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
