"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { haptics } from "@/lib/haptics";
import { drawStrokes, drawTexts, hitText, type Stroke, type StrokeKind, type TextItem } from "@/features/media/markup";

interface Props {
  /** The element that shows the picture (a photo canvas or the video frame). The layer sits exactly on top of it. */
  target: React.RefObject<HTMLElement | null>;
  texts: TextItem[];
  setTexts: React.Dispatch<React.SetStateAction<TextItem[]>>;
  strokes: Stroke[];
  setStrokes: React.Dispatch<React.SetStateAction<Stroke[]>>;
  /** off: the layer only shows what was added. text: move, pinch and tap words. draw: paint with a finger. */
  mode: "off" | "text" | "draw";
  color: string;
  /** How the finger draws: plain, glow, blur (pixelate) or emoji */
  kind?: StrokeKind;
  /** The emoji for an emoji line */
  emoji?: string;
  /** Brush width as a share of the frame width */
  brush: number;
  /** A text that is open in the composer is hidden here so it is not drawn twice */
  hideId?: number | null;
  onEdit: (id: number) => void;
  onBackgroundTap?: () => void;
}

type Gesture = { id: number; sx: number; sy: number; ox: number; oy: number; moved: boolean; t0: number; pinch?: { d: number; a: number; scale: number; rot: number } };

/**
 * Words and drawing on top of a photo or video: drag words to move them, pinch to resize and turn them, tap to edit,
 * drop them on the bin to remove. In draw mode a finger paints. Shared by the photo and the video editor.
 */
