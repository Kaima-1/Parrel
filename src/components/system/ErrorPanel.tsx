"use client";
import Link from "next/link";

export interface ErrorPanelProps {
  retry: () => void;
  title?: string;
  message?: string;
  homeHref?: string;
  homeLabel?: string;
  /** Compact version for a failed dashboard pane; the page version is centred and full height. */
  compact?: boolean;
}

export default function ErrorPanel({
  retry,
  title = "Something went wrong",
  message = "We have been told about it. Try again, and if it keeps happening, come back in a little while.",
  homeHref,
  homeLabel = "Go home",
  compact = false,
}: ErrorPanelProps) {
  const Heading = compact ? "h2" : "h1";
  return (
    <div className={compact ? "ui-card p-6 text-center" : "min-h-[70vh] flex flex-col items-center justify-center text-center px-6"}>
      {!compact && <p className="text-5xl mb-3" aria-hidden="true">:(</p>}
      <Heading className={compact ? "text-base font-black" : "text-xl font-black"}>{title}</Heading>
      <p className={`text-sm text-gray-500 mt-1 max-w-sm ${compact ? "mx-auto" : ""}`}>{message}</p>
      <div className={`flex gap-3 mt-6 ${compact ? "justify-center" : ""}`}>
        <button onClick={retry} className="h-11 px-6 rounded-full bg-black text-white dark:bg-white dark:text-black font-bold text-sm">Try again</button>
        {homeHref && <Link href={homeHref} className="h-11 px-6 rounded-full border border-gray-300 dark:border-gray-700 font-semibold text-sm flex items-center">{homeLabel}</Link>}
      </div>
    </div>
  );
}
