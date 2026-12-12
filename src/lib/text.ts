/** Collapses whitespace, trims, and cuts to a maximum length without splitting words in the suffix. */
export function clipText(value: unknown, max: number, suffix = "…"): string {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const room = Math.max(0, max - suffix.length);
  return `${text.slice(0, room).trimEnd()}${suffix}`;
}
