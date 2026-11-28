import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-6">
      <p className="text-6xl font-black mb-2">404</p>
      <h1 className="text-xl font-black">We could not find that page</h1>
      <p className="text-sm text-gray-500 mt-1 max-w-sm">The link may be old, or the post, product or store may have been removed.</p>
      <div className="flex gap-3 mt-6">
        <Link href="/" className="h-11 px-6 rounded-full bg-black text-white dark:bg-white dark:text-black font-bold text-sm flex items-center">Go home</Link>
        <Link href="/explore" className="h-11 px-6 rounded-full border border-gray-300 dark:border-gray-700 font-semibold text-sm flex items-center">Explore</Link>
      </div>
    </div>
  );
}
