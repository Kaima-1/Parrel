// Text and drawing on top of a photo or video. Everything is stored relative to the picture frame
// (0 to 1 across and down, sizes as a share of the frame width), so the preview, the saved photo and the saved video all match.

export type TextStyle = "plain" | "box" | "outline";
/** Letter styles behind the Aa button */
export type TextFont = "classic" | "modern" | "serif" | "mono" | "script" | "impact" | "round";

export const FONTS: { key: TextFont; label: string; family: string; weight: number; upper?: boolean; track?: number }[] = [
  { key: "classic", label: "Classic", family: `"Inter", "SF Pro Display", system-ui, -apple-system, "Segoe UI", sans-serif`, weight: 800 },
  { key: "modern", label: "Modern", family: `"Inter", "SF Pro Display", system-ui, -apple-system, "Segoe UI", sans-serif`, weight: 300 },
  { key: "serif", label: "Serif", family: `"Playfair Display", "Times New Roman", Georgia, serif`, weight: 700 },
  { key: "mono", label: "Typewriter", family: `"SF Mono", "Courier New", ui-monospace, monospace`, weight: 700 },
  { key: "script", label: "Script", family: `"Snell Roundhand", "Segoe Script", "Brush Script MT", cursive`, weight: 700 },
  { key: "impact", label: "Poster", family: `Impact, "Arial Narrow Bold", "Haettenschweiler", sans-serif`, weight: 400, upper: true, track: 0.04 },
  { key: "round", label: "Bubble", family: `"Nunito", "SF Pro Rounded", ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif`, weight: 900 },
];
export const fontOf = (k?: TextFont) => FONTS.find((f) => f.key === k) || FONTS[0];
export const shownText = (t: { text: string; font?: TextFont }) => (fontOf(t.font).upper ? t.text.toUpperCase() : t.text);

export interface TextItem {
  id: number;
  text: string;
  color: string;
  style: TextStyle;
  font?: TextFont;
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
  /** A soft neon glow around the line */
  glow?: boolean;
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

interface Layout { lines: string[]; widths: number[]; w: number; h: number; fs: number; lh: number; pad: number; font: string }

export function layoutText(ctx: CanvasRenderingContext2D, t: TextItem, W: number): Layout {
  const f = fontOf(t.font);
  const fs = Math.max(6, t.size * W * t.scale);
  const font = `${f.weight} ${fs}px ${f.family}`;
  ctx.font = font;
  const lines = (shownText(t) || " ").split("\n");
  const lh = fs * 1.22;
  const pad = t.style === "box" ? fs * 0.34 : fs * 0.12;
  const widths = lines.map((l) => ctx.measureText(l || " ").width + pad * 2);
  const w = Math.max(...widths);
  return { lines, widths, w, h: lines.length * lh + pad * 0.7, fs, lh, pad, font };
}

/** A rounded box around each line, as wide as the line itself, so the background grows with the words */
function lineBoxes(ctx: CanvasRenderingContext2D, L: Layout) {
  const r = L.fs * 0.3;
  const top = -L.h / 2;
  L.lines.forEach((_, i) => {
    const w = L.widths[i];
    const x = -w / 2, y = top + i * L.lh, h = L.lh + 0.5;
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath(); ctx.fill();
  });
}

export function drawTexts(ctx: CanvasRenderingContext2D, texts: TextItem[], W: number, H: number, skipId?: number | null) {
  for (const t of texts) {
    if (t.id === skipId || !t.text.trim()) continue;
    const L = layoutText(ctx, t, W);
    const f = fontOf(t.font);
    ctx.save();
    ctx.translate(t.x * W, t.y * H);
    ctx.rotate(t.rot);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = L.font;
    ctx.lineJoin = "round";
    if (t.style === "box") { ctx.fillStyle = t.color; lineBoxes(ctx, L); }
    L.lines.forEach((line, i) => {
      const ly = -L.h / 2 + L.lh * (i + 0.5) + L.fs * 0.02;
      if (t.style === "outline") {
        ctx.lineWidth = L.fs * 0.16; ctx.strokeStyle = "#000000";
        ctx.strokeText(line, 0, ly);
        ctx.fillStyle = t.color; ctx.fillText(line, 0, ly);
      } else if (t.style === "box") {
        ctx.fillStyle = readableOn(t.color); ctx.fillText(line, 0, ly);
      } else {
        ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = L.fs * 0.16; ctx.shadowOffsetY = L.fs * 0.04;
        ctx.fillStyle = t.color; ctx.fillText(line, 0, ly);
      }
    });
    void f;
    ctx.restore();
  }
}

export function drawStrokes(ctx: CanvasRenderingContext2D, strokes: Stroke[], W: number, H: number) {
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  const trace = (s: Stroke) => {
    ctx.beginPath();
    ctx.moveTo(s.pts[0].x * W, s.pts[0].y * H);
    for (let i = 1; i < s.pts.length - 1; i++) {
      const mx = ((s.pts[i].x + s.pts[i + 1].x) / 2) * W, my = ((s.pts[i].y + s.pts[i + 1].y) / 2) * H;
      ctx.quadraticCurveTo(s.pts[i].x * W, s.pts[i].y * H, mx, my);
    }
    const last = s.pts[s.pts.length - 1];
    ctx.lineTo(last.x * W, last.y * H);
  };
  for (const s of strokes) {
    if (!s.pts.length) continue;
    const lw = Math.max(1, s.size * W);
    ctx.lineWidth = lw; ctx.strokeStyle = s.color; ctx.fillStyle = s.color;
    // Glow: a wide soft halo first, then the line with a lighter core on top
    if (s.glow) { ctx.shadowColor = s.color; ctx.shadowBlur = lw * 2.4; }
    else { ctx.shadowBlur = 0; ctx.shadowColor = "transparent"; }
    if (s.pts.length === 1) {
      ctx.beginPath(); ctx.arc(s.pts[0].x * W, s.pts[0].y * H, lw / 2, 0, Math.PI * 2); ctx.fill();
      if (s.glow) { ctx.fill(); }
      continue;
    }
    trace(s); ctx.stroke();
    if (s.glow) {
      ctx.stroke();
      ctx.shadowBlur = 0; ctx.shadowColor = "transparent";
      ctx.strokeStyle = "rgba(255,255,255,0.78)"; ctx.lineWidth = Math.max(1, lw * 0.36);
      trace(s); ctx.stroke();
    }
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
