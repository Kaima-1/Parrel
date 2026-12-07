"use client";

import { useEffect, useRef, useState } from "react";
import { haptics } from "@/lib/haptics";
import { colorAt, COLOR_GRADIENT, positionOf } from "@/features/media/markup";

interface Props {
  value: string;
  onChange: (hex: string) => void;
  /** Never takes focus, so a keyboard that is open stays open (the text page) */
  keepFocus?: boolean;
  className?: string;
}

/** One horizontal colour bar for text and drawing: white, black, then the rainbow. Drag anywhere on it. */
export default function ColorSlider({ value, onChange, keepFocus = false, className = "" }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(() => positionOf(value));
  const mine = useRef(value);

  // A colour picked somewhere else (another text, undo) moves the knob
  useEffect(() => { if (value.toLowerCase() !== mine.current.toLowerCase()) { mine.current = value; setT(positionOf(value)); } }, [value]);

  const set = (clientX: number) => {
    const r = track.current?.getBoundingClientRect();
    if (!r) return;
    const n = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    const c = colorAt(n);
    setT(n);
    if (c !== mine.current) { mine.current = c; onChange(c); haptics.tap(); }
  };

  return (
    <div className={`relative h-9 flex items-center touch-none select-none ${className}`} onPointerDown={keepFocus ? (e) => e.preventDefault() : undefined}>
      <div
        ref={track}
        role="slider"
        aria-label="Colour"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(t * 100)}
        className="relative w-full h-full flex items-center cursor-pointer"
        onPointerDown={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); set(e.clientX); }}
        onPointerMove={(e) => { if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) set(e.clientX); }}
        onPointerUp={() => haptics.select()}
      >
        <span className="absolute inset-x-0 h-[12px] rounded-full border border-white/40 shadow-inner" style={{ background: COLOR_GRADIENT }} />
        <span className="absolute w-8 h-8 rounded-full border-[3px] border-white shadow-[0_2px_8px_rgba(0,0,0,.5)] pointer-events-none" style={{ left: `calc(${t * 100}% - 16px)`, background: value }} />
      </div>
    </div>
  );
}
