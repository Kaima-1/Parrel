"use client";

import { useState } from "react";
import AttachmentViewer from "@/features/chat/media/AttachmentViewer";
import type { Attachment } from "@/features/chat/media/types";
import { isVideoUrl } from "@/lib/social";
import { PLAY_D } from "@/components/ui/icons";

import CachedImage from "@/components/ui/CachedImage";
/** A row of small pictures or videos that open in the plain viewer (swipe between them, no save button). Used for evidence and review photos. */
export default function PhotoStrip({ urls, size = 64, className = "" }: { urls: string[]; size?: number; className?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!urls?.length) return null;
  const items: Attachment[] = urls.map((u) => ({ url: u, kind: isVideoUrl(u) ? "video" : "image" } as Attachment));
  return (
    <>
      <div className={`flex flex-wrap gap-2 ${className}`}>
        {urls.map((u, i) => (
          <button key={u} type="button" onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1}`} style={{ width: size, height: size }} className="relative rounded-2xl overflow-hidden bg-black/10 dark:bg-white/10 shrink-0 active:opacity-80">
            {isVideoUrl(u) ? (
              <>
                <video src={`${u}#t=0.1`} muted playsInline preload="metadata" className="w-full h-full object-cover" />
                <span className="absolute inset-0 flex items-center justify-center"><span className="w-7 h-7 rounded-full bg-black/55 flex items-center justify-center"><svg className="w-3.5 h-3.5 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d={PLAY_D} /></svg></span></span>
              </>
            ) : (
              <CachedImage src={u} alt="" className="w-full h-full object-cover" />
            )}
          </button>
        ))}
      </div>
      {open !== null && <AttachmentViewer simple items={items} start={open} onClose={() => setOpen(null)} />}
    </>
  );
}
