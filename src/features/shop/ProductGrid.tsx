import { Children, type ReactNode } from "react";

/**
 * Product grid: two independent columns on phones, so a short details block does not leave a gap under a tall card
 * (like SHEIN). Cards alternate columns, which keeps the reading order and infinite scroll unchanged.
 * From md up the columns drop away and the cards sit in the same CSS grid as before.
 */
export default function ProductGrid({ children, className = "" }: { children: ReactNode; className?: string }) {
  const items = Children.toArray(children);
  const column = (offset: number) =>
    items
      .filter((_, i) => i % 2 === offset)
      .map((child, i) => (
        <div key={i} className="md:h-full" style={{ order: i * 2 + offset }}>{child}</div>
      ));

  return (
    <div className={`flex gap-1.5 md:grid md:auto-rows-fr ${className}`}>
      <div className="flex-1 min-w-0 flex flex-col gap-1.5 md:contents">{column(0)}</div>
      <div className="flex-1 min-w-0 flex flex-col gap-1.5 md:contents">{column(1)}</div>
    </div>
  );
}
