"use client";

import { useCallback, useEffect, useState } from "react";

// Which emoji this person actually uses. Kept on the device, ranked by how often and how recently.
// The quick reaction row and the Recents section of the emoji library both read from here.

const KEY = "parrel:emoji-usage";
const DEFAULTS = ["❤️", "😂", "😮", "😢", "🙏", "👍", "🔥", "😍"];
const EVENT = "parrel:emoji-usage-changed";

type Usage = Record<string, { n: number; at: number }>;

function read(): Usage {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}") as Usage; } catch { return {}; }
}

// Frequent and recent both count. A use today outweighs a use last month.
function score(u: { n: number; at: number }) {
  const days = (Date.now() - u.at) / 86_400_000;
  return u.n * Math.pow(0.5, days / 14);
}

export function recordEmoji(emoji: string) {
  try {
    const all = read();
    const cur = all[emoji] || { n: 0, at: 0 };
    all[emoji] = { n: cur.n + 1, at: Date.now() };
    // Keep the list from growing forever
    const keep = Object.entries(all).sort((a, b) => score(b[1]) - score(a[1])).slice(0, 60);
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(keep)));
    window.dispatchEvent(new Event(EVENT));
  } catch { /* storage unavailable */ }
}

export function rankedEmoji(): string[] {
  return Object.entries(read()).sort((a, b) => score(b[1]) - score(a[1])).map(([e]) => e);
}

/** Top `count` emoji: what you use most, topped up with the standard set until the row is full. */
export function suggestedEmoji(count = 6): string[] {
  const ranked = rankedEmoji().slice(0, count);
  for (const d of DEFAULTS) if (ranked.length < count && !ranked.includes(d)) ranked.push(d);
  return ranked.slice(0, count);
}

export function useEmojiSuggestions(count = 6) {
  const [list, setList] = useState<string[]>(() => DEFAULTS.slice(0, count));
  const [recents, setRecents] = useState<string[]>([]);
  const refresh = useCallback(() => { setList(suggestedEmoji(count)); setRecents(rankedEmoji().slice(0, 28)); }, [count]);
  useEffect(() => {
    refresh();
    window.addEventListener(EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => { window.removeEventListener(EVENT, refresh); window.removeEventListener("storage", refresh); };
  }, [refresh]);
  return { suggested: list, recents };
}

// ---------- Which emoji this device can actually draw ----------
// Phones and computers ship different emoji sets, and newer emoji show as an empty box on older systems.
// Each emoji is drawn once on a hidden canvas and compared with a box, so the library only offers what shows up properly here.

let cache: Map<string, boolean> | null = null;

export function filterSupported(list: string[]): string[] {
  if (typeof document === "undefined") return list;
  cache = cache || new Map();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return list;
  ctx.font = '24px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
  ctx.textBaseline = "top";

  const pixels = (s: string) => {
    ctx.clearRect(0, 0, 32, 32);
    ctx.fillText(s, 2, 2);
    return ctx.getImageData(0, 0, 32, 32).data;
  };
  const tofu = pixels("\u{10FFFE}");
  const single = ctx.measureText("😀").width || 24;

  return list.filter((e) => {
    const hit = cache!.get(e);
    if (hit !== undefined) return hit;
    let ok = true;
    // A sequence the system does not know falls apart into several pictures, which makes it too wide
    if (ctx.measureText(e).width > single * 1.35) ok = false;
    else {
      const px = pixels(e);
      let same = px.length === tofu.length;
      if (same) for (let i = 3; i < px.length; i += 4) { if (px[i] !== tofu[i]) { same = false; break; } }
      if (same) ok = false;
    }
    cache!.set(e, ok);
    return ok;
  });
}

/** Font stack that makes the emoji on a canvas match the ones in the chat on every device */
export const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
