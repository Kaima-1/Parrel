"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { EMOJI_DATA, EMOJI_GROUPS } from "@/lib/emojiData";
import { EMOJI_FONT, filterSupported, useEmojiSuggestions } from "@/lib/emojiStore";
import { haptic } from "@/lib/haptics";

// A short emoji tray that sits under a text field (comments). It scrolls like the full library, and what you use most
// stays at the top. Picking an emoji keeps the tray open so several can be added in a row.
export default function EmojiTray({ onPick, onClose, heightClass = "h-[190px]" }: { onPick: (emoji: string) => void; onClose: () => void; heightClass?: string }) {
  const { recents, suggested } = useEmojiSuggestions(8);
  const [ready, setReady] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => { const t = requestAnimationFrame(() => setReady(true)); return () => cancelAnimationFrame(t); }, []);

  const groups = useMemo(() => {
    if (!ready) return [] as { id: string; label: string; icon: string; items: string[] }[];
    return EMOJI_DATA.map((list, i) => {
      const ok = new Set(filterSupported(list.map(([e]) => e)));
      return { ...EMOJI_GROUPS[i], items: list.map(([e]) => e).filter((e) => ok.has(e)) };
    }).filter((g) => g.items.length);
  }, [ready]);

  const top = recents.length ? recents.slice(0, 14) : suggested;
  const pick = (e: string) => { haptic(6); onPick(e); };
  const jump = (id: string) => scroller.current?.querySelector(`[data-group="${id}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });

  const cell = (e: string, k: string) => (
    <button key={k + e} type="button" onClick={() => pick(e)} className="aspect-square flex items-center justify-center text-[26px] leading-none rounded-lg active:bg-gray-200 dark:active:bg-white/15 active:scale-125 transition-transform" style={{ fontFamily: EMOJI_FONT }}>{e}</button>
  );

  return (
    <div data-keep-open onPointerDown={(e) => e.stopPropagation()} className={`shrink-0 flex flex-col border-t border-[var(--glass-line)] bg-[var(--app-bg)] ${heightClass} anim-sheet`}>
      <div className="shrink-0 flex items-center gap-0.5 px-2 pt-1.5 snap-x no-scrollbar [touch-action:pan-y]">
        {groups.map((g) => <button key={g.id} type="button" onClick={() => jump(g.id)} aria-label={g.label} className="w-9 h-8 shrink-0 rounded-full text-lg flex items-center justify-center active:bg-gray-100 dark:active:bg-white/10" style={{ fontFamily: EMOJI_FONT }}>{g.icon}</button>)}
        <button type="button" onClick={onClose} aria-label="Close emoji" className="ml-auto w-9 h-8 shrink-0 rounded-full flex items-center justify-center text-gray-500 active:bg-gray-100 dark:active:bg-white/10"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M19 9l-7 7-7-7" /></svg></button>
      </div>
      <div ref={scroller} data-emoji-scroll className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] no-scrollbar">
        {!ready ? (
          <div className="grid grid-cols-8 gap-1 pt-2">{Array.from({ length: 16 }).map((_, i) => <div key={i} className="skeleton aspect-square rounded-full" />)}</div>
        ) : (
          <>
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide pt-2 pb-1">Frequently used</h3>
            <div className="grid grid-cols-8 gap-0.5">{top.map((e) => cell(e, "r"))}</div>
            {groups.map((g) => (
              <section key={g.id} data-group={g.id} style={{ contentVisibility: "auto", containIntrinsicSize: "auto 240px" }}>
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide pt-3 pb-1">{g.label}</h3>
                <div className="grid grid-cols-8 gap-0.5">{g.items.map((e) => cell(e, g.id))}</div>
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
