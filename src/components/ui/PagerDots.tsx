// The little dots from the home feed, for anything with several pages. Never more than 5 show:
// the window slides along and small dots at the edge hint that there is more.
const MAX_DOTS = 5;

export function windowDots(count: number, index: number) {
  if (count <= MAX_DOTS) return Array.from({ length: count }, (_, i) => ({ i, small: false }));
  const start = Math.min(Math.max(index - 2, 0), count - MAX_DOTS);
  return Array.from({ length: MAX_DOTS }, (_, k) => ({
    i: start + k,
    small: (k === 0 && start > 0) || (k === MAX_DOTS - 1 && start + MAX_DOTS < count),
  }));
}

export default function PagerDots({ count, index, active = true, tone = "auto" }: { count: number; index: number; active?: boolean; tone?: "auto" | "light" | "dark" }) {
  // Keeps its height when empty, so pills with and without dots are always the same size
  const on = tone === "light" ? "bg-white" : tone === "dark" ? "bg-black" : "bg-white dark:bg-black";
  const off = tone === "light" ? "bg-white/45" : tone === "dark" ? "bg-black/30" : "bg-white/45 dark:bg-black/30";
  return (
    <span aria-hidden className="flex items-center justify-center gap-1 h-1.5">
      {active && count > 1 && windowDots(count, index).map((d) => (
        <span key={d.i} className={`rounded-full transition-all duration-200 ${d.small ? "w-1 h-1" : "w-1.5 h-1.5"} ${d.i === index ? on : off}`} />
      ))}
    </span>
  );
}
