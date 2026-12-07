// One place that decides how big a single photo or video bubble is, so the bubble while uploading and after sending match.
export const clampRatio = (r?: number | null) => (r && Number.isFinite(r) ? Math.min(1.91, Math.max(0.56, r)) : 0.8);
export const bubbleWidth = (r?: number | null) => (!r ? 230 : r >= 1.15 ? 270 : r <= 0.85 ? 210 : 240);

/** Reads the real width and height of a photo or video file */
export function measureFile(file: File | Blob, kind: "image" | "video"): Promise<{ width: number; height: number; duration?: number } | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const done = (v: { width: number; height: number; duration?: number } | null) => { URL.revokeObjectURL(url); resolve(v); };
    const timer = setTimeout(() => done(null), 4000);
    if (kind === "image") {
      const im = new Image();
      im.onload = () => { clearTimeout(timer); done(im.naturalWidth ? { width: im.naturalWidth, height: im.naturalHeight } : null); };
      im.onerror = () => { clearTimeout(timer); done(null); };
      im.src = url;
    } else {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () => { clearTimeout(timer); done(v.videoWidth ? { width: v.videoWidth, height: v.videoHeight, ...(Number.isFinite(v.duration) ? { duration: v.duration } : {}) } : null); };
      v.onerror = () => { clearTimeout(timer); done(null); };
      v.src = url;
    }
  });
}
