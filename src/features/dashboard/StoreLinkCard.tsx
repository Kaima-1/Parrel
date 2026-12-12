"use client";
import { useState } from "react";
import Link from "next/link";
import { shareNative } from "@/lib/share";

export interface StoreLinkCardProps {
  handle: string;
  published: boolean;
}

/** The store address, ready to copy or share, so a seller can paste it into WhatsApp, Instagram or a bio. */
export default function StoreLinkCard({ handle, published }: StoreLinkCardProps) {
  const [note, setNote] = useState("");
  const url = () => `${window.location.origin}/store/${handle}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(url()); setNote("Link copied"); } catch { setNote("Could not copy. Press and hold the link."); }
    setTimeout(() => setNote(""), 2000);
  };
  const share = async () => {
    if ((await shareNative({ title: "My Parrel store", url: url() })) === "shared") return;
    copy();
  };
  return (
    <div className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-4 md:p-5 flex flex-wrap items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-xs uppercase tracking-wider font-bold text-gray-500">Your store link</p>
        <p className="font-mono text-sm truncate">/store/{handle}</p>
        {!published && <p className="text-xs text-orange-600 mt-0.5">Your store is not public yet, so shoppers cannot open this link.</p>}
        {note && <p className="text-xs text-green-600 mt-0.5">{note}</p>}
      </div>
      <div className="flex gap-2 shrink-0">
        <Link href={`/store/${handle}`} className="h-9 px-4 rounded-full border border-gray-300 dark:border-gray-700 text-sm font-semibold flex items-center">View</Link>
        <button onClick={copy} className="h-9 px-4 rounded-full border border-gray-300 dark:border-gray-700 text-sm font-semibold">Copy</button>
        <button onClick={share} className="h-9 px-4 rounded-full bg-[var(--accent)] text-white text-sm font-bold">Share</button>
      </div>
    </div>
  );
}
