"use client";

import { useLongPress } from "@/hooks/useLongPress";

interface Props {
  onLongPress: () => void;
  className?: string;
  children: React.ReactNode;
  ms?: number;
  /** A normal tap. It never fires after a long press. */
  onClick?: () => void;
  role?: string;
  tabIndex?: number;
}

// Wraps content so that pressing and holding on a phone fires onLongPress, with a small squeeze animation,
// a haptic tap, and no text selection or browser menu. Taps still work normally.
export default function LongPressArea({ onLongPress, className = "", children, ms = 450, onClick, role, tabIndex }: Props) {
  const { pressing, bind } = useLongPress({ onLongPress, ms });
  return (
    <div
      {...bind}
      onClick={onClick}
      role={role}
      tabIndex={tabIndex}
      className={`touch-nosel transition-transform duration-200 ease-out ${pressing ? "scale-[0.97] opacity-80" : ""} ${className}`}
    >
      {children}
    </div>
  );
}
