// Shared by the post editor and the chat editor: the photo looks (filters) and the adjust sliders

export interface Adjust { brightness: number; contrast: number; saturation: number; warmth: number; fade: number; vignette: number }

export const ZERO: Adjust = { brightness: 0, contrast: 0, saturation: 0, warmth: 0, fade: 0, vignette: 0 };

export const FILTERS: { name: string; adjust: Adjust }[] = [
  { name: "Original", adjust: ZERO },
  { name: "Vivid", adjust: { ...ZERO, contrast: 16, saturation: 34 } },
  { name: "Warm", adjust: { ...ZERO, warmth: 34, saturation: 10, brightness: 4 } },
  { name: "Cool", adjust: { ...ZERO, warmth: -32, contrast: 6 } },
  { name: "Noir", adjust: { ...ZERO, saturation: -100, contrast: 24 } },
  { name: "Fade", adjust: { ...ZERO, fade: 45, contrast: -12, saturation: -14 } },
  { name: "Rose", adjust: { ...ZERO, warmth: 14, saturation: 18, fade: 14, vignette: 18 } },
  { name: "Drama", adjust: { ...ZERO, contrast: 30, brightness: -6, vignette: 42 } },
];

export const SLIDERS: { key: keyof Adjust; label: string; min: number; max: number }[] = [
  { key: "brightness", label: "Brightness", min: -60, max: 60 },
  { key: "contrast", label: "Contrast", min: -60, max: 60 },
  { key: "saturation", label: "Saturation", min: -100, max: 100 },
  { key: "warmth", label: "Warmth", min: -60, max: 60 },
  { key: "fade", label: "Fade", min: 0, max: 100 },
  { key: "vignette", label: "Vignette", min: 0, max: 100 },
];

export function applyAdjust(ctx: CanvasRenderingContext2D, w: number, h: number, a: Adjust) {
  if (Object.values(a).every((v) => v === 0)) return;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const br = a.brightness * 2.55;
  const ct = 1 + a.contrast / 100;
  const st = 1 + a.saturation / 100;
  const wm = a.warmth * 0.55;
  const fd = (a.fade / 100) * 0.3;
  const vg = a.vignette / 100;
  const cx = w / 2, cy = h / 2, maxD = Math.hypot(cx, cy);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    let r = d[i], g = d[i + 1], b = d[i + 2];
    r += br; g += br; b += br;
    r = (r - 128) * ct + 128; g = (g - 128) * ct + 128; b = (b - 128) * ct + 128;
    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    r = gray + (r - gray) * st; g = gray + (g - gray) * st; b = gray + (b - gray) * st;
    r += wm; b -= wm;
    if (fd) { r = r * (1 - fd) + 70 * fd; g = g * (1 - fd) + 70 * fd; b = b * (1 - fd) + 70 * fd; }
    if (vg) {
      const x = p % w, y = (p / w) | 0;
      const k = 1 - vg * Math.pow(Math.hypot(x - cx, y - cy) / maxD, 2.2) * 1.1;
      r *= k; g *= k; b *= k;
    }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  ctx.putImageData(img, 0, 0);
}
