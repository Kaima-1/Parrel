"use client";

import { useEffect, useRef, useState } from "react";
import { haptics } from "@/lib/haptics";

export interface CropBox { x: number; y: number; w: number; h: number }
export const FULL_BOX: CropBox = { x: 0, y: 0, w: 1, h: 1 };
export const isFullBox = (b: CropBox) => b.x <= 0.001 && b.y <= 0.001 && b.w >= 0.999 && b.h >= 0.999;
const MIN = 0.12;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** The biggest centred box with the wanted shape (width over height in pixels) inside a frame of the given shape */
export function fitBox(ratio: number | null, frameRatio: number): CropBox {
  if (!ratio) return FULL_BOX;
  let w = 1, h = frameRatio / ratio;
  if (h > 1) { h = 1; w = ratio / frameRatio; }
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
}

type Handle = "move" | "tl" | "tr" | "bl" | "br" | "t" | "b" | "l" | "r";

interface Props {
  /** The element that shows the picture; the crop frame sits exactly on top of it */
  target: React.RefObject<HTMLElement | null>;
  box: CropBox;
  setBox: (b: CropBox) => void;
  /** Locked shape (width over height) or null to drag freely */
  ratio: number | null;
  /** Only the crop tab can drag; elsewhere the frame just dims what will be cut away */
  active: boolean;
}

/**
 * The crop border: drag the corners or the edges to cut the picture down, drag inside to move it.
 * Outside the border is dimmed. Works with a finger and a mouse, on photos and on videos.
 */
