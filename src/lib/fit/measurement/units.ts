import type { Unit } from "./types";

export const CM_PER_INCH = 2.54;

export const isUnit = (u: unknown): u is Unit => u === "cm" || u === "in";

export const toCm = (value: number, unit: Unit): number => (unit === "in" ? value * CM_PER_INCH : value);

export const fromCm = (cm: number, unit: Unit): number => (unit === "in" ? cm / CM_PER_INCH : cm);

/** The internal standard: centimetres to one decimal place (1 mm). */
export const roundCm = (cm: number): number => Math.round(cm * 10) / 10;

export interface ParsedMeasurement {
  value: number;
  /** Set only when the text itself carried a unit, such as "32in" or "81 cm". */
  unit: Unit | null;
}

const UNICODE_FRACTIONS: Record<string, string> = {
  "\u00bd": " 1/2", "\u00bc": " 1/4", "\u00be": " 3/4",
  "\u2153": " 1/3", "\u2154": " 2/3",
  "\u215b": " 1/8", "\u215c": " 3/8", "\u215d": " 5/8", "\u215e": " 7/8",
};

const UNIT_SUFFIX = /\s*(cm|centimet(?:er|re)s?|in|inch|inches|"|\u201d|\u2033)\s*$/;

/**
 * Reads what a person types into a measurement box. Accepts "32", "32.5", "32,5", "32 1/2", "32\u00bd",
 * "1/2", and a trailing unit ("32in", '32"', "81 cm"). Returns null when the text is not a number we can trust.
 * Tailors commonly use inches and fractions, so both are supported.
 */
export function parseMeasurement(raw: string): ParsedMeasurement | null {
  let text = raw.trim().toLowerCase();
  if (!text) return null;

  for (const [glyph, replacement] of Object.entries(UNICODE_FRACTIONS)) text = text.split(glyph).join(replacement);

  let unit: Unit | null = null;
  const suffix = text.match(UNIT_SUFFIX);
  if (suffix) {
    unit = suffix[1].startsWith("c") ? "cm" : "in";
    text = text.slice(0, suffix.index).trim();
  }

  // One comma and no dot: treat the comma as a decimal point ("32,5").
  if (/^\d+,\d+$/.test(text)) text = text.replace(",", ".");
  text = text.replace(/\s+/g, " ");

  let value: number | null = null;
  let m: RegExpMatchArray | null;
  if ((m = text.match(/^(\d+(?:\.\d+)?|\.\d+)$/))) {
    value = parseFloat(m[1]);
  } else if ((m = text.match(/^(\d+) (\d+)\/(\d+)$/))) {
    const num = parseInt(m[2], 10), den = parseInt(m[3], 10);
    if (den > 0 && num < den) value = parseInt(m[1], 10) + num / den;
  } else if ((m = text.match(/^(\d+)\/(\d+)$/))) {
    const num = parseInt(m[1], 10), den = parseInt(m[2], 10);
    if (den > 0 && num < den) value = num / den;
  }

  if (value === null || !Number.isFinite(value)) return null;
  return { value, unit };
}
