// Keeps the picture you just sent, so the message does not flash empty while the uploaded copy loads.
// Photos keep a local copy and videos keep a small first frame. Only the newest few are kept.
const previews = new Map<string, string>();
const LIMIT = 40;

export const localPreviewFor = (url: string): string | undefined => previews.get(url);

function keep(url: string, preview: string) {
  previews.set(url, preview);
  if (previews.size > LIMIT) {
    const oldest = previews.keys().next().value as string;
    const old = previews.get(oldest);
    if (old?.startsWith("blob:")) URL.revokeObjectURL(old);
    previews.delete(oldest);
  }
}

export async function rememberPreview(url: string, file: File | Blob, kind: "image" | "video"): Promise<void> {
  try {
    if (kind === "image") { keep(url, URL.createObjectURL(file)); return; }
    const obj = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = obj;
    await new Promise<void>((resolve) => {
      const done = () => resolve();
      v.onloadedmetadata = () => { try { v.currentTime = Math.min(0.1, (v.duration || 1) / 2); } catch { done(); } };
      v.onseeked = done;
      v.onerror = done;
      setTimeout(done, 1500);
    });
    if (v.videoWidth) {
      const scale = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(v.videoWidth * scale);
      canvas.height = Math.round(v.videoHeight * scale);
      canvas.getContext("2d")?.drawImage(v, 0, 0, canvas.width, canvas.height);
      keep(url, canvas.toDataURL("image/jpeg", 0.7));
    }
    URL.revokeObjectURL(obj);
  } catch { /* the message simply loads the normal way */ }
}
