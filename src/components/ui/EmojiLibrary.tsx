"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { EMOJI_DATA, EMOJI_GROUPS } from "@/lib/emojiData";
import { filterSupported, useEmojiSuggestions } from "@/lib/emojiStore";
import { haptic } from "@/lib/haptics";
import BottomSheet from "@/components/ui/BottomSheet";

interface Props {
  onPick: (emoji: string) => void;
  onClose: () => void;
  /** Closes the library after one pick (reactions). Leave off to keep adding (stickers). */
  closeOnPick?: boolean;
  /** Stacking level, raised when it opens on top of a full screen editor */
  z?: number;
}

// Emoji library: a sheet from the bottom on phones, a card in the middle on desktop.
// Search at the top, then Recents (what you use most), then everything your device can show.
export default function EmojiLibrary({ onPick, onClose, closeOnPick = true, z = 260 }: Props) {
  const { recents } = useEmojiSuggestions(6);
  const [query, setQuery] = useState("");
  const [ready, setReady] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  // Work out what this device can draw after the sheet is already on screen
  const groups = useMemo(() => {
    if (!ready) return [];
    return EMOJI_DATA.map((list, i) => ({ ...EMOJI_GROUPS[i], items: list }));
  }, [ready]);
  const supported = useMemo(() => {
    if (!ready) return [] as { id: string; label: string; icon: string; items: [string, string][] }[];
    return groups.map((g) => {
      const ok = new Set(filterSupported(g.items.map(([e]) => e)));
      return { ...g, items: g.items.filter(([e]) => ok.has(e)) };
    });
  }, [groups, ready]);

  useEffect(() => {
    const t = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(t);
  }, []);

  const q = query.trim().toLowerCase();
  const results = useMemo(() => {
    if (!q) return [];
    const words = q.split(/\s+/);
    return supported.flatMap((g) => g.items).filter(([, kw]) => words.every((w) => kw.includes(w))).map(([e]) => e);
  }, [q, supported]);

  const pick = (emoji: string) => {
    haptic(8);
    onPick(emoji);
    if (closeOnPick) onClose();
  };
  const jump = (id: string) => scroller.current?.querySelector(`[data-group="${id}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });

  const cell = (e: string, k?: string) => (
    <button key={(k || "") + e} onClick={() => pick(e)} className="aspect-square flex items-center justify-center text-[28px] leading-none rounded-lg active:bg-white/15 active:scale-125 transition-transform" style={{ fontFamily: '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif' }}>{e}</button>
  );

  return (
    <BottomSheet onClose={onClose} z={z} className="h-[56dvh] md:h-[440px] bg-[#0A084B] text-white" desktopClass="md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[400px]">
      <div className="px-4 pt-0 md:pt-4 pb-2 shrink-0">
        <label className="flex items-center gap-2.5 h-11 px-4 rounded-full bg-white/10">
          <svg className="w-5 h-5 text-white/70 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search emoji..." className="flex-1 min-w-0 bg-transparent outline-none text-[16px] placeholder-white/50" />
          {query && <button onClick={() => setQuery("")} aria-label="Clear search" className="text-white/60 text-sm font-semibold">Clear</button>}
        </label>
      </div>

      {!q && ready && (
        <div className="px-3 pb-1 flex gap-1 snap-x no-scrollbar [touch-action:pan-y] shrink-0">
          {supported.filter((g) => g.items.length).map((g) => (
            <button key={g.id} onClick={() => jump(g.id)} aria-label={g.label} className="w-10 h-9 shrink-0 rounded-full text-xl flex items-center justify-center active:bg-white/15" style={{ fontFamily: '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif' }}>{g.icon}</button>
          ))}
        </div>
      )}

      <div ref={scroller} data-sheet-scroll className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))] no-scrollbar">
        {!ready ? (
          <div className="grid grid-cols-7 gap-1 pt-3">{Array.from({ length: 28 }).map((_, i) => <div key={i} className="skeleton aspect-square rounded-full" />)}</div>
        ) : q ? (
          results.length ? <div className="grid grid-cols-7 gap-1 pt-2">{results.map((e) => cell(e, "s"))}</div> : <p className="text-center text-white/50 text-sm pt-12">No emoji found.</p>
        ) : (
          <>
            {recents.length > 0 && (
              <section>
                <h3 className="text-[15px] font-bold pt-3 pb-1.5">Recents</h3>
                <div className="grid grid-cols-7 gap-1">{recents.slice(0, 14).map((e) => cell(e, "r"))}</div>
              </section>
            )}
            {supported.map((g) => g.items.length > 0 && (
              <section key={g.id} data-group={g.id} style={{ contentVisibility: "auto", containIntrinsicSize: "auto 320px" }}>
                <h3 className="text-[15px] font-bold pt-4 pb-1.5">{g.label}</h3>
                <div className="grid grid-cols-7 gap-1">{g.items.map(([e]) => cell(e))}</div>
              </section>
            ))}
          </>
        )}
      </div>
    </BottomSheet>
  );
}
