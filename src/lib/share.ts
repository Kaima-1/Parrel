export type ShareOutcome = "shared" | "cancelled" | "unsupported" | "failed";

export function canShareNative(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

/** Opens the system share sheet. Every call site decides what to fall back to for each outcome. */
export async function shareNative(data: ShareData): Promise<ShareOutcome> {
  if (!canShareNative()) return "unsupported";
  try {
    await navigator.share(data);
    return "shared";
  } catch (err) {
    return err instanceof Error && err.name === "AbortError" ? "cancelled" : "failed";
  }
}
