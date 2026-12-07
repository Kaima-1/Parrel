// Text and drawing on top of a photo or video. Everything is stored relative to the picture frame
// (0 to 1 across and down, sizes as a share of the frame width), so the preview, the saved photo and the saved video all match.

/** plain: just the letters. box: solid background in the chosen colour. soft: letters in the chosen colour on a see-through backing. outline: letters with a dark edge. */
export type TextStyle = "plain" | "box" | "soft" | "outline";
/** How a finger draws: pen (plain), glow (neon), blur (pixelates what it covers), emoji (stamps the chosen emoji along the line) */
export type StrokeKind = "pen" | "glow" | "blur" | "emoji";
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
  /** Older strokes only carry this flag; new ones use kind */
  kind?: StrokeKind;
  /** The emoji stamped along an emoji line */
  emoji?: string;
  /** A soft neon glow around the line */
  glow?: boolean;
  /** Line width as a share of the frame width */
  size: number;
  pts: { x: number; y: number }[];
}

export const MARKUP_COLORS = ["#ffffff", "#000000", "#ef4444", "#f59e0b", "#facc15", "#22c55e", "#3b82f6", "#a855f7", "#ec4899"];
export const TEXT_FONT = `"Inter", "SF Pro Display", system-ui, -apple-system, "Segoe UI", sans-serif`;

const EMOJI_FACE = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';

// ----- One colour slider for text and drawing: white, black, then the whole rainbow -----
const WHITE_END = 0.07, BLACK_END = 0.14, HUE_MAX = 340;
const hslHex = (h: number, sat: number, lig: number) => {
  const a = (sat / 100) * Math.min(lig / 100, 1 - lig / 100);
  const f = (n: number) => { const k = (n + h / 30) % 12; const c = lig / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(255 * c).toString(16).padStart(2, "0"); };
  return `#${f(0)}${f(8)}${f(4)}`;
};
/** The colour at a point (0 to 1) along the slider */
export const colorAt = (t: number) => (t < WHITE_END ? "#ffffff" : t < BLACK_END ? "#000000" : hslHex(((t - BLACK_END) / (1 - BLACK_END)) * HUE_MAX, 92, 55));
/** Where on the slider a colour sits (the nearest rainbow position for colours that are not on it) */
export const positionOf = (hex: string) => {
  const h = hex.toLowerCase();
  if (h === "#ffffff") return WHITE_END / 2;
  if (h === "#000000") return (WHITE_END + BLACK_END) / 2;
  const n = parseInt(h.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let hue = 0;
  if (d) hue = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : mx === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  return BLACK_END + (Math.min(HUE_MAX, hue) / HUE_MAX) * (1 - BLACK_END);
};
export const COLOR_GRADIENT = (() => {
  const stops = [`#fff 0%`, `#fff ${WHITE_END * 100}%`, `#000 ${WHITE_END * 100}%`, `#000 ${BLACK_END * 100}%`];
  for (let i = 0; i <= 8; i++) stops.push(`${hslHex((i / 8) * HUE_MAX, 92, 55)} ${(BLACK_END + (i / 8) * (1 - BLACK_END)) * 100}%`);
  return `linear-gradient(to right, ${stops.join(", ")})`;
})();

/** The see-through backing of the soft text style: dark behind light letters, light behind dark letters */
export const softBack = (hex: string) => (readableOn(hex) === "#000000" ? "rgba(0,0,0,0.62)" : "rgba(255,255,255,0.86)");
export const hasBox = (style: TextStyle) => style === "box" || style === "soft";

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
  const pad = hasBox(t.style) ? fs * 0.34 : fs * 0.12;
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
    else if (t.style === "soft") { ctx.fillStyle = softBack(t.color); lineBoxes(ctx, L); }
    L.lines.forEach((line, i) => {
      const ly = -L.h / 2 + L.lh * (i + 0.5) + L.fs * 0.02;
      if (t.style === "outline") {
        ctx.lineWidth = L.fs * 0.16; ctx.strokeStyle = "#000000";
        ctx.strokeText(line, 0, ly);
        ctx.fillStyle = t.color; ctx.fillText(line, 0, ly);
      } else if (t.style === "box") {
        ctx.fillStyle = readableOn(t.color); ctx.fillText(line, 0, ly);
      } else if (t.style === "soft") {
        ctx.fillStyle = t.color; ctx.fillText(line, 0, ly);
      } else {
        ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = L.fs * 0.16; ctx.shadowOffsetY = L.fs * 0.04;
        ctx.fillStyle = t.color; ctx.fillText(line, 0, ly);
      }
    });
    void f;
    ctx.restore();
  }
}

