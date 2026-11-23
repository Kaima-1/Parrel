"use client";

import { classifyMessage, previewMessage, useLookup } from "@/features/chat/SharedPreview";
import { productImages } from "@/lib/format";
import CachedImage from "@/components/ui/CachedImage";
import { isVideoUrl } from "@/lib/social";

const clip = (t: string, n = 90) => { const x = (t || "").replace(/\s+/g, " ").trim(); return x.length > n ? `${x.slice(0, n).trimEnd()}...` : x; };

const ICON = {
  mic: "M19 11a7 7 0 01-14 0m7 7v3m-4 0h8M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3z",
  file: "M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z",
  lock: "M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  store: "M3 9l1.6-5h14.8L21 9M3 9v11h18V9M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0",
  post: "M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z",
};

/** Everything a reply needs to show about the message it answers: a picture, a short line, and which kind it is. */
export function useReplyInfo(m: any) {
  const atts: any[] = m?.attachments || [];
  const info = atts.length === 0 ? classifyMessage(m?.content || "") : { kind: null as any, id: undefined as string | undefined };
  const { data } = useLookup(info.kind === "post" || info.kind === "product" || info.kind === "store" ? info.kind : null, info.id);
  const secret = atts.length > 0 && (m?.view_mode || "keep") !== "keep";

  let thumb: string | null = null;
  let video = false;
  let icon: string | null = null;
  let label = clip(previewMessage(m));
  let kind = "";

  const media = atts.find((a) => a.kind === "image" || a.kind === "video");
  if (secret) { icon = ICON.lock; }
  else if (media) { thumb = media.url; video = media.kind === "video"; }
  else if (atts[0]?.kind === "audio") { icon = ICON.mic; }
  else if (atts[0]?.kind === "file") { icon = ICON.file; }
  else if (info.kind === "image" || info.kind === "video") { thumb = (m.content || "").trim().split("\n")[0]; video = info.kind === "video"; }
  else if (info.kind === "post") {
    kind = "Post";
    const first = data?.image_urls?.[0] || data?.image_url || null;
    if (first) { thumb = first; video = isVideoUrl(first); } else icon = ICON.post;
    const author = Array.isArray(data?.profiles) ? data.profiles[0] : data?.profiles;
    label = data ? clip(`${author?.username ? `@${author.username}: ` : ""}${data.content || "Shared a post"}`) : "Shared a post";
  } else if (info.kind === "product") {
    kind = "Product";
    thumb = data ? productImages(data)[0] || null : null;
    if (!thumb) icon = ICON.store;
    label = data?.title ? clip(data.title) : "Shared a product";
  } else if (info.kind === "store") {
    kind = "Store";
    thumb = data?.logo_url || null;
    if (!thumb) icon = ICON.store;
    label = data?.name ? clip(data.name) : "Shared a store";
  }
  return { thumb, video, icon, label, kind, secret };
}

function Thumb({ thumb, video, icon, size }: { thumb: string | null; video: boolean; icon: string | null; size: number }) {
  if (!thumb && !icon) return null;
  return (
    <span className="relative rounded-lg overflow-hidden bg-black/10 dark:bg-white/10 shrink-0 flex items-center justify-center" style={{ width: size, height: size }}>
      {thumb
        ? (video ? <video src={`${thumb}#t=0.1`} muted playsInline preload="metadata" className="w-full h-full object-cover" /> : <CachedImage src={thumb} alt="" className="w-full h-full object-cover" />)
        : <svg className="w-[55%] h-[55%] opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={icon!} /></svg>}
      {thumb && video && <span className="absolute inset-0 flex items-center justify-center"><span className="w-4 h-4 rounded-full bg-black/55 flex items-center justify-center"><svg className="w-2.5 h-2.5 text-white ml-px" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span></span>}
    </span>
  );
}

/** The small quote shown above a bubble that is a reply. Tap it to jump to the original. */
export function ReplyQuote({ replyTo, isMe }: { replyTo: any; isMe: boolean }) {
  const r = useReplyInfo(replyTo);
  const jump = () => {
    const el = document.getElementById(`msg-${replyTo.id}`);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.remove("msg-flash");
    void el.offsetWidth;
    el.classList.add("msg-flash");
  };
  return (
    <button onClick={jump} className={`max-w-[78%] md:max-w-[55%] mb-[-10px] pl-2 pr-3.5 pt-2 pb-4 rounded-[18px] text-xs text-left flex items-center gap-2 bg-black/[0.06] dark:bg-white/10 text-gray-600 dark:text-gray-300 press ${isMe ? "self-end" : "self-start"}`}>
      <span className={`w-[3px] self-stretch rounded-full shrink-0 ${isMe ? "bg-[var(--bubble-me)]" : "bg-gray-400"}`} />
      {!r.secret && <Thumb thumb={r.thumb} video={r.video} icon={r.icon} size={36} />}
      {r.secret && <Thumb thumb={null} video={false} icon={r.icon} size={36} />}
      <span className="min-w-0">
        {r.kind && <span className="block text-[10px] font-bold uppercase tracking-wide opacity-60">{r.kind}</span>}
        <span className="block line-clamp-2 break-words">{r.label}</span>
      </span>
    </button>
  );
}

/** The bar above the message box while you are writing a reply */
export function ReplyBar({ replyTo, who, onCancel }: { replyTo: any; who: string; onCancel: () => void }) {
  const r = useReplyInfo(replyTo);
  return (
    <div className="mx-3 md:mx-4 mb-1 pl-3 pr-2 py-2 rounded-2xl bg-black/[0.05] dark:bg-white/10 flex items-center gap-3 shrink-0 anim-fade">
      <span className="w-[3px] self-stretch rounded-full bg-[var(--accent)]" />
      <Thumb thumb={r.secret ? null : r.thumb} video={r.video} icon={r.icon} size={42} />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold text-[var(--accent)] truncate">Replying to {who}{r.kind ? ` · ${r.kind}` : ""}</p>
        <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-1 break-words">{r.label}</p>
      </div>
      <button onClick={onCancel} aria-label="Cancel reply" className="w-8 h-8 rounded-full flex items-center justify-center text-gray-500 press shrink-0"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 18L18 6M6 6l12 12" /></svg></button>
    </div>
  );
}
