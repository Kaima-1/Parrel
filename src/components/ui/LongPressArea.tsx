"use client";

import { useLongPress } from "@/hooks/useLongPress";

interface Props {
  onLongPress: () => void;
  className?: string;
  children: React.ReactNode;
  ms?: number;
}

// Wraps content so that pressing and holding on a phone fires onLongPress, with a small squeeze animation
// and no text selection or browser menu. Taps still work normally.
export default function LongPressArea({ onLongPress, className = "", children, ms = 450 }: Props) {
  const { pressing, bind } = useLongPress({ onLongPress, ms });
  return (
    <div
      {...bind}
      className={`touch-nosel transition-transform duration-200 ease-out ${pressing ? "scale-[0.97] opacity-80" : ""} ${className}`}
    >
      {children}
    </div>
  );
}
