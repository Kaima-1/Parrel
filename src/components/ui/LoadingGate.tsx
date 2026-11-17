"use client";

import { useEffect, useState } from "react";

// A loading screen should appear when something is really loading, not flash on every tap.
// - On a fresh load or a browser refresh it shows straight away.
// - While moving around the app it waits a moment, so quick loads never show it at all.
// Pages call markAppWarm() once the first screen has been used (see NavigationState).

let warm = false;
export const markAppWarm = () => { warm = true; };

export default function LoadingGate({ children, delay = 220 }: { children: React.ReactNode; delay?: number }) {
  const [show, setShow] = useState(() => !warm);
  useEffect(() => {
    if (show) return;
    const t = setTimeout(() => setShow(true), delay);
    return () => clearTimeout(t);
  }, [show, delay]);
  return show ? <>{children}</> : null;
}
