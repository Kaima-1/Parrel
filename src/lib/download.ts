import { isCoarsePointer } from "@/lib/deviceMedia";

/**
 * Saves a file to the device. A plain link to a Supabase URL only opens the file in the browser,
 * so the file is fetched first. On phones the share sheet offers "Save Image" or "Save Video".
 */
export async function downloadFile(url: string, fallbackName = "parrel-file"): Promise<"shared" | "downloaded" | "failed"> {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("fetch failed");
    const blob = await res.blob();
    const fromUrl = decodeURIComponent(url.split("/").pop()?.split("?")[0] || "");
    const name = fromUrl && fromUrl.includes(".") ? fromUrl : `${fallbackName}.${(blob.type.split("/")[1] || "bin").split(";")[0]}`;
    const file = new File([blob], name, { type: blob.type });
    const nav = navigator as any;
    const isTouch = isCoarsePointer();
    if (isTouch && nav.canShare?.({ files: [file] })) {
      await nav.share({ files: [file] });
      return "shared";
    }
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 4000);
    return "downloaded";
  } catch (err: any) {
    // The person closing the share sheet is not an error
    if (err?.name === "AbortError") return "shared";
    return "failed";
  }
}
