"use client";

import { useRef, useState } from "react";
import { haptics } from "@/lib/haptics";

const TRIGGER = 56;
const MAX = 84;

/**
 * Swipe a chat bubble to reply, like iMessage and WhatsApp.
 * Your own bubbles move left, the other person's move right. The bubble follows the finger with a little resistance,
 * a haptic tick marks the point where letting go will reply, and it springs back. Vertical scrolling is never blocked.
 * Phones only: a mouse has the reply button.
 */
export function useSwipeReply({ dir, onReply, disabled = false }: { dir: 1 | -1; onReply: () => void; disabled?: boolean }) {
  const [dx, setDx] = useState(0);
  const [armed, setArmed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const lock = useRef<"h" | "v" | null>(null);
  const passed = useRef(false);
  const cb = useRef(onReply);
  cb.current = onReply;

  const reset = () => { start.current = null; lock.current = null; passed.current = false; setDragging(false); setArmed(false); setDx(0); };

  const bind = {
    onTouchStart: (e: React.TouchEvent) => {
      if (disabled || e.touches.length !== 1) return;
      start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      lock.current = null;
      passed.current = false;
    },
    onTouchMove: (e: React.TouchEvent) => {
      const s = start.current;
      if (!s) return;
      const mx = (e.touches[0].clientX - s.x) * dir;
      const my = e.touches[0].clientY - s.y;
      if (!lock.current) {
        if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { lock.current = "v"; return; }
        if (mx > 8 && mx > Math.abs(my) * 1.2) { lock.current = "h"; setDragging(true); }
        else if (mx < -8) { lock.current = "v"; return; }
        else return;
      }
      if (lock.current !== "h") return;
      const pull = Math.max(0, mx);
      const eased = pull <= TRIGGER ? pull : TRIGGER + (pull - TRIGGER) * 0.35;
      const out = Math.min(MAX, eased);
      setDx(out * dir);
      const on = out >= TRIGGER - 2;
      if (on !== passed.current) { passed.current = on; setArmed(on); if (on) haptics.threshold(); }
    },
    onTouchEnd: () => {
      const fire = lock.current === "h" && passed.current;
      reset();
      if (fire) cb.current();
    },
    onTouchCancel: reset,
  };

  return { bind, dx, armed, dragging };
}