export default function CropFrame({ target, box, setBox, ratio, active }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [rect, setRect] = useState({ l: 0, t: 0, w: 0, h: 0 });
  const drag = useRef<{ h: Handle; b: CropBox; id: number } | null>(null);
  // Fingers currently down: with two, it is a pinch (handled by the editor), not a border drag
  const down = useRef(new Set<number>());

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const el = target.current, me = root.current;
      const parent = me?.offsetParent as HTMLElement | null;
      if (el && parent) {
        const r = el.getBoundingClientRect(), p = parent.getBoundingClientRect();
        const n = { l: Math.round((r.left - p.left) * 10) / 10, t: Math.round((r.top - p.top) * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 };
        setRect((o) => (o.l === n.l && o.t === n.t && o.w === n.w && o.h === n.h ? o : n));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  const begin = (h: Handle) => (e: React.PointerEvent) => {
    if (!active || down.current.size > 1) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { h, b: box, id: e.pointerId };
    haptics.tap();
  };

  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    const r = root.current?.getBoundingClientRect();
    if (!d || !r || !r.width || !r.height) return;
    const px = clamp((e.clientX - r.left) / r.width, 0, 1), py = clamp((e.clientY - r.top) / r.height, 0, 1);
    const s = d.b;
    if (d.h === "move") {
      // The pointer is tracked from where it started, so the box follows the finger one to one
      const start = (drag.current as any).start || ((drag.current as any).start = { x: px, y: py });
      setBox({ ...s, x: clamp(s.x + (px - start.x), 0, 1 - s.w), y: clamp(s.y + (py - start.y), 0, 1 - s.h) });
      return;
    }
    const h = d.h;
    let l = s.x, rr = s.x + s.w, t = s.y, b = s.y + s.h;
    if (h.includes("l")) l = clamp(px, 0, rr - MIN);
    if (h.includes("r")) rr = clamp(px, l + MIN, 1);
    if (h.includes("t")) t = clamp(py, 0, b - MIN);
    if (h.includes("b")) b = clamp(py, t + MIN, 1);
    if (!ratio) return setBox({ x: l, y: t, w: rr - l, h: b - t });
    // Locked shape: grow from the opposite corner (or the middle of the opposite edge)
    const Rf = r.width / r.height;
    let w = rr - l, hh = (w * Rf) / ratio;
    if (h === "t" || h === "b") { hh = b - t; w = (hh * ratio) / Rf; }
    const ax = h.includes("l") ? s.x + s.w : h.includes("r") ? s.x : s.x + s.w / 2;
    const ay = h.includes("t") ? s.y + s.h : h.includes("b") ? s.y : s.y + s.h / 2;
    const maxW = h.includes("l") ? ax : h.includes("r") ? 1 - ax : 2 * Math.min(ax, 1 - ax);
    const maxH = h.includes("t") ? ay : h.includes("b") ? 1 - ay : 2 * Math.min(ay, 1 - ay);
    if (w > maxW) { w = maxW; hh = (w * Rf) / ratio; }
    if (hh > maxH) { hh = maxH; w = (hh * ratio) / Rf; }
    if (w < MIN) { w = MIN; hh = (w * Rf) / ratio; }
    const x = h.includes("l") ? ax - w : h.includes("r") ? ax : ax - w / 2;
    const y = h.includes("t") ? ay - hh : h.includes("b") ? ay : ay - hh / 2;
    setBox({ x: clamp(x, 0, 1 - w), y: clamp(y, 0, 1 - hh), w, h: hh });
  };
  const end = () => { if (drag.current) haptics.select(); drag.current = null; };

  const full = isFullBox(box);
  if (!active && full) return <div ref={root} className="absolute pointer-events-none" style={{ left: rect.l, top: rect.t, width: rect.w, height: rect.h }} />;

  const pct = (n: number) => `${n * 100}%`;
  const hit = "absolute touch-none";
  const corner = (h: Handle, pos: string) => (
    <div onPointerDown={begin(h)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} className={`${hit} w-11 h-11 ${pos}`} style={{ cursor: h === "tl" || h === "br" ? "nwse-resize" : "nesw-resize" }} />
  );

  return (
    <div ref={root} onClick={(e) => e.stopPropagation()} onPointerDownCapture={(e) => { down.current.add(e.pointerId); if (down.current.size > 1) drag.current = null; }} onPointerUpCapture={(e) => down.current.delete(e.pointerId)} onPointerCancelCapture={(e) => down.current.delete(e.pointerId)} className={`absolute ${active ? "" : "pointer-events-none"}`} style={{ left: rect.l, top: rect.t, width: rect.w, height: rect.h }}>
      {/* Dim what will be cut away */}
      <div className="absolute inset-x-0 top-0 bg-black/60 pointer-events-none" style={{ height: pct(box.y) }} />
      <div className="absolute inset-x-0 bottom-0 bg-black/60 pointer-events-none" style={{ height: pct(1 - box.y - box.h) }} />
      <div className="absolute left-0 bg-black/60 pointer-events-none" style={{ top: pct(box.y), height: pct(box.h), width: pct(box.x) }} />
      <div className="absolute right-0 bg-black/60 pointer-events-none" style={{ top: pct(box.y), height: pct(box.h), width: pct(1 - box.x - box.w) }} />

      <div className="absolute" style={{ left: pct(box.x), top: pct(box.y), width: pct(box.w), height: pct(box.h) }}>
        <div className="absolute inset-0 border border-white/90 rounded-[3px] pointer-events-none" />
        {active && (
          <>
            <div className="absolute inset-0 pointer-events-none opacity-60">
              <span className="absolute inset-y-0 left-1/3 w-px bg-white/60" /><span className="absolute inset-y-0 left-2/3 w-px bg-white/60" />
              <span className="absolute inset-x-0 top-1/3 h-px bg-white/60" /><span className="absolute inset-x-0 top-2/3 h-px bg-white/60" />
            </div>
            <div onPointerDown={begin("move")} onPointerMove={move} onPointerUp={end} onPointerCancel={end} className={`${hit} inset-3 cursor-move`} />
            {/* Edges */}
            <div onPointerDown={begin("t")} onPointerMove={move} onPointerUp={end} onPointerCancel={end} className={`${hit} left-8 right-8 -top-3 h-6 flex items-start justify-center`}><span className="mt-[9px] w-9 h-[4px] rounded-full bg-white shadow" /></div>
            <div onPointerDown={begin("b")} onPointerMove={move} onPointerUp={end} onPointerCancel={end} className={`${hit} left-8 right-8 -bottom-3 h-6 flex items-end justify-center`}><span className="mb-[9px] w-9 h-[4px] rounded-full bg-white shadow" /></div>
            <div onPointerDown={begin("l")} onPointerMove={move} onPointerUp={end} onPointerCancel={end} className={`${hit} top-8 bottom-8 -left-3 w-6 flex items-center justify-start`}><span className="ml-[9px] h-9 w-[4px] rounded-full bg-white shadow" /></div>
            <div onPointerDown={begin("r")} onPointerMove={move} onPointerUp={end} onPointerCancel={end} className={`${hit} top-8 bottom-8 -right-3 w-6 flex items-center justify-end`}><span className="mr-[9px] h-9 w-[4px] rounded-full bg-white shadow" /></div>
            {/* Corners */}
            {corner("tl", "-left-4 -top-4")}
            {corner("tr", "-right-4 -top-4")}
            {corner("bl", "-left-4 -bottom-4")}
            {corner("br", "-right-4 -bottom-4")}
            <span className="absolute -left-[2px] -top-[2px] w-5 h-5 border-l-[4px] border-t-[4px] border-white rounded-tl-md pointer-events-none" />
            <span className="absolute -right-[2px] -top-[2px] w-5 h-5 border-r-[4px] border-t-[4px] border-white rounded-tr-md pointer-events-none" />
            <span className="absolute -left-[2px] -bottom-[2px] w-5 h-5 border-l-[4px] border-b-[4px] border-white rounded-bl-md pointer-events-none" />
            <span className="absolute -right-[2px] -bottom-[2px] w-5 h-5 border-r-[4px] border-b-[4px] border-white rounded-br-md pointer-events-none" />
          </>
        )}
      </div>
    </div>
  );
}
