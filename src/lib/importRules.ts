/** Rules for CSV product imports (development guide 4.2, 4.4, 4.6, 4.12, 4.14). Pure functions, so they are easy to test. */

export const MAX_IMPORT_ROWS = 2000;
export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
export const MAX_IMPORT_IMAGES = 10;
export const MAX_PRICE_NAIRA = 10_000_000;
export const MAX_STOCK = 100_000;

const FORMULA_START = /^[=+\-@\t\r]/;
const ENTITIES: Record<string, string> = { "&amp;": "&", "&nbsp;": " ", "&quot;": '"', "&#39;": "'", "&lt;": "<", "&gt;": ">" };

/**
 * Cleans one text cell. HTML tags and control characters are removed, and a cell that would be read as a formula
 * by a spreadsheet (starting with = + - @) gets a leading apostrophe, so it stays plain text if the data is exported later.
 */
export function cleanText(value: unknown, max = 5000): string {
  let s = String(value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(amp|nbsp|quot|#39|lt|gt);/g, (m) => ENTITIES[m] ?? m)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim()
    .slice(0, max);
  if (FORMULA_START.test(s)) s = `'${s}`;
  return s;
}

/** Reads a price such as "1,500.50" or "₦2000". Returns NaN when it is not a number. */
export function parseMoney(value: unknown): number {
  const s = String(value ?? "").replace(/[^0-9.\-]/g, "");
  if (s === "" || s === "." || s === "-") return NaN;
  return parseFloat(s);
}

/** A blank stock cell means 0. Anything else must be a whole number. */
export function parseStock(value: unknown): number {
  const s = String(value ?? "").trim();
  if (s === "") return 0;
  if (!/^-?\d+(\.0+)?$/.test(s)) return NaN;
  return parseInt(s, 10);
}

const PRIVATE_HOST = /^(localhost|.*\.local|.*\.internal|0\.0\.0\.0|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|169\.254\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|\[?::1\]?)$/i;

/** Keeps only public web addresses (http or https), at most MAX_IMPORT_IMAGES of them. */
export function cleanImageUrls(list: unknown[]): { urls: string[]; dropped: number } {
  const urls: string[] = [];
  let dropped = 0;
  for (const item of list) {
    const raw = String(item ?? "").trim();
    if (!raw) continue;
    try {
      const u = new URL(raw);
      if ((u.protocol !== "http:" && u.protocol !== "https:") || PRIVATE_HOST.test(u.hostname) || urls.length >= MAX_IMPORT_IMAGES) { dropped++; continue; }
      urls.push(u.toString());
    } catch { dropped++; }
  }
  return { urls, dropped };
}

export interface RawImportRow { title: unknown; sku: unknown; price: unknown; stock: unknown; description: unknown; images: unknown[] }
export interface ImportRow { title: string; sku: string; priceKobo: number; stock: number; description: string; images: string[]; warnings: string[] }
export type RowCheck = { ok: true; row: ImportRow } | { ok: false; reason: string };

/** Checks one row and returns either the cleaned product or the reason it was rejected (a plain sentence for the seller). */
export function validateImportRow(raw: RawImportRow): RowCheck {
  const title = cleanText(raw.title, 200);
  if (!title) return { ok: false, reason: "The title is missing." };
  const price = parseMoney(raw.price);
  if (Number.isNaN(price)) return { ok: false, reason: "The price is missing or is not a number." };
  if (price <= 0) return { ok: false, reason: "The price must be more than 0." };
  if (price > MAX_PRICE_NAIRA) return { ok: false, reason: "The price is too large." };
  const stock = parseStock(raw.stock);
  if (Number.isNaN(stock)) return { ok: false, reason: "The stock is not a whole number." };
  if (stock < 0 || stock > MAX_STOCK) return { ok: false, reason: "The stock must be between 0 and 100,000." };

  const { urls, dropped } = cleanImageUrls(raw.images || []);
  const warnings: string[] = [];
  if (urls.length === 0) warnings.push("No usable image, add one before publishing.");
  if (dropped > 0) warnings.push(`${dropped} image link${dropped > 1 ? "s were" : " was"} skipped.`);

  return { ok: true, row: { title, sku: cleanText(raw.sku, 100), priceKobo: Math.round(price * 100), stock, description: cleanText(raw.description), images: urls, warnings } };
}

/** Builds CSV text. Every cell is cleaned the same way as an import, so the error file is safe to open in a spreadsheet. */
export function toCsv(headers: string[], rows: unknown[][]): string {
  const cell = (v: unknown) => `"${cleanText(v, 1000).replace(/"/g, '""')}"`;
  return [headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}
