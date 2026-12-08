"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useIsoLayoutEffect } from "@/hooks/useIsoLayoutEffect";
import { hasSeenPage } from "@/lib/seenPages";

// Building blocks for loading screens. Everything shimmers together and respects dark mode and reduced motion.

export function Skeleton({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return <div aria-hidden className={`skeleton rounded-md ${className}`} style={style} />;
}

export function SkeletonCircle({ size = 40, className = "" }: { size?: number; className?: string }) {
  return <div aria-hidden className={`skeleton rounded-full shrink-0 ${className}`} style={{ width: size, height: size }} />;
}

// Text lines of different widths, the last one shorter like a real paragraph
export function SkeletonLines({ lines = 3, className = "" }: { lines?: number; className?: string }) {
  return (
    <div aria-hidden className={`space-y-2 ${className}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className="h-3" style={{ width: i === lines - 1 && lines > 1 ? "62%" : "100%" }} />
      ))}
    </div>
  );
}

// Screen readers hear one short message instead of a pile of empty boxes.
// A page that has been seen is "warm": it may hide its skeleton for the first 1.5 seconds.
// After that, or when offline, the skeleton must show to prevent a blank content area.
export function SkeletonRoot({ children, label = "Loading" }: { children: React.ReactNode; label?: string }) {
  const path = usePathname() || "/";
  const [warm, setWarm] = useState(() => hasSeenPage(path));
  useIsoLayoutEffect(() => { setWarm(hasSeenPage(path)); }, [path]);
  const [showSkeleton, setShowSkeleton] = useState(() => {
    if (!warm) return true;
    if (typeof navigator !== "undefined" && !navigator.onLine) return true;
    return false;
  });
  useIsoLayoutEffect(() => {
    if (!warm) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setShowSkeleton(true);
      return;
    }
    const t = setTimeout(() => setShowSkeleton(true), 1500);
    return () => clearTimeout(t);
  }, [warm]);
  return (
    <div role="status" aria-busy="true" aria-live="polite" suppressHydrationWarning style={showSkeleton ? {} : { visibility: "hidden" }} className="w-full min-w-0">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
