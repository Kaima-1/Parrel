/**
 * Haptic feedback.
 * Android and desktop browsers vibrate through navigator.vibrate.
 * iPhones ignore vibrate, but Safari 17.4 and newer taps the Taptic Engine when a hidden switch checkbox is toggled,
 * so a tiny invisible switch is clicked instead. It only fires inside a real tap or press, which is every call site here.
 */
let tick: HTMLLabelElement | null = null;

function iosTap() {
  if (typeof document === "undefined") return;
  try {
    if (!tick || !tick.isConnected) {
      const label = document.createElement("label");
      label.setAttribute("aria-hidden", "true");
      label.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.setAttribute("switch", "");
      input.tabIndex = -1;
      label.appendChild(input);
      document.body.appendChild(label);
      tick = label;
    }
    tick.click();
  } catch {
    /* not supported */
  }
}

const canVibrate = () => typeof navigator !== "undefined" && "vibrate" in navigator;

/** A number is one tap of that many milliseconds. An array is vibrate, pause, vibrate... like navigator.vibrate. */
export function haptic(pattern: number | number[] = 8) {
  try {
    if (canVibrate()) { navigator.vibrate(pattern); return; }
    const list = Array.isArray(pattern) ? pattern : [pattern];
    let at = 0;
    list.forEach((ms, i) => {
      if (i % 2 === 0) { if (at === 0) iosTap(); else setTimeout(iosTap, at); }
      at += ms;
    });
  } catch {
    /* not supported */
  }
}

/** Named feelings, so call sites say what they mean */
export const haptics = {
  tap: () => haptic(6),
  select: () => haptic(9),
  like: () => haptic([10, 40, 14]),
  success: () => haptic([10, 50, 10, 50, 16]),
  warning: () => haptic([18, 60, 18]),
  longPress: () => haptic([12, 30, 18]),
};
