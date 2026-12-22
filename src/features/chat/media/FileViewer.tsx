"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Attachment, formatBytes } from "@/features/chat/media/types";
import { embedViewerUrl, isMobileViewer, previewKind } from "@/features/chat/media/preview";
import { downloadFile } from "@/lib/download";
import { formatSentAt } from "@/lib/dayLabel";
import { ARROW_LEFT_D, MESSAGE_D, MORE_D, SAVE_D, SHARE_D, TRASH_D } from "@/components/ui/icons";

interface Props {
  file: Attachment;
  onClose: () => void;
  onShare?: (file: Attachment) => void;
  onGoToMessage?: (messageId: string) => void;
  onDelete?: (messageId: string) => void;
}

const ext = (name = "") => (name.split(".").pop() || "").toLowerCase();

// Colour and short label for a kind of file, so a list of files can be told apart at a glance
function describe(name = "", mime = "") {
  const e = ext(name);
  const kind = previewKind(name, mime);
  if (kind === "pdf") return { label: "PDF", tint: "bg-red-500", kind };
  if (/^(docx?|rtf|odt)$/.test(e)) return { label: "DOC", tint: "bg-blue-500", kind };
  if (/^(xlsx?|csv|ods)$/.test(e)) return { label: e === "csv" ? "CSV" : "XLS", tint: "bg-green-600", kind };
  if (/^(pptx?|odp|key)$/.test(e)) return { label: "PPT", tint: "bg-orange-500", kind };
  if (/^(zip|rar|7z|tar|gz)$/.test(e)) return { label: "ZIP", tint: "bg-gray-500", kind };
  if (kind === "text") return { label: (e || "TXT").toUpperCase().slice(0, 4), tint: "bg-violet-500", kind };
  return { label: (e || "FILE").toUpperCase().slice(0, 4), tint: "bg-slate-500", kind };
}

export const fileInfo = describe;

const Ico = ({ d, cls = "w-6 h-6" }: { d: string; cls?: string }) => (
  <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={d} /></svg>
);