const pixelate = (src: CanvasImageSource, W: number, H: number, block: number) => {
  const sw = Math.max(1, Math.round(W / block)), sh = Math.max(1, Math.round(H / block));
  const small = document.createElement("canvas"); small.width = sw; small.height = sh;
  small.getContext("2d")!.drawImage(src, 0, 0, sw, sh);
  const big = document.createElement("canvas"); big.width = W; big.height = H;
  const b = big.getContext("2d")!; b.imageSmoothingEnabled = false; b.drawImage(small, 0, 0, sw, sh, 0, 0, W, H);
  return big;
};

const trace = (c: CanvasRenderingContext2D, s: Stroke, W: number, H: number) => {
  c.beginPath();
  c.moveTo(s.pts[0].x * W, s.pts[0].y * H);
  for (let i = 1; i < s.pts.length - 1; i++) {
    const mx = ((s.pts[i].x + s.pts[i + 1].x) / 2) * W, my = ((s.pts[i].y + s.pts[i + 1].y) / 2) * H;
    c.quadraticCurveTo(s.pts[i].x * W, s.pts[i].y * H, mx, my);
  }
  const last = s.pts[s.pts.length - 1];
  c.lineTo(last.x * W, last.y * H);
};

export const kindOf = (s: Stroke): StrokeKind => s.kind ?? (s.glow ? "glow" : "pen");

/**
 * Paints every line. backdrop is the picture under the lines when they are drawn on their own layer (the live preview):
 * blur lines pixelate that picture. When the lines are painted straight onto the picture (saving), leave it out.
 */
export function drawStrokes(ctx: CanvasRenderingContext2D, strokes: Stroke[], W: number, H: number, backdrop?: CanvasImageSource | null) {
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const s of strokes) {
    if (!s.pts.length) continue;
    const kind = kindOf(s);
    const lw = Math.max(1, s.size * W);

    if (kind === "blur") {
      // Cover the line with a pixelated copy of the picture, cut to the line's shape
      const mask = document.createElement("canvas"); mask.width = W; mask.height = H;
      const mc = mask.getContext("2d")!;
      mc.lineCap = "round"; mc.lineJoin = "round"; mc.lineWidth = lw * 2; mc.strokeStyle = "#000"; mc.fillStyle = "#000";
      if (s.pts.length === 1) { mc.beginPath(); mc.arc(s.pts[0].x * W, s.pts[0].y * H, lw, 0, Math.PI * 2); mc.fill(); } else { trace(mc, s, W, H); mc.stroke(); }
      let src: CanvasImageSource | null = backdrop ?? null;
      if (!src) { const snap = document.createElement("canvas"); snap.width = W; snap.height = H; snap.getContext("2d")!.drawImage(ctx.canvas, 0, 0, W, H); src = snap; }
      mc.globalCompositeOperation = "source-in";
      try { mc.drawImage(pixelate(src, W, H, Math.max(5, lw * 0.9)), 0, 0); } catch { /* picture not ready yet */ }
      ctx.shadowBlur = 0; ctx.shadowColor = "transparent";
      ctx.drawImage(mask, 0, 0);
      continue;
    }

    if (kind === "emoji" && s.emoji) {
      // Stamp the emoji along the line, one every little while
      const fs = lw * 2.4, gap = fs * 0.62;
      ctx.shadowBlur = 0; ctx.shadowColor = "transparent";
      ctx.font = `${fs}px ${EMOJI_FACE}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      let carry = gap;
      let px = s.pts[0].x * W, py = s.pts[0].y * H;
      ctx.fillText(s.emoji, px, py);
      for (let i = 1; i < s.pts.length; i++) {
        const x = s.pts[i].x * W, y = s.pts[i].y * H;
        let dx = x - px, dy = y - py, d = Math.hypot(dx, dy);
        while (d >= carry && d > 0) {
          const k = carry / d;
          px += dx * k; py += dy * k;
          ctx.fillText(s.emoji, px, py);
          dx = x - px; dy = y - py; d = Math.hypot(dx, dy); carry = gap;
        }
        carry -= d; px = x; py = y;
      }
      continue;
    }

    const glow = kind === "glow";
    ctx.lineWidth = lw; ctx.strokeStyle = s.color; ctx.fillStyle = s.color;
    // Glow: a wide soft halo first, then the line with a lighter core on top
    if (glow) { ctx.shadowColor = s.color; ctx.shadowBlur = lw * 2.4; }
    else { ctx.shadowBlur = 0; ctx.shadowColor = "transparent"; }
    if (s.pts.length === 1) {
      ctx.beginPath(); ctx.arc(s.pts[0].x * W, s.pts[0].y * H, lw / 2, 0, Math.PI * 2); ctx.fill();
      if (glow) { ctx.fill(); }
      continue;
    }
    trace(ctx, s, W, H); ctx.stroke();
    if (glow) {
      ctx.stroke();
      ctx.shadowBlur = 0; ctx.shadowColor = "transparent";
      ctx.strokeStyle = "rgba(255,255,255,0.78)"; ctx.lineWidth = Math.max(1, lw * 0.36);
      trace(ctx, s, W, H); ctx.stroke();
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
