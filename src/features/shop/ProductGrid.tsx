import { Children, type ReactNode, isValidElement, cloneElement } from "react";

/**
 * Product grid: two independent columns on phones for masonry effect (short details don't leave gaps
 * under tall cards). From md up, cards sit in 200px columns (the store page layout), which is the default.
 * Cards alternate columns on mobile to maintain reading order and work with infinite scroll.
 */
export default function ProductGrid({ children, className = "" }: { children: ReactNode; className?: string }) {
  const items = Children.toArray(children);
  // Page-specific margins can be passed without losing the default columns; a page that sets its own md columns wins.
  const layout = className.includes("md:grid-cols") ? "" : "md:grid-cols-[repeat(auto-fill,200px)] md:gap-4";
  const column = (offset: number, isRight: boolean) =>
    items
      .filter((_, i) => i % 2 === offset)
      .map((child, i) => {
        const childKey = (child as { key?: string | number }).key ?? `idx-${i}`;
        const element = isValidElement(child) ? cloneElement(child, { isRightColumn: isRight } as Record<string, unknown>) : child;
        return <div key={childKey} className="md:h-full" style={{ order: i * 2 + offset }}>{element}</div>;
      });

  return (
    <div className={`flex gap-1.5 md:grid md:auto-rows-fr ${layout} ${className}`}>
      <div className="flex-1 min-w-0 flex flex-col gap-1.5 md:contents">{column(0, false)}</div>
      <div className="flex-1 min-w-0 flex flex-col gap-1.5 md:contents">{column(1, true)}</div>
    </div>
  );
}
