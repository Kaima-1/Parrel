import { isVideoUrl } from "@/lib/mediaType";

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
  /** Pixel size of a photo or video, so its bubble keeps the same shape after it is sent */
  width?: number;
  height?: number;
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
  if (isVideoUrl(name)) return "video";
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
