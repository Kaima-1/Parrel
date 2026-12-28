import { fromCm, parseMeasurement, roundCm, toCm, isUnit } from "./units";
import type { Unit } from "./types";

/**
 * Optional "quick body info" that a customer can fill from their profile.
 * These values give context only. They are NOT used to pick a size on their own:
 * size matching still needs real body measurements and seller garment measurements.
 */
export const BODY_TYPE_IDS = ["slim", "curvy", "muscular"] as const;
export type BodyType = (typeof BODY_TYPE_IDS)[number];
export const BODY_TYPE_LABELS: Record<BodyType, string> = {
  slim: "Slim",
  curvy: "Curvy",
  muscular: "Muscular",
};

/** Data-entry sanity ranges. Draft, pending tailor review. */
export const HEIGHT_CM_RANGE = [120, 230] as const;
export const WEIGHT_KG_RANGE = [30, 250] as const;

export interface NormalizedBodyInfo {
  heightCm?: number;
  weightKg?: number;
  bodyType?: BodyType;
}

export interface BodyInfoIssue {
  point: "height" | "weight" | "bodyType";
  message: string;
}

export interface RawBodyInfoInput {
  height?: number | string;
  heightUnit?: Unit;
  weightKg?: number | string;
  bodyType?: string;
}

export const isBodyType = (v: unknown): v is BodyType =>
  typeof v === "string" && (BODY_TYPE_IDS as readonly string[]).includes(v);

export function heightRangeText(unit: Unit): string {
  const lo = Math.round(fromCm(HEIGHT_CM_RANGE[0], unit));
  const hi = Math.round(fromCm(HEIGHT_CM_RANGE[1], unit));
  return `${lo}–${hi} ${unit}`;
}

export const weightRangeText = (): string => `${WEIGHT_KG_RANGE[0]}–${WEIGHT_KG_RANGE[1]} kg`;

const blank = (v: unknown): boolean =>
  v === undefined || v === null || (typeof v === "string" && v.trim() === "");

/** Validates and normalizes the optional body info. Empty fields are skipped so partial saves work. */
export function normalizeBodyInfo(
  raw: RawBodyInfoInput,
  opts?: { defaultHeightUnit?: Unit },
): { info: NormalizedBodyInfo; issues: BodyInfoIssue[] } {
  const info: NormalizedBodyInfo = {};
  const issues: BodyInfoIssue[] = [];

  if (!blank(raw.height)) {
    let value: number | null = null;
    let typedUnit: Unit | null = null;
    let bad = false;
    if (typeof raw.height === "number") {
      value = raw.height;
    } else if (typeof raw.height === "string") {
      const parsed = parseMeasurement(raw.height);
      if (parsed) {
        value = parsed.value;
        typedUnit = parsed.unit;
      }
    }
    if (!Number.isFinite(value) || value === null) bad = true;
    else if (value <= 0) bad = true;
    if (bad || value === null) {
      issues.push({ point: "height", message: "Could not read your height as a number. Try a value like 170." });
    } else {
      const unit = isUnit(raw.heightUnit) ? raw.heightUnit : typedUnit ?? opts?.defaultHeightUnit ?? "cm";
      const cm = roundCm(toCm(value, unit));
      if (cm < HEIGHT_CM_RANGE[0] || cm > HEIGHT_CM_RANGE[1]) {
        const shown = unit === "cm" ? `${value} cm` : `${value} in (${cm} cm)`;
        issues.push({
          point: "height",
          message: `Height must be between ${HEIGHT_CM_RANGE[0]} and ${HEIGHT_CM_RANGE[1]} cm. You entered ${shown}.`,
        });
      } else {
        info.heightCm = cm;
      }
    }
  }

  if (!blank(raw.weightKg)) {
    let value: number | null = null;
    if (typeof raw.weightKg === "number") value = raw.weightKg;
    else if (typeof raw.weightKg === "string") {
      const text = raw.weightKg.trim().toLowerCase().replace(/kgs?$/, "").trim();
      if (/^\d+([.,]\d+)?$/.test(text)) value = parseFloat(text.replace(",", "."));
    }
    if (value === null || !Number.isFinite(value) || value <= 0) {
      issues.push({ point: "weight", message: "Could not read your weight as a number. Enter your weight in kilograms, like 68." });
    } else if (value < WEIGHT_KG_RANGE[0] || value > WEIGHT_KG_RANGE[1]) {
      issues.push({
        point: "weight",
        message: `Weight must be between ${WEIGHT_KG_RANGE[0]} and ${WEIGHT_KG_RANGE[1]} kg. You entered ${value} kg.`,
      });
    } else {
      info.weightKg = Math.round(value * 10) / 10;
    }
  }

  if (!blank(raw.bodyType)) {
    if (isBodyType(raw.bodyType)) info.bodyType = raw.bodyType;
    else issues.push({ point: "bodyType", message: "Choose a body type: Slim, Curvy or Muscular." });
  }

  return { info, issues };
}
