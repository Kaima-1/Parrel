"use client";

import { useEffect, useRef } from "react";
import { applyAdjust, type Adjust } from "@/lib/photoLook";

// A small preview of each filter on the real photo, so a look can be chosen by eye
export default function FilterThumb({ source, adjust, label, on, onPick }: { source: ImageBitmap | HTMLCanvasElement; adjust: Adjust; label: string; on: boolean; onPick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const S = 96;
    c.width = S; c.height = S;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const k = Math.max(S / source.width, S / source.height);
    ctx.drawImage(source, (S - source.width * k) / 2, (S - source.height * k) / 2, source.width * k, source.height * k);
    applyAdjust(ctx, S, S, adjust);
  }, [source, adjust]);
  return (
    <button onClick={onPick} className="shrink-0 w-[68px] flex flex-col items-center gap-1.5 press">
      <canvas ref={ref} className={`w-[68px] h-[68px] rounded-xl ${on ? "ring-2 ring-white" : "opacity-90"}`} />
      <span className={`text-[11px] font-semibold ${on ? "text-white" : "text-white/60"}`}>{label}</span>
    </button>
  );
}
