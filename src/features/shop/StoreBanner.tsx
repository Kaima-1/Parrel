"use client";
import { useEffect, useRef, useState } from "react";

import CachedImage from "@/components/ui/CachedImage";
export type BannerSlide = { id: string; title?: string; text?: string; image_url?: string; button?: string; target?: "items" | "deals" };

// Reads the slides of a store, falling back to the old single banner columns
export function storeSlides(store: any): BannerSlide[] {
  if (!store?.promo_enabled) return [];
  const list: BannerSlide[] = Array.isArray(store.promo_slides) ? store.promo_slides.filter((s: any) => s && (s.title || s.text || s.image_url)) : [];
  if (list.length) return list.slice(0, 6);
  if (store.promo_title || store.promo_text || store.promo_image_url) {
    return [{ id: "s1", title: store.promo_title, text: store.promo_text, image_url: store.promo_image_url, button: store.promo_button, target: store.promo_target }];
  }
  return [];
}

// Home banner of a store: fades between slides like the shop page. Swipe or tap the dots to move.
export default function StoreBanner({ slides, onOpen }: { slides: BannerSlide[]; onOpen: (target: "items" | "deals") => void }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const startX = useRef<number | null>(null);
  const n = slides.length;
  useEffect(() => {
    if (n < 2 || paused) return;
    const t = setInterval(() => { if (!document.hidden) setI((s) => (s + 1) % n); }, 5200);
    return () => clearInterval(t);
  }, [n, paused]);
  if (!n) return null;
  const active = Math.min(i, n - 1);
  return (
    <section
      data-no-swipe
      className="relative overflow-hidden rounded-3xl h-[150px] md:h-[210px] text-white isolate bg-gradient-to-br from-[#5a001e] to-[#0A084B]"
      onTouchStart={(e) => { startX.current = e.touches[0].clientX; setPaused(true); }}
      onTouchEnd={(e) => { setPaused(false); if (startX.current == null) return; const dx = e.changedTouches[0].clientX - startX.current; startX.current = null; if (Math.abs(dx) > 40) setI((s) => (s + (dx < 0 ? 1 : -1) + n) % n); }}
    >
      {slides.map((s, k) => {
        const on = k === active;
        return (
          <div key={s.id} aria-hidden={!on} className={`absolute inset-0 px-5 md:px-10 flex items-center transition-opacity duration-700 ease-in-out ${on ? "opacity-100 z-[1]" : "opacity-0 pointer-events-none"}`}>
            {s.image_url && <CachedImage src={s.image_url} alt="" decoding="async" draggable={false} className="absolute inset-0 w-full h-full object-cover" />}
            {s.image_url && <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/25 to-transparent" />}
            <div className="relative min-w-0 max-w-[78%] flex flex-col items-start gap-1">
              {s.title && <h2 className="text-[22px] md:text-3xl font-black leading-tight break-words">{s.title}</h2>}
              {s.text && <p className="text-[13.5px] md:text-base text-white/90 line-clamp-2 break-words">{s.text}</p>}
              {s.button && <button tabIndex={on ? 0 : -1} onClick={() => onOpen(s.target === "deals" ? "deals" : "items")} className="mt-1.5 h-9 px-5 rounded-full bg-white text-[#5a001e] text-[13px] font-extrabold press">{s.button}</button>}
            </div>
          </div>
        );
      })}
      {n > 1 && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-[2] flex gap-1.5">
          {slides.map((s, k) => <button key={s.id} aria-label={`Show slide ${k + 1}`} onClick={() => setI(k)} className="py-1.5"><span className={`block h-1.5 rounded-full transition-all duration-500 ${k === active ? "w-5 bg-white" : "w-1.5 bg-white/50"}`} /></button>)}
        </div>
      )}
    </section>
  );
}
