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
