"use client";

import { clearNativePress, endNativePress, markNativePress, needsIosSwitch, scriptedTickWorks } from "@/lib/haptics";

/**
 * iPhone haptics, the only way that still works.
 *
 * Safari never shipped the vibration API. The one tick a page can play is the system switch tick, and since
 * iOS 26.5 that tick only comes from a real finger on a real switch: toggling one from script is ignored.
 * So the thing the user taps must be a switch, or a label for one. This lays an invisible label over the
 * element. The finger lands on the label, iOS toggles the switch and plays its tick.
 *
 * The tap still reaches the element: the click is replayed on whatever element actually sat under the finger
 * (a link in a message, a Reply button in a comment, a photo, plain text), so nothing a tap used to do is lost.
 */

export const TICK_MARK = "data-ios-tick";
const HOST_MARK = "data-ios-tick-host";
/** Marks an area where a finger press is a long press, so nothing inside it needs its own switch */
const HOLD_MARK = "data-ios-hold";

/** Elements that should never be wrapped: their own tap matters more than the tick */
const SKIP = `a[href],input,textarea,select,label,summary,option,[contenteditable],[${TICK_MARK}]`;
/**
 * Things that read the finger itself (a voice note you drag, a slider, a video) have to keep receiving the
 * touches, so a container holding one is left alone. A tap on it still works, it just has no switch tick.
 */
const BUSY = "audio,video,input[type='range'],[role='slider'],[data-voice-note],[data-no-ios-tick]";

/**
 * The element the finger actually landed on, under the hidden switch. The tap is replayed on it so a real tap
 * behaves exactly as before: a link opens, a photo opens its viewer, a button runs, and it all bubbles normally.
 */
function under(host: HTMLElement, label: HTMLElement, x: number, y: number): HTMLElement | null {
  if (x < 0 || y < 0) return null;
  for (const el of document.elementsFromPoint(x, y) as HTMLElement[]) {
    if (el === label || label.contains(el)) continue;
    if (el === host) return null;
    if (!host.contains(el)) return null;
    // Icons are drawn with svg shapes; the button around them is what gets clicked
    if (!(el instanceof HTMLElement)) continue;
    if (el.hasAttribute(TICK_MARK)) continue;
    return el;
  }
  return null;
}

/** Puts the switch over an element, once. Safe to call again after React has re-rendered it. */
export function attachIosTick(host: HTMLElement, forLongPress = false) {
  if (!needsIosSwitch() || !host.isConnected) return;
  if (forLongPress) host.setAttribute(HOLD_MARK, "");
  // Older iOS can play the tick from script, on any real gesture including the release of a long hold.
  // That route never misses, so a hold area and everything in it is left uncovered there: a slow lift still
  // ticks, and a tap inside it ticked from the click already.
  if (scriptedTickWorks() && (forLongPress || host.closest(`[${HOLD_MARK}]`))) return;
  if (host.querySelector(`:scope > label[${TICK_MARK}]`)) return;
  if (host.closest("[data-no-haptic]") || host.closest("[contenteditable]") || host.closest("a[href]")) return;
  if (host.matches(SKIP)) return;
  if (host.querySelector(BUSY)) return;
  const style = getComputedStyle(host);
  if (style.display === "contents") return;

  // The label is placed against the element itself
  if (style.position === "static") host.style.position = "relative";
  host.setAttribute(HOST_MARK, "");

  const label = document.createElement("label");
  label.setAttribute(TICK_MARK, "");
  label.setAttribute("aria-hidden", "true");
  label.style.cssText =
    "position:absolute;inset:0;display:block;margin:0;padding:0;border:0;background:transparent;" +
    "z-index:3;border-radius:inherit;-webkit-tap-highlight-color:transparent;touch-action:manipulation;";

  const input = document.createElement("input");
  input.type = "checkbox";
  input.setAttribute("switch", "");
  input.tabIndex = -1;
  input.setAttribute("aria-hidden", "true");
  // The switch is kept tiny and out of the way: the finger always lands on the label, never on the control,
  // so scrolling, swiping and holding keep working exactly as before.
  input.style.cssText = "position:absolute;left:0;top:0;width:1px;height:1px;margin:0;padding:0;opacity:0;pointer-events:none;";
  // The label forwards its own click to the switch, so stop that second click from reaching the element again
  input.addEventListener("click", (e) => e.stopPropagation());
  // A tap on the switch must not take focus away from a text box that was being typed in
  input.addEventListener("focus", () => input.blur());

  let x = -1;
  let y = -1;
  label.addEventListener("pointerdown", (e) => {
    x = e.clientX;
    y = e.clientY;
    // The switch is about to tick on its own, so scripted ticks in this tap stay quiet
    markNativePress();
  }, { passive: true });
  label.addEventListener("pointermove", (e) => {
    // Past a few pixels this is a scroll or a swipe, and no switch tick will play
    if (Math.hypot(e.clientX - x, e.clientY - y) > 8) clearNativePress();
  }, { passive: true });
  label.addEventListener("pointerup", endNativePress, { passive: true });
  label.addEventListener("pointercancel", clearNativePress, { passive: true });

  label.addEventListener("click", (e) => {
    const target = under(host, label, x, y);
    const button = host as HTMLButtonElement;
    const submits = host.tagName === "BUTTON" && button.type === "submit";
    if (target && !submits) {
      // The finger landed on something inside the element: replay the tap there, exactly like a real one
      e.stopPropagation();
      target.click();
      return;
    }
    if (host.tagName === "BUTTON") {
      // A real button is clicked as a button, so submitting a form still works
      e.stopPropagation();
      if (!button.disabled) button.click();
    }
  });

  label.appendChild(input);
  host.appendChild(label);
}

/** True when the element is already wrapped */
export const hasIosTick = (host: HTMLElement) => !!host.querySelector(`:scope > label[${TICK_MARK}]`);

/** True when the tapped node is (or sits inside) one of the hidden switches */
export const fromIosTick = (target: EventTarget | null) => {
  const el = target as HTMLElement | null;
  return !!el?.closest?.(`[${TICK_MARK}]`);
};
