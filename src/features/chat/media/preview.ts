export type PreviewKind = "pdf" | "office" | "text" | "image" | "other";

const TEXT_EXT = /\.(txt|md|csv|json|log|xml|html?|css|js|jsx|ts|tsx|php|py|java|c|cpp|cs|sql|yml|yaml|ini|env)$/i;

const ext = (name = "") => (name.split(".").pop() || "").toLowerCase();

/** How a chat file should be previewed in the full-screen viewer. */
export function previewKind(name = "", mime = ""): PreviewKind {
  const e = ext(name);
  if (e === "pdf" || mime === "application/pdf") return "pdf";
  if (/^(docx?|xlsx?|pptx?)$/.test(e)) return "office";
  if (TEXT_EXT.test(name) || mime.startsWith("text/")) return "text";
  if (/^(png|jpe?g|gif|webp|avif|bmp|svg)$/.test(e) || mime.startsWith("image/")) return "image";
  return "other";
}

/** Office Online embed URL for a public document URL. */
export function officeViewerUrl(url: string): string {
  return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`;
}

/** Google Docs viewer embed URL for a public document URL. */
export function googleViewerUrl(url: string): string {
  return `https://docs.google.com/viewer?embedded=true&url=${encodeURIComponent(url)}`;
}

/** True on phones, tablets and iPads: iOS cannot scroll PDF iframes and Office Online does not load there. */
export function isMobileViewer(ua = "", platform = "", touchPoints = 0): boolean {
  return /iPad|iPhone|iPod|Android/i.test(ua) || (platform === "MacIntel" && touchPoints > 1);
}

/** Embedded preview URL: PDF and Office documents use Google's viewer on mobile and iPad, native embeds on desktop. */
export function embedViewerUrl(kind: "pdf" | "office", url: string, mobile = false): string {
  if (mobile) return googleViewerUrl(url);
  return kind === "pdf" ? url : officeViewerUrl(url);
}
