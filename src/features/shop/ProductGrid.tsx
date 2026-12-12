import { Children, type ReactNode } from "react";

/**
 * Product grid: two independent columns on phones for masonry effect (short details don't leave gaps
 * under tall cards). From md up, CSS grid provides balanced columns for tablets and desktop.
 * Cards alternate columns on mobile to maintain reading order and work with infinite scroll.
 */
export default function ProductGrid({ children, className = "" }: { children: ReactNode; className?: string }) {
  const items = Children.toArray(children);
  const column = (offset: number) =>
    items
      .filter((_, i) => i % 2 === offset)
      .map((child, i) => {
        const childKey = (child as { key?: string | number }).key ?? `idx-${i}`;
        return <div key={childKey} className="md:h-full" style={{ order: i * 2 + offset }}>{child}</div>;
      });

  return (
    <div className={`flex gap-1.5 md:grid md:grid-cols-3 md:auto-rows-fr ${className}`}>
      <div className="flex-1 min-w-0 flex flex-col gap-1.5 md:contents">{column(0)}</div>
      <div className="flex-1 min-w-0 flex flex-col gap-1.5 md:contents">{column(1)}</div>
    </div>
  );
}
