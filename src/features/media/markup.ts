// Text and drawing on top of a photo or video. Everything is stored relative to the picture frame
// (0 to 1 across and down, sizes as a share of the frame width), so the preview, the saved photo and the saved video all match.

export type TextStyle = "plain" | "box" | "outline";

export interface TextItem {
  id: number;
  text: string;
  color: string;
  style: TextStyle;
  /** Letter height as a share of the frame width */
  size: number;
  x: number;
  y: number;
  /** Radians */
  rot: number;
  /** Pinch zoom on top of size */
  scale: number;
}

export interface Stroke {
  color: string;
  /** Line width as a share of the frame width */
  size: number;
  pts: { x: number; y: number }[];
}

export const MARKUP_COLORS = ["#ffffff", "#000000", "#ef4444", "#f59e0b", "#facc15", "#22c55e", "#3b82f6", "#a855f7", "#ec4899"];
export const TEXT_FONT = `"Inter", "SF Pro Display", system-ui, -apple-system, "Segoe UI", sans-serif`;

/** Black or white, whichever is easier to read on the given colour */
export const readableOn = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? "#000000" : "#ffffff";
};

interface Layout { lines: string[]; w: number; h: number; fs: number; lh: number; pad: number }

export function layoutText(ctx: CanvasRenderingContext2D, t: TextItem, W: number): Layout {
  const fs = Math.max(6, t.size * W * t.scale);
  ctx.font = `800 ${fs}px ${TEXT_FONT}`;
  const lines = (t.text || " ").split("\n");
  const lh = fs * 1.22;
  const pad = t.style === "box" ? fs * 0.42 : fs * 0.12;
  const w = Math.max(...lines.map((l) => ctx.measureText(l || " ").width)) + pad * 2;
  return { lines, w, h: lines.length * lh + pad * 2 - fs * 0.1, fs, lh, pad };
}

export function drawTexts(ctx: CanvasRenderingContext2D, texts: TextItem[], W: number, H: number, skipId?: number | null) {
  for (const t of texts) {
    if (t.id === skipId || !t.text.trim()) continue;
    const L = layoutText(ctx, t, W);
    ctx.save();
    ctx.translate(t.x * W, t.y * H);
    ctx.rotate(t.rot);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 ${L.fs}px ${TEXT_FONT}`;
    ctx.lineJoin = "round";
    if (t.style === "box") {
      ctx.fillStyle = t.color;
      const r = L.fs * 0.34;
      const x = -L.w / 2, y = -L.h / 2;
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.arcTo(x + L.w, y, x + L.w, y + L.h, r); ctx.arcTo(x + L.w, y + L.h, x, y + L.h, r); ctx.arcTo(x, y + L.h, x, y, r); ctx.arcTo(x, y, x + L.w, y, r);
      ctx.closePath(); ctx.fill();
    }
    L.lines.forEach((line, i) => {
      const ly = -L.h / 2 + L.pad + L.lh * (i + 0.5) - L.fs * 0.05;
      if (t.style === "outline") {
        ctx.lineWidth = L.fs * 0.16; ctx.strokeStyle = readableOn(t.color) === "#000000" ? "#000000" : "#000000";
        ctx.strokeText(line, 0, ly);
        ctx.fillStyle = t.color; ctx.fillText(line, 0, ly);
      } else if (t.style === "box") {
        ctx.fillStyle = readableOn(t.color); ctx.fillText(line, 0, ly);
      } else {
        ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = L.fs * 0.16; ctx.shadowOffsetY = L.fs * 0.04;
        ctx.fillStyle = t.color; ctx.fillText(line, 0, ly);
      }
    });
    ctx.restore();
  }
}

export function drawStrokes(ctx: CanvasRenderingContext2D, strokes: Stroke[], W: number, H: number) {
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const s of strokes) {
    if (!s.pts.length) continue;
    ctx.strokeStyle = s.color; ctx.fillStyle = s.color; ctx.lineWidth = Math.max(1, s.size * W);
    if (s.pts.length === 1) { ctx.beginPath(); ctx.arc(s.pts[0].x * W, s.pts[0].y * H, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill(); continue; }
    ctx.beginPath();
    ctx.moveTo(s.pts[0].x * W, s.pts[0].y * H);
    for (let i = 1; i < s.pts.length - 1; i++) {
      const mx = ((s.pts[i].x + s.pts[i + 1].x) / 2) * W, my = ((s.pts[i].y + s.pts[i + 1].y) / 2) * H;
      ctx.quadraticCurveTo(s.pts[i].x * W, s.pts[i].y * H, mx, my);
    }
    const last = s.pts[s.pts.length - 1];
    ctx.lineTo(last.x * W, last.y * H);
    ctx.stroke();
  }
  ctx.restore();
}

/** The top-most text under a point (nx, ny are 0 to 1 across the frame) */
export function hitText(ctx: CanvasRenderingContext2D, texts: TextItem[], nx: number, ny: number, W: number, H: number): TextItem | null {
  for (let i = texts.length - 1; i >= 0; i--) {
    const t = texts[i];
    if (!t.text.trim()) continue;
    const L = layoutText(ctx, t, W);
    const dx = nx * W - t.x * W, dy = ny * H - t.y * H;
    const c = Math.cos(-t.rot), s = Math.sin(-t.rot);
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    const slack = Math.max(10, L.fs * 0.25);
    if (Math.abs(lx) <= L.w / 2 + slack && Math.abs(ly) <= L.h / 2 + slack) return t;
  }
  return null;
}