// Opens a file sent in chat in the same full-screen chrome as the photo and video viewer.
// PDFs, Office documents, text and images are previewed in place; everything else gets a clear card.
// Actions sit in one bar at the bottom, where a thumb reaches them.
export default function FileViewer({ file, onClose, onShare, onGoToMessage, onDelete }: Props) {
  const d = describe(file.name, file.mime);
  const meta = file.meta;
  const mobile = isMobileViewer(
    typeof navigator === "undefined" ? "" : navigator.userAgent,
    typeof navigator === "undefined" ? "" : navigator.platform,
    typeof navigator === "undefined" ? 0 : navigator.maxTouchPoints,
  );
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState("");
  const [menu, setMenu] = useState(false);
  const tooBig = !!(file.size && file.size > 300_000);

  useEffect(() => {
    if (d.kind !== "text" || tooBig) return;
    let cancelled = false;
    fetch(file.url).then((r) => r.text()).then((t) => { if (!cancelled) setText(t.slice(0, 60_000)); }).catch(() => !cancelled && setFailed(true));
    return () => { cancelled = true; };
  }, [file.url, tooBig, d.kind]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { if (menu) setMenu(false); else onClose(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu, onClose]);

  const flash = (msg: string) => { setNote(msg); setTimeout(() => setNote(""), 1800); };
  const save = async () => {
    flash("Saving...");
    const r = await downloadFile(file.url, file.name || "file");
    flash(r === "failed" ? "Could not save" : r === "shared" ? "" : "Saved");
  };
  const when = meta ? formatSentAt(meta.at) : "";
  const action = (label: string, p: string, fn: () => void, danger = false) => (
    <button onClick={fn} className={`flex-1 flex flex-col items-center gap-1 py-2 min-h-[56px] active:opacity-60 ${danger ? "text-red-400" : "text-white"}`}>
      <Ico d={p} />
      <span className="text-[11px] font-medium">{label}</span>
    </button>
  );

  return createPortal((
    <div data-viewer className="fixed inset-0 z-[220] bg-[#000017] text-white flex flex-col anim-fade">
      <header className="shrink-0 relative z-20 flex items-center gap-1 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-3 bg-gradient-to-b from-black/80 to-transparent">
        <button onClick={onClose} aria-label="Back" className="w-11 h-11 rounded-full flex items-center justify-center active:bg-white/15"><Ico d={ARROW_LEFT_D} cls="w-7 h-7" /></button>
        <div className="min-w-0 flex-1 px-1">
          <p className="font-semibold truncate leading-tight">{file.name || "File"}</p>
          <p className="text-xs text-white/70 truncate">{[meta ? (meta.mine ? "You" : meta.senderName) : "", d.label, formatBytes(file.size), when].filter(Boolean).join(" · ")}</p>
        </div>
        {meta && onGoToMessage && (
          <div className="relative">
            <button onClick={() => setMenu((m) => !m)} aria-label="More" className="w-11 h-11 rounded-full flex items-center justify-center active:bg-white/15"><Ico d={MORE_D} /></button>
            {menu && (
              <>
                <div className="fixed inset-0" onClick={() => setMenu(false)} />
                <div className="absolute right-0 top-12 w-[220px] rounded-2xl border border-white/10 shadow-2xl anim-pop text-white overflow-hidden" style={{ background: "rgba(28,28,48,.96)" }}>
                  <button onClick={() => { setMenu(false); onGoToMessage(meta.messageId); }} className="w-full h-12 px-4 flex items-center justify-between text-[16px] text-left active:bg-white/10">
                    <span>Show in chat</span><Ico d={MESSAGE_D} cls="w-5 h-5 opacity-80" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </header>

      <div className="flex-1 min-h-0 relative overflow-hidden">
        {d.kind === "pdf" || d.kind === "office" ? (
          <iframe src={embedViewerUrl(d.kind, file.url, mobile)} title={file.name || "Document"} allowFullScreen className="absolute inset-0 w-full h-full bg-white" />
        ) : d.kind === "image" ? (
          <div className="w-full h-full flex items-center justify-center">
            <img src={file.url} alt={file.name || "Image"} draggable={false} className="max-w-full max-h-full object-contain" />
          </div>
        ) : d.kind === "text" && text !== null ? (
          <div className="w-full h-full overflow-y-auto">
            <pre className="p-4 text-[13px] leading-relaxed whitespace-pre-wrap break-words font-mono text-white/90">{text}</pre>
          </div>
        ) : (
          <div className="min-h-full flex flex-col items-center justify-center text-center px-8 py-10">
            <div className={`w-24 h-28 rounded-2xl ${d.tint} flex items-end justify-center pb-3 shadow-xl relative`}>
              <span className="absolute top-0 right-0 w-7 h-7 bg-black/25 rounded-bl-2xl rounded-tr-2xl" />
              <span className="text-lg font-black tracking-wide">{d.label}</span>
            </div>
            <h2 className="mt-6 text-lg font-bold break-all max-w-sm">{file.name || "File"}</h2>
            <p className="mt-1 text-sm text-white/60">{[d.label, formatBytes(file.size)].filter(Boolean).join(" · ")}</p>
            {(d.kind === "text" && (failed || tooBig)) && <p className="mt-4 text-sm text-white/60">This file cannot be previewed here.</p>}
            {d.kind === "text" && text === null && !failed && !tooBig && <div className="mt-6 skeleton h-4 w-40 rounded-full" />}
            {d.kind === "other" && <p className="mt-6 text-sm text-white/50 max-w-xs">There is no preview for this kind of file. Open it in another app or save it to your device.</p>}
          </div>
        )}
      </div>

      {note && <div className="absolute bottom-28 left-1/2 -translate-x-1/2 z-30 px-4 min-h-[40px] flex items-center rounded-full bg-black/55 text-white backdrop-blur-xl border border-white/15 text-[13.5px] font-semibold anim-pop">{note}</div>}

      <div className="shrink-0 bg-gradient-to-t from-black via-black/90 to-transparent pt-4">
        <div className="max-w-lg mx-auto flex items-center px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <a href={file.url} target="_blank" rel="noopener noreferrer" className="flex-1 flex flex-col items-center gap-1 py-2 min-h-[56px] active:opacity-60">
            <Ico d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            <span className="text-[11px] font-medium">Open</span>
          </a>
          {action("Save", SAVE_D, save)}
          {onShare && action("Share", SHARE_D, () => onShare(file))}
          {meta && onDelete && action("Delete", TRASH_D, () => onDelete(meta.messageId), true)}
        </div>
      </div>
    </div>
  ), document.body);
}
