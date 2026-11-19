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

// Screen readers hear one short message instead of a pile of empty boxes
export function SkeletonRoot({ children, label = "Loading" }: { children: React.ReactNode; label?: string }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className="w-full min-w-0">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
