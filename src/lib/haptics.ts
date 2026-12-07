/**
 * Haptic feedback that works on as many phones as the web allows.
 *  - Android Chrome, Edge, Samsung Internet and Firefox: navigator.vibrate.
 *  - iPhone (Safari 17.4 and newer, installed or not): a tiny hidden switch is toggled, which makes the Taptic Engine tick.
 *    The switch has to exist before the first tap, so it is created on the first touch of the page, not inside the call.
 * A haptic only fires from a real tap, press or swipe, which is every place the app calls it. Calls that come too fast are merged.
 */
let tick: HTMLLabelElement | null = null;
let unlocked = false;
let last = 0;
let enabled = true;

const KEY = "parrel:haptics";
try { if (typeof localStorage !== "undefined") enabled = localStorage.getItem(KEY) !== "off"; } catch { /* storage unavailable */ }

const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const canVibrate = () => typeof navigator !== "undefined" && typeof navigator.vibrate === "function";

function ensureSwitch() {
  if (typeof document === "undefined" || !document.body) return null;
  if (tick && tick.isConnected) return tick;
  try {
    const label = document.createElement("label");
    label.setAttribute("aria-hidden", "true");
    label.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0.01;overflow:hidden;pointer-events:none;z-index:-1;";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    tick = label;
  } catch { tick = null; }
  return tick;
}

function iosTap() {
  try { ensureSwitch()?.click(); } catch { /* not supported */ }
}

/** Call once at start up: prepares the iPhone switch on the first touch and keeps it ready */
export function unlockHaptics() {
  if (unlocked || typeof window === "undefined") return;
  unlocked = true;
  const prep = () => { ensureSwitch(); };
  window.addEventListener("pointerdown", prep, { once: true, passive: true, capture: true });
  window.addEventListener("touchstart", prep, { once: true, passive: true, capture: true });
}
if (typeof window !== "undefined") unlockHaptics();

export const hapticsEnabled = () => enabled;
/** When the last haptic fired (ms), so a global listener can tell whether a tap already produced its own feeling */
export const lastHapticAt = () => last;
export function setHapticsEnabled(on: boolean) {
  enabled = on;
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* storage unavailable */ }
  if (on) haptic(12);
}

/** A number is one tap of that many milliseconds. An array is vibrate, pause, vibrate... like navigator.vibrate. */
export function haptic(pattern: number | number[] = 8) {
  if (!enabled || reduced()) return;
  const now = Date.now();
  if (now - last < 24) return;
  last = now;
  try {
    if (canVibrate()) { if (navigator.vibrate(pattern)) return; }
    const list = Array.isArray(pattern) ? pattern : [pattern];
    let at = 0;
    list.forEach((ms, i) => {
      if (i % 2 === 0) { if (at === 0) iosTap(); else setTimeout(iosTap, at); }
      at += ms;
    });
  } catch { /* not supported */ }
}

/** Named feelings, so call sites say what they mean */
export const haptics = {
  tap: () => haptic(6),
  select: () => haptic(9),
  like: () => haptic([10, 40, 14]),
  success: () => haptic([10, 50, 10, 50, 16]),
  warning: () => haptic([18, 60, 18]),
  /**
   * Long press. Android can buzz straight from the press timer. iPhone cannot: Safari only gives its Taptic tick
   * inside a real gesture, and the press timer is not one. So on iPhone the tick is played when the finger lifts,
   * which is the first real gesture after the press has been recognised. One tick, every long press.
   */
  longPress: () => {
    if (canVibrate()) { haptic([12, 30, 18]); return; }
    if (typeof window === "undefined") return;
    let done = false;
    const release = () => {
      if (done) return;
      done = true;
      ["pointerup", "touchend", "click"].forEach((t) => window.removeEventListener(t, release, true));
      haptic(10);
    };
    ["pointerup", "touchend", "click"].forEach((t) => window.addEventListener(t, release, { capture: true, passive: true }));
    // If the finger never lifts (the page changed or the tab went away) stop listening after a while
    setTimeout(() => {
      done = true;
      ["pointerup", "touchend", "click"].forEach((t) => window.removeEventListener(t, release, true));
    }, 12000);
  },
  /** The moment a swipe passes its threshold, like iOS swipe to reply */
  threshold: () => haptic(14),
  /** A switch or checkbox changing: a firmer tick than a plain tap */
  toggle: () => haptic(11),
};
