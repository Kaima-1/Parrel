/** Rules for CSV product imports (development guide 4.2, 4.4, 4.6, 4.12, 4.14). Pure functions, so they are easy to test. */

export const MAX_IMPORT_ROWS = 2000;
export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
export const MAX_IMPORT_IMAGES = 10;
export const MAX_IMPORT_VARIANTS = 20;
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

export interface RawImportVariant { name: unknown; price?: unknown; stock?: unknown; sku?: unknown; image?: unknown }
export interface RawImportRow {
  title: unknown; sku: unknown; price: unknown; stock: unknown; description: unknown; images: unknown[];
  compareAtPrice?: unknown; category?: unknown; brand?: unknown; tags?: unknown; sizeGuide?: unknown; weightGrams?: unknown;
  material?: unknown; fit?: unknown; stretch?: unknown; care?: unknown; modelSize?: unknown; fabricWeightGsm?: unknown;
  variants?: RawImportVariant[];
}
export interface ImportVariant { name: string; priceKobo: number | null; stock: number; sku: string; image: string | null }
export interface ImportRow {
  title: string; sku: string; priceKobo: number; compareAtPriceKobo: number | null; stock: number; description: string;
  images: string[]; category: string; brand: string; tags: string[]; sizeGuide: string; weightGrams: number | null;
  variants: ImportVariant[]; warnings: string[];
}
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

  let compareAtPriceKobo: number | null = null;
  const compareRaw = String(raw.compareAtPrice ?? "").trim();
  if (compareRaw !== "") {
    const compare = parseMoney(compareRaw);
    if (Number.isNaN(compare)) return { ok: false, reason: "The compare-at price is not a number." };
    if (compare <= price) return { ok: false, reason: "The compare-at price must be more than the price." };
    if (compare > MAX_PRICE_NAIRA) return { ok: false, reason: "The compare-at price is too large." };
    compareAtPriceKobo = Math.round(compare * 100);
  }

  let weightGrams: number | null = null;
  const weightRaw = String(raw.weightGrams ?? "").trim();
  if (weightRaw !== "") {
    if (!/^\d+$/.test(weightRaw) || parseInt(weightRaw, 10) > 100_000) return { ok: false, reason: "The weight must be a whole number of grams." };
    weightGrams = parseInt(weightRaw, 10);
  }

  const { urls, dropped } = cleanImageUrls(raw.images || []);
  const warnings: string[] = [];
  if (urls.length === 0) warnings.push("No usable image, add one before publishing.");
  if (dropped > 0) warnings.push(`${dropped} image link${dropped > 1 ? "s were" : " was"} skipped.`);

  const variants: ImportVariant[] = [];
  const rawVariants = raw.variants || [];
  if (rawVariants.length > MAX_IMPORT_VARIANTS) return { ok: false, reason: `There are more than ${MAX_IMPORT_VARIANTS} variations.` };
  for (let i = 0; i < rawVariants.length; i++) {
    const rv = rawVariants[i];
    const name = cleanText(rv.name, 200);
    if (!name) return { ok: false, reason: `Variation ${i + 1} has no name.` };
    let vPrice: number | null = null;
    const priceRaw = String(rv.price ?? "").trim();
    if (priceRaw !== "") {
      const p = parseMoney(priceRaw);
      if (Number.isNaN(p)) return { ok: false, reason: `Variation "${name}" price is not a number.` };
      if (p <= 0) return { ok: false, reason: `Variation "${name}" price must be more than 0.` };
      if (p > MAX_PRICE_NAIRA) return { ok: false, reason: `Variation "${name}" price is too large.` };
      vPrice = Math.round(p * 100);
    }
    const vStock = parseStock(rv.stock);
    if (Number.isNaN(vStock)) return { ok: false, reason: `Variation "${name}" stock is not a whole number.` };
    if (vStock < 0 || vStock > MAX_STOCK) return { ok: false, reason: `Variation "${name}" stock must be between 0 and 100,000.` };
    let vImage: string | null = null;
    const imageRaw = String(rv.image ?? "").trim();
    if (imageRaw) {
      const img = cleanImageUrls([imageRaw]);
      if (img.urls.length) vImage = img.urls[0];
      else warnings.push(`Variation "${name}" image link was skipped.`);
    }
    variants.push({ name, priceKobo: vPrice, stock: vStock, sku: cleanText(rv.sku, 100), image: vImage });
  }

  // Fit fields are kept on tags as key:value, so a fit check can read them without a new table.
  const tagList = Array.isArray(raw.tags) ? raw.tags : String(raw.tags ?? "").split(";");
  const tags = tagList.map((t) => cleanText(t, 80)).filter(Boolean).slice(0, 40);
  for (const [key, value] of [["material", raw.material], ["fit", raw.fit], ["stretch", raw.stretch], ["care", raw.care], ["model", raw.modelSize], ["fabric-weight", raw.fabricWeightGsm]] as [string, unknown][]) {
    const v = cleanText(value, 80);
    if (v) tags.push(`${key}:${v}`);
  }

  return {
    ok: true,
    row: {
      title, sku: cleanText(raw.sku, 100), priceKobo: Math.round(price * 100), compareAtPriceKobo, stock,
      description: cleanText(raw.description), images: urls, category: cleanText(raw.category, 80), brand: cleanText(raw.brand, 100),
      tags: tags.slice(0, 50), sizeGuide: cleanText(raw.sizeGuide), weightGrams, variants, warnings,
    },
  };
}

/** Turns variation names such as "S / Indigo" into the option groups the product form edits. */
export function optionsFromVariants(names: string[]): { name: string; values: string[] }[] | null {
  if (names.length === 0) return null;
  const parts = names.map((n) => n.split("/").map((p) => p.trim()).filter(Boolean));
  const width = Math.max(...parts.map((p) => p.length));
  if (width <= 1) {
    const values = [...new Set(names.map((n) => n.trim()).filter(Boolean))];
    return values.length ? [{ name: "Option", values }] : null;
  }
  const labels = ["Size", "Colour", "Style", "Option 4", "Option 5"];
  const groups = Array.from({ length: width }, (_, col) => ({
    name: labels[col] || `Option ${col + 1}`,
    values: [...new Set(parts.map((p) => p[col] || "").filter(Boolean))],
  })).filter((g) => g.values.length > 0);
  return groups.length ? groups : null;
}

/** Builds CSV text. Every cell is cleaned the same way as an import, so the error file is safe to open in a spreadsheet. */
export function toCsv(headers: string[], rows: unknown[][]): string {
  const cell = (v: unknown) => `"${cleanText(v, 1000).replace(/"/g, '""')}"`;
  return [headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}
