"use client";

import { useRef, useState } from "react";
import { haptic } from "@/lib/haptics";

interface Props {
  onLongPress: () => void;
  className?: string;
  children: React.ReactNode;
  ms?: number;
}

// Wraps content so that pressing and holding on a phone fires onLongPress, with a small squeeze animation
// and no text selection or browser menu. Taps still work normally.
export default function LongPressArea({ onLongPress, className = "", children, ms = 450 }: Props) {
  const timer = useRef<any>(null);
  const visual = useRef<any>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const [pressing, setPressing] = useState(false);

  const cancel = () => { clearTimeout(timer.current); clearTimeout(visual.current); setPressing(false); start.current = null; };

  return (
    <div
      className={`touch-nosel transition-transform duration-200 ease-out ${pressing ? "scale-[0.97] opacity-80" : ""} ${className}`}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse") return;
        start.current = { x: e.clientX, y: e.clientY };
        fired.current = false;
        visual.current = setTimeout(() => setPressing(true), 170);
        timer.current = setTimeout(() => {
          fired.current = true;
          setPressing(false);
          window.getSelection()?.removeAllRanges();
          haptic([12, 30, 18]);
          onLongPress();
        }, ms);
      }}
      onPointerMove={(e) => { if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) cancel(); }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onPointerLeave={cancel}
      onClickCapture={(e) => { if (fired.current) { e.preventDefault(); e.stopPropagation(); fired.current = false; } }}
      onContextMenu={(e) => { if (window.matchMedia("(pointer: coarse)").matches) e.preventDefault(); }}
    >
      {children}
    </div>
  );
}
