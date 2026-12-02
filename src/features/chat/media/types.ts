export type AttachmentKind = "image" | "video" | "audio" | "file";
export type ViewMode = "keep" | "once" | "timer";

/** Where an attachment came from, so the viewer can show who sent it and jump back to the message */
export interface AttachmentMeta { messageId: string; senderName: string; at: string; mine: boolean }

export interface Attachment {
  url: string;
  kind: AttachmentKind;
  name?: string;
  size?: number;
  mime?: string;
  /** Seconds, for voice notes and videos */
  duration?: number;
  /** Width divided by height, saved at upload so the sent bubble keeps the shape it had while uploading */
  ratio?: number;
  meta?: AttachmentMeta;
}

export const QUICK_REACTIONS = ["❤️", "😂", "😮", "😢", "🙏", "👍"];
export const TIMER_OPTIONS = [3, 5, 10, 30];

export function kindFromFile(file: File | Blob, name = ""): AttachmentKind {
  const type = file.type || "";
  if (type.startsWith("image/")) return "image";
  if (type.startsWith("video/")) return "video";
  if (type.startsWith("audio/")) return "audio";
  if (/\.(png|jpe?g|gif|webp|avif|heic)$/i.test(name)) return "image";
  if (/\.(mp4|webm|mov|m4v)$/i.test(name)) return "video";
  return "file";
}

export function blobToFile(blob: Blob, baseName: string): File {
  const ext = (blob.type.split("/")[1] || "bin").split(";")[0].replace("x-m4a", "m4a").replace("mpeg", "mp3");
  return new File([blob], `${baseName}.${ext}`, { type: blob.type });
}

export function formatBytes(bytes?: number): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function formatDuration(seconds?: number): string {
  const s = Math.max(0, Math.round(seconds || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Stable pseudo waveform so every voice note looks the same each time it renders */
export function waveformFor(seed: string, bars = 32): number[] {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return Array.from({ length: bars }, (_, i) => {
    h = (h * 1664525 + 1013904223) >>> 0;
    return 0.25 + ((h >>> 8) % 100) / 100 * 0.75 * (0.6 + 0.4 * Math.sin((i / bars) * Math.PI));
  });
}

/** First emoji typed on the keyboard, or null. Used for custom reactions. */
export function firstEmoji(text: string): string | null {
  const seg: any = (Intl as any).Segmenter ? new (Intl as any).Segmenter(undefined, { granularity: "grapheme" }) : null;
  const chars: string[] = seg ? Array.from(seg.segment(text), (s: any) => s.segment) : Array.from(text);
  return chars.find((c) => /\p{Extended_Pictographic}/u.test(c)) || null;
}

/** Bubble shape helpers shared by the uploading bubble and the sent bubble so they always match */
export const clampRatio = (r?: number) => (r && Number.isFinite(r) ? Math.min(1.91, Math.max(0.56, r)) : 0.8);
export const bubbleWidth = (r?: number) => (!r ? 230 : r >= 1.15 ? 270 : r <= 0.85 ? 210 : 240);

/** Reads a photo or video's width/height ratio in the browser. Resolves undefined if it cannot be read. */
export function measureRatio(file: File | Blob): Promise<number | undefined> {
  return new Promise((resolve) => {
    if (typeof document === "undefined") return resolve(undefined);
    const url = URL.createObjectURL(file);
    const done = (r?: number) => { URL.revokeObjectURL(url); resolve(r && Number.isFinite(r) ? r : undefined); };
    const t = setTimeout(() => done(undefined), 4000);
    if (file.type.startsWith("image/")) {
      const im = new Image();
      im.onload = () => { clearTimeout(t); done(im.naturalHeight ? im.naturalWidth / im.naturalHeight : undefined); };
      im.onerror = () => { clearTimeout(t); done(undefined); };
      im.src = url;
    } else if (file.type.startsWith("video/")) {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () => { clearTimeout(t); done(v.videoHeight ? v.videoWidth / v.videoHeight : undefined); };
      v.onerror = () => { clearTimeout(t); done(undefined); };
      v.src = url;
    } else { clearTimeout(t); done(undefined); }
  });
}
