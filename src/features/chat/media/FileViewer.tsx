"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Attachment, formatBytes } from "@/features/chat/media/types";
import { downloadFile } from "@/lib/download";
import { formatSentAt } from "@/lib/dayLabel";

interface Props {
  file: Attachment;
  onClose: () => void;
  onShare?: (file: Attachment) => void;
  onGoToMessage?: (messageId: string) => void;
  onDelete?: (messageId: string) => void;
}

const TEXT_EXT = /\.(txt|md|csv|json|log|xml|html?|css|js|jsx|ts|tsx|php|py|java|c|cpp|cs|sql|yml|yaml|ini|env)$/i;

const ext = (name = "") => (name.split(".").pop() || "").toLowerCase();

// Colour and short label for a kind of file, so a list of files can be told apart at a glance
function describe(name = "", mime = "") {
  const e = ext(name);
  if (e === "pdf" || mime === "application/pdf") return { label: "PDF", tint: "bg-red-500", kind: "pdf" as const };
  if (/^(docx?|rtf|odt)$/.test(e)) return { label: "DOC", tint: "bg-blue-500", kind: "other" as const };
  if (/^(xlsx?|csv|ods)$/.test(e)) return { label: e === "csv" ? "CSV" : "XLS", tint: "bg-green-600", kind: e === "csv" ? "text" as const : "other" as const };
  if (/^(pptx?|odp|key)$/.test(e)) return { label: "PPT", tint: "bg-orange-500", kind: "other" as const };
  if (/^(zip|rar|7z|tar|gz)$/.test(e)) return { label: "ZIP", tint: "bg-gray-500", kind: "other" as const };
  if (TEXT_EXT.test(name) || mime.startsWith("text/")) return { label: (e || "TXT").toUpperCase().slice(0, 4), tint: "bg-violet-500", kind: "text" as const };
  return { label: (e || "FILE").toUpperCase().slice(0, 4), tint: "bg-slate-500", kind: "other" as const };
}

export const fileInfo = describe;

// Opens a file sent in chat. PDFs and text files are shown right here, everything else gets a clear card with its details.
// Actions sit in one bar at the bottom, where a thumb reaches them.
export default function FileViewer({ file, onClose, onShare, onGoToMessage, onDelete }: Props) {
  const d = describe(file.name, file.mime);
  const meta = file.meta;
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (d.kind !== "text" || (file.size && file.size > 300_000)) return;
    let cancelled = false;
    fetch(file.url).then((r) => r.text()).then((t) => { if (!cancelled) setText(t.slice(0, 60_000)); }).catch(() => !cancelled && setFailed(true));
    return () => { cancelled = true; };
  }, [file.url, file.size, d.kind]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = async () => {
    setNote("Saving...");
    const r = await downloadFile(file.url, file.name || "file");
    setNote(r === "failed" ? "Could not save" : r === "shared" ? "" : "Saved");
    setTimeout(() => setNote(""), 1800);
  };
  const when = meta ? formatSentAt(meta.at) : "";

  const btn = "flex-1 flex flex-col items-center gap-1 py-2 min-h-[56px] active:opacity-60";
  const Ico = ({ p }: { p: string }) => <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={p} /></svg>;

  return createPortal((
    <div data-viewer className="fixed inset-0 z-[220] bg-[#0A084B] text-white flex flex-col anim-fade">
      <header className="shrink-0 flex items-center gap-2 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 border-b border-white/10">
        <button onClick={onClose} aria-label="Back" className="w-11 h-11 rounded-full flex items-center justify-center active:bg-white/15"><svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
        <div className="min-w-0 flex-1">
          <p className="font-semibold truncate leading-tight">{file.name || "File"}</p>
          <p className="text-xs text-white/60 truncate">{[meta ? (meta.mine ? "You" : meta.senderName) : "", when].filter(Boolean).join(" · ")}</p>
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {d.kind === "pdf" ? (
          <iframe src={file.url} title={file.name || "PDF"} className="w-full h-full bg-white" />
        ) : d.kind === "text" && text !== null ? (
          <pre className="p-4 text-[13px] leading-relaxed whitespace-pre-wrap break-words font-mono text-white/90">{text}</pre>
        ) : (
          <div className="min-h-full flex flex-col items-center justify-center text-center px-8 py-10">
            <div className={`w-24 h-28 rounded-2xl ${d.tint} flex items-end justify-center pb-3 shadow-xl relative`}>
              <span className="absolute top-0 right-0 w-7 h-7 bg-black/25 rounded-bl-2xl rounded-tr-2xl" />
              <span className="text-lg font-black tracking-wide">{d.label}</span>
            </div>
            <h2 className="mt-6 text-lg font-bold break-all max-w-sm">{file.name || "File"}</h2>
            <p className="mt-1 text-sm text-white/60">{[d.label, formatBytes(file.size)].filter(Boolean).join(" · ")}</p>
            {d.kind === "text" && failed && <p className="mt-4 text-sm text-white/60">This file cannot be previewed here.</p>}
            {d.kind === "text" && text === null && !failed && !(file.size && file.size > 300_000) && <div className="mt-6 skeleton h-4 w-40 rounded-full" />}
            {!(d.kind === "text" && text !== null) && <p className="mt-6 text-sm text-white/50 max-w-xs">There is no preview for this kind of file. Open it in another app or save it to your device.</p>}
          </div>
        )}
      </div>

      {note && <div className="absolute bottom-28 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-white text-black text-sm font-semibold anim-pop">{note}</div>}

      <div className="shrink-0 border-t border-white/10 bg-[#0A084B] px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="max-w-lg mx-auto flex items-center">
          <a href={file.url} target="_blank" rel="noopener noreferrer" className={btn}><Ico p="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /><span className="text-[11px] font-medium">Open</span></a>
          <button onClick={save} className={btn}><Ico p="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /><span className="text-[11px] font-medium">Save</span></button>
          {onShare && <button onClick={() => onShare(file)} className={btn}><Ico p="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /><span className="text-[11px] font-medium">Share</span></button>}
          {meta && onGoToMessage && <button onClick={() => onGoToMessage(meta.messageId)} className={btn}><Ico p="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 01-4-.83L3 20l1.3-3.9A7.6 7.6 0 013 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /><span className="text-[11px] font-medium">Message</span></button>}
          {meta && onDelete && <button onClick={() => onDelete(meta.messageId)} className={`${btn} text-red-400`}><Ico p="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /><span className="text-[11px] font-medium">Delete</span></button>}
        </div>
      </div>
    </div>
  ), document.body);
}
