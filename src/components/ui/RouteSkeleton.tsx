/** A grey placeholder shown while a page loads on a slow connection. It has no logic, so it appears at once. */
export default function RouteSkeleton({ variant = "list" }: { variant?: "list" | "grid" | "detail" }) {
  const bar = "bg-gray-200 dark:bg-gray-800 rounded-xl animate-pulse";
  return (
    <div className="max-w-3xl mx-auto w-full p-4 space-y-4" role="status" aria-label="Loading">
      <div className={`${bar} h-8 w-40`} />
      {variant === "grid" && <div className="grid grid-cols-2 md:grid-cols-3 gap-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className={`${bar} aspect-square`} />)}</div>}
      {variant === "detail" && (<><div className={`${bar} aspect-square w-full`} /><div className={`${bar} h-6 w-2/3`} /><div className={`${bar} h-5 w-1/3`} /><div className={`${bar} h-24 w-full`} /></>)}
      {variant === "list" && Array.from({ length: 5 }).map((_, i) => <div key={i} className={`${bar} h-20 w-full`} />)}
    </div>
  );
}
