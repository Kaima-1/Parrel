"use client";
import { useEffect } from "react";
import Link from "next/link";
import { reportError } from "@/lib/reportError";

export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { reportError(error, "page"); }, [error]);
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-6">
      <p className="text-5xl mb-3">:(</p>
      <h1 className="text-xl font-black">Something went wrong</h1>
      <p className="text-sm text-gray-500 mt-1 max-w-sm">We have been told about it. Try again, and if it keeps happening, come back in a little while.</p>
      <div className="flex gap-3 mt-6">
        <button onClick={reset} className="h-11 px-6 rounded-full bg-black text-white dark:bg-white dark:text-black font-bold text-sm">Try again</button>
        <Link href="/" className="h-11 px-6 rounded-full border border-gray-300 dark:border-gray-700 font-semibold text-sm flex items-center">Go home</Link>
      </div>
    </div>
  );
}
