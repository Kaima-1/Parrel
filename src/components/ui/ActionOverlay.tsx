"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
// The emoji library and its list of emoji only download when it is first opened
const EmojiLibrary = dynamic(() => import("@/components/ui/EmojiLibrary"), { ssr: false });
import { recordEmoji, useEmojiSuggestions } from "@/lib/emojiStore";
import { haptics } from "@/lib/haptics";
import { MENU_CARD } from "@/components/ui/menuStyles";
import PopRow from "@/components/ui/PopRow";
import type { MenuAction } from "@/types/ui";

export interface ActionOverlayProps {
  /** The pressed item, shown lifted above the menu */
  preview: React.ReactNode;
  align?: "left" | "center" | "right";
  actions: MenuAction[];
  /** Shows the emoji reaction row (with a + button for any emoji from the keyboard) */
  onReact?: (emoji: string) => void;
  onClose: () => void;
  /** Optional tap handler on the lifted preview (e.g. open product details) */
  onPreviewClick?: () => void;
  /** Product long-press menus use the dark action panel and lifted product preview. */
  productMenu?: boolean;
  /** A small line above the menu, for example when a message was sent */
  meta?: string;
}

// Press and hold popup for phones: blurred background, the pressed item lifted up, reactions and a menu
const EMOJI_STACK = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

export default function ActionOverlay({ preview, align = "left", actions, onReact, onClose, onPreviewClick, productMenu = false, meta }: ActionOverlayProps) {
  const [library, setLibrary] = useState(false);
  const { suggested } = useEmojiSuggestions(6);
  const react = (emoji: string) => { haptics.select(); recordEmoji(emoji); onReact?.(emoji); };

  useEffect(() => {
    window.getSelection()?.removeAllRanges();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const side = align === "right" ? "items-end" : align === "center" ? "items-center" : "items-start";
  const width = productMenu ? "w-full md:max-w-none md:mx-0" : "md:max-w-xl md:mx-auto md:w-full";

  // Only a tap on the empty background closes the overlay. Taps on the emoji row and the menu never reach it.
  const closeOnBackground = (e: React.MouseEvent) => {
    if (e.target !== e.currentTarget) return;
    onClose();
  };

  return (
    <>
    <div data-overlay className="fixed inset-0 z-[230] touch-nosel" onClick={closeOnBackground}>
      <div className="absolute inset-0 bg-black/45 backdrop-blur-md anim-fade pointer-events-none" />
      {/* Scrolls when everything does not fit, and centers when it does, so no action is ever cut off */}
      <div className="absolute inset-0 overflow-y-auto overscroll-contain" onClick={closeOnBackground}>
        <div className={`min-h-full flex flex-col justify-center gap-3 px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] ${width} ${side}`} onClick={closeOnBackground}>
          {onReact && (
            <div className="max-w-full anim-pop">
              <div className="flex items-center gap-1 px-2 py-1.5 rounded-full glass-pop shadow-xl">
                {suggested.map((e) => <button key={e} onClick={() => react(e)} className="text-[28px] w-11 h-11 rounded-full flex items-center justify-center active:scale-125 active:bg-gray-100 dark:active:bg-[#2A2A5E] transition-transform" style={{ fontFamily: EMOJI_STACK }}>{e}</button>)}
                <button onClick={() => setLibrary(true)} aria-label="More emoji" className="w-11 h-11 rounded-full bg-gray-100 dark:bg-[#2A2A5E] flex items-center justify-center text-gray-600 dark:text-gray-300 active:scale-90 transition-transform">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 5v14m7-7H5" /></svg>
                </button>
              </div>
            </div>
          )}

          {/* A tall photo or card is trimmed to a third of the screen, so the menu below always fits */}
          <div
            onClick={onPreviewClick ? (e) => { e.stopPropagation(); haptics.select(); onPreviewClick(); } : undefined}
            role={onPreviewClick ? "button" : undefined}
            tabIndex={onPreviewClick ? 0 : undefined}
            onKeyDown={onPreviewClick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPreviewClick(); } } : undefined}
            className={`max-w-full max-h-[34dvh] overflow-hidden rounded-[22px] anim-pop ${onPreviewClick ? "cursor-pointer active:scale-[0.98] transition-transform" : "pointer-events-none"}`}
            style={{ filter: "drop-shadow(0 10px 30px rgba(0,0,0,.35))" }}
          >{preview}</div>

          {/* Same card as the product menu, so every quick action menu in the app looks alike */}
          <div className={`max-w-full ${productMenu ? "w-[262px] rounded-[28px] border border-white/10 bg-gray-950/95 p-3 text-white shadow-2xl backdrop-blur-2xl" : `w-[250px] ${MENU_CARD}`} anim-pop shrink-0`}>
            {meta && <p className="px-4 pt-2.5 pb-1 text-xs font-medium text-gray-500 dark:text-gray-400">{meta}</p>}
            {actions.map((a) => (
              <PopRow key={a.label} label={a.label} hint={a.hint} icon={a.icon} iconNode={a.iconNode} danger={a.danger} onClick={a.onClick} />
            ))}
          </div>
        </div>
      </div>
    </div>
    {library && <EmojiLibrary onPick={react} onClose={() => setLibrary(false)} />}
    </>
  );
}
