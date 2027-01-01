"use client";
import { Children, type ReactNode, isValidElement, cloneElement, useEffect, useState } from "react";
import { mediaQuery } from "@/lib/deviceMedia";

/**
 * Product grid: independent columns on phones for masonry effect (short details don't leave gaps
 * under tall cards): two columns below sm, three from sm up. From md up, cards return to compact
 * 200px auto-filled columns, centered when the row can't hold another card.
 * Cards alternate columns on mobile to maintain reading order and work with infinite scroll.
 */
export default function ProductGrid({ children, className = "" }: { children: ReactNode; className?: string }) {
  const items = Children.toArray(children);
  const [cols, setCols] = useState(2);

  useEffect(() => {
    const mq = mediaQuery("(min-width: 640px)");
    const sync = () => setCols(mq.matches ? 3 : 2);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Page-specific margins can be passed without losing the default columns; a page that sets its own md columns wins.
  const layout = className.includes("md:grid-cols") ? "" : "md:grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] md:gap-5 xl:gap-6";
  const column = (offset: number) =>
    items
      .filter((_, i) => i % cols === offset)
      .map((child, i) => {
        const childKey = (child as { key?: string | number }).key ?? `idx-${i}`;
        const element = isValidElement(child) ? cloneElement(child, { isRightColumn: offset === cols - 1 } as Record<string, unknown>) : child;
        return <div key={childKey} className="md:h-full" style={{ order: i * cols + offset }}>{element}</div>;
      });

  return (
    <div className={`flex gap-1.5 md:grid md:auto-rows-fr ${layout} ${className}`}>
      {Array.from({ length: cols }, (_, offset) => (
        <div key={offset} className="flex-1 min-w-0 flex flex-col gap-1.5 md:contents">{column(offset)}</div>
      ))}
    </div>
  );
}