export default function MarkupLayer({ target, texts, setTexts, strokes, setStrokes, mode, color, kind = "pen", emoji, brush, hideId, onEdit, onBackgroundTap }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  /** Finished strokes are painted here once, so moving a word no longer repaints every line on every frame. */
  const base = useRef<HTMLCanvasElement | null>(null);
  const bin = useRef<HTMLDivElement>(null);
  const [rect, setRect] = useState({ l: 0, t: 0, w: 0, h: 0 });
  const [draft, setDraft] = useState<Stroke | null>(null);
  const [dragging, setDragging] = useState(false);
  const [overBin, setOverBin] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture | null>(null);
  const draftRef = useRef<Stroke | null>(null);
  const overRef = useRef(false);

  // Follow the picture: its size changes with the crop, the screen and the keyboard.
  // Measuring on every animation frame forced a layout many times a second; the observers below only fire when
  // something actually moves or resizes, which keeps dragging smooth even after a long editing session.
  useEffect(() => {
    const measure = () => {
      const el = target.current, cv = canvas.current;
      const parent = cv?.offsetParent as HTMLElement | null;
      if (!el || !parent) return;
      const r = el.getBoundingClientRect(), p = parent.getBoundingClientRect();
      const next = { l: Math.round((r.left - p.left) * 10) / 10, t: Math.round((r.top - p.top) * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 };
      setRect((o) => (o.l === next.l && o.t === next.t && o.w === next.w && o.h === next.h ? o : next));
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro) {
      if (target.current) ro.observe(target.current);
      const parent = canvas.current?.offsetParent;
      if (parent) ro.observe(parent);
    }
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    window.visualViewport?.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("scroll", measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
      window.visualViewport?.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("scroll", measure);
    };
  }, [target]);

  // Blur lines pixelate the picture under them, so the layer needs a view of it
  const backdropFor = useCallback((): CanvasImageSource | null => {
    const el = target.current;
    if (!el) return null;
    if (el instanceof HTMLCanvasElement) return el;
    const v = el.querySelector("video") as HTMLVideoElement | null;
    return v && v.readyState ? v : null;
  }, [target]);

  // Paint the finished lines into the offscreen canvas only when they change, not on every drag frame
  useEffect(() => {
    const cv = canvas.current;
    if (!cv || !rect.w || !rect.h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(rect.w * dpr), H = Math.round(rect.h * dpr);
    let b = base.current;
    if (!b) { b = document.createElement("canvas"); base.current = b; }
    if (b.width !== W || b.height !== H) { b.width = W; b.height = H; }
    const bctx = b.getContext("2d");
    if (!bctx) return;
    bctx.clearRect(0, 0, W, H);
    drawStrokes(bctx, strokes, W, H, backdropFor());
  }, [rect, strokes, backdropFor]);

  // Draw what is on top: the line picture, the line being drawn and the words
  useEffect(() => {
    const cv = canvas.current;
    if (!cv || !rect.w || !rect.h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(rect.w * dpr), H = Math.round(rect.h * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    if (base.current && base.current.width === W && base.current.height === H) ctx.drawImage(base.current, 0, 0);
    if (draft) drawStrokes(ctx, [draft], W, H, backdropFor());
    drawTexts(ctx, texts, W, H, hideId);
  }, [rect, texts, draft, hideId, backdropFor]);

  const norm = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { nx: (e.clientX - r.left) / r.width, ny: (e.clientY - r.top) / r.height, r };
  };

  const onDown = (e: React.PointerEvent) => {
    const cv = canvas.current;
    if (!cv || mode === "off") return;
    cv.setPointerCapture(e.pointerId);
    const { nx, ny } = norm(e);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (mode === "draw") {
      const d: Stroke = { color, kind, emoji: kind === "emoji" ? emoji : undefined, size: brush, pts: [{ x: nx, y: ny }] };
      draftRef.current = d; setDraft(d);
      return;
    }
    if (pointers.current.size === 1) {
      const ctx = cv.getContext("2d")!;
      const hit = hitText(ctx, texts, nx, ny, cv.width, cv.height);
      if (hit) {
        gesture.current = { id: hit.id, sx: e.clientX, sy: e.clientY, ox: hit.x, oy: hit.y, moved: false, t0: Date.now() };
        // Bring it to the front
        setTexts((all) => [...all.filter((t) => t.id !== hit.id), hit]);
        haptics.select();
      } else gesture.current = null;
    } else if (gesture.current) {
      const g = gesture.current;
      const [a, b] = [...pointers.current.values()];
      const t = texts.find((x) => x.id === g.id);
      if (t && a && b) g.pinch = { d: Math.hypot(b.x - a.x, b.y - a.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x), scale: t.scale, rot: t.rot };
    }
  };

  const onMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const { nx, ny, r } = norm(e);
    if (mode === "draw") {
      const d = draftRef.current;
      if (!d) return;
      const last = d.pts[d.pts.length - 1];
      if (Math.hypot((nx - last.x) * r.width, (ny - last.y) * r.height) < 1.5) return;
      const next = { ...d, pts: [...d.pts, { x: nx, y: ny }] };
      draftRef.current = next; setDraft(next);
      return;
    }
    const g = gesture.current;
    if (!g) return;
    if (g.pinch && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, ang = Math.atan2(b.y - a.y, b.x - a.x);
      const p = g.pinch;
      setTexts((all) => all.map((t) => (t.id === g.id ? { ...t, scale: Math.max(0.3, Math.min(5, p.scale * (d / p.d))), rot: p.rot + (ang - p.a) } : t)));
      g.moved = true;
      return;
    }
    const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
    if (!g.moved && Math.hypot(dx, dy) < 6) return;
    if (!g.moved) { g.moved = true; setDragging(true); }
    // Words can travel past the picture border (towards the bin below it) instead of stopping dead at the edge.
    // The bin check below follows the finger, so dropping it down there still removes it.
    setTexts((all) => all.map((t) => (t.id === g.id ? { ...t, x: Math.max(-0.6, Math.min(1.6, g.ox + dx / r.width)), y: Math.max(-0.6, Math.min(1.6, g.oy + dy / r.height)) } : t)));
    const b = bin.current?.getBoundingClientRect();
    const over = !!b && e.clientX > b.left - 14 && e.clientX < b.right + 14 && e.clientY > b.top - 14 && e.clientY < b.bottom + 14;
    if (over !== overRef.current) { overRef.current = over; setOverBin(over); if (over) haptics.threshold(); }
  };

  const finish = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (mode === "draw") {
      const d = draftRef.current;
      draftRef.current = null; setDraft(null);
      if (d) setStrokes((all) => [...all, d]);
      return;
    }
    const g = gesture.current;
    if (pointers.current.size > 0) { if (g) g.pinch = undefined; return; }
    gesture.current = null;
    if (g) {
      if (g.moved && overRef.current) { setTexts((all) => all.filter((t) => t.id !== g.id)); haptics.warning(); }
      else if (!g.moved && Date.now() - g.t0 < 500) onEdit(g.id);
    } else onBackgroundTap?.();
    overRef.current = false; setOverBin(false); setDragging(false);
  };

  return (
    <>
      <canvas
        ref={canvas}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={finish}
        onPointerCancel={finish}
        onClick={(e) => e.stopPropagation()}
        className={`absolute touch-none ${mode === "off" ? "pointer-events-none" : mode === "draw" ? "cursor-crosshair" : "cursor-move"}`}
        style={{ left: rect.l, top: rect.t, width: rect.w, height: rect.h }}
      />
      {dragging && (
        <div ref={bin} aria-hidden className={`fixed left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom,0px)+150px)] z-[5] w-14 h-14 rounded-full flex items-center justify-center border transition-all pointer-events-none ${overBin ? "bg-red-500 border-red-300 scale-125" : "bg-white/15 border-white/30 backdrop-blur-xl"}`}>
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" /></svg>
        </div>
      )}
    </>
  );
}
