import { BODY_POINTS, type BodyPointId } from "./definitions";
import { fromCm, parseMeasurement, roundCm, toCm, isUnit } from "./units";
import type { Unit } from "./types";

/**
 * Optional "quick body info" that a customer can fill from their profile.
 * These values give context only. They are NOT used to pick a size on their own:
 * size matching still needs real body measurements and seller garment measurements.
 */

/** Body sex is only used to label the chest measurement and choose which body-type list to show. */
export const BODY_SEXES = ["female", "male"] as const;
export type BodySex = (typeof BODY_SEXES)[number];
export const BODY_SEX_LABELS: Record<BodySex, string> = {
  female: "Female",
  male: "Male",
};
export const isBodySex = (v: unknown): v is BodySex =>
  typeof v === "string" && (BODY_SEXES as readonly string[]).includes(v);

export const FEMALE_BODY_TYPE_IDS = ["slim", "curvy", "plus_size"] as const;
export const MALE_BODY_TYPE_IDS = ["slim", "athletic", "plus_size"] as const;
export type FemaleBodyType = (typeof FEMALE_BODY_TYPE_IDS)[number];
export type MaleBodyType = (typeof MALE_BODY_TYPE_IDS)[number];
export type BodyType = FemaleBodyType | MaleBodyType;

export interface BodyTypeOption {
  id: BodyType;
  label: string;
  hint: string;
}

/**
 * Self-described build options: three per sex, using conventional clothing terms so shoppers can
 * recognise themselves quickly. Wording is draft pending review; never used as a fit threshold.
 */
export const BODY_TYPES_BY_SEX: Record<BodySex, readonly BodyTypeOption[]> = {
  female: [
    { id: "slim", label: "Slim", hint: "Leaner build with a narrower frame." },
    { id: "curvy", label: "Curvy", hint: "Fuller bust and hips with a defined waist." },
    { id: "plus_size", label: "Plus size", hint: "Fuller build through the torso and hips." },
  ],
  male: [
    { id: "slim", label: "Slim", hint: "Leaner build with a narrower frame." },
    { id: "athletic", label: "Athletic", hint: "Muscular or broad-shouldered build." },
    { id: "plus_size", label: "Plus size", hint: "Fuller build through the torso and middle." },
  ],
};

export const BODY_TYPE_IDS: readonly BodyType[] = Array.from(
  new Set<BodyType>([...FEMALE_BODY_TYPE_IDS, ...MALE_BODY_TYPE_IDS]),
);
export const BODY_TYPE_LABELS: Record<BodyType, string> = Object.fromEntries(
  BODY_SEXES.flatMap((sex) => BODY_TYPES_BY_SEX[sex].map((option) => [option.id, option.label])),
) as Record<BodyType, string>;

export const isBodyType = (v: unknown): v is BodyType =>
  typeof v === "string" && (BODY_TYPE_IDS as readonly string[]).includes(v);

/** A body type is only valid alongside the sex whose list it belongs to. */
export function isBodyTypeForSex(sex: unknown, value: unknown): value is BodyType {
  return isBodySex(sex) && typeof value === "string" && BODY_TYPES_BY_SEX[sex].some((option) => option.id === value);
}

/** Body-type choices for the chosen sex. Empty until a sex is chosen. */
export function bodyTypesForSex(sex: unknown): readonly BodyTypeOption[] {
  return isBodySex(sex) ? BODY_TYPES_BY_SEX[sex] : [];
}

/** Label for a body point, using the shopper's sex only for the shared chest point. */
export function bodyPointLabel(point: BodyPointId, sex?: BodySex | null): string {
  if (point === "bust") {
    if (sex === "female") return "Bust";
    if (sex === "male") return "Chest";
  }
  return BODY_POINTS[point].label;
}

/** Data-entry sanity ranges. Draft, pending tailor review. */
export const HEIGHT_CM_RANGE = [120, 230] as const;
export const WEIGHT_KG_RANGE = [30, 250] as const;

export interface NormalizedBodyInfo {
  heightCm?: number;
  weightKg?: number;
  sex?: BodySex;
  bodyType?: BodyType;
}

export interface BodyInfoIssue {
  point: "height" | "weight" | "sex" | "bodyType";
  message: string;
}

export interface RawBodyInfoInput {
  height?: number | string;
  heightUnit?: Unit;
  weightKg?: number | string;
  sex?: string;
  bodyType?: string;
}

/** Shape read back from fit_profiles.details.body_info. Unknown or legacy values come back as null. */
export interface StoredBodyInfo {
  heightCm: number | null;
  weightKg: number | null;
  sex: BodySex | null;
  bodyType: BodyType | null;
}

export function heightRangeText(unit: Unit): string {
  const lo = Math.round(fromCm(HEIGHT_CM_RANGE[0], unit));
  const hi = Math.round(fromCm(HEIGHT_CM_RANGE[1], unit));
  return `${lo}–${hi} ${unit}`;
}

export const weightRangeText = (): string => `${WEIGHT_KG_RANGE[0]}–${WEIGHT_KG_RANGE[1]} kg`;

const blank = (v: unknown): boolean =>
  v === undefined || v === null || (typeof v === "string" && v.trim() === "");

const asRecord = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** Reads the optional quick body info back from fit_profiles.details. */
export function readStoredBodyInfo(details: unknown): StoredBodyInfo {
  const stored = asRecord(asRecord(details).body_info);
  const num = (v: unknown, lo: number, hi: number) =>
    typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null;
  const sex = isBodySex(stored.sex) ? stored.sex : null;
  return {
    heightCm: num(stored.heightCm, HEIGHT_CM_RANGE[0], HEIGHT_CM_RANGE[1]),
    weightKg: num(stored.weightKg, WEIGHT_KG_RANGE[0], WEIGHT_KG_RANGE[1]),
    sex,
    // Values that do not belong to the stored sex (or older shape names) are ignored.
    bodyType: sex && isBodyTypeForSex(sex, stored.bodyType) ? stored.bodyType : null,
  };
}

/** Validates and normalizes the optional body info. Empty fields are skipped so partial saves work. */
export function normalizeBodyInfo(
  raw: RawBodyInfoInput,
  opts?: { defaultHeightUnit?: Unit },
): { info: NormalizedBodyInfo; issues: BodyInfoIssue[] } {
  const info: NormalizedBodyInfo = {};
  const issues: BodyInfoIssue[] = [];

  let sex: BodySex | undefined;
  if (!blank(raw.sex)) {
    if (isBodySex(raw.sex)) sex = raw.sex;
    else issues.push({ point: "sex", message: "Choose Female or Male." });
  }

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
    if (!sex) {
      issues.push({ point: "bodyType", message: "Choose Female or Male before choosing a body type." });
    } else if (isBodyTypeForSex(sex, raw.bodyType)) {
      info.bodyType = raw.bodyType;
    } else {
      const names = BODY_TYPES_BY_SEX[sex].map((option) => option.label).join(", ");
      issues.push({ point: "bodyType", message: `Choose a ${BODY_SEX_LABELS[sex].toLowerCase()} body type: ${names}.` });
    }
  }

  if (sex) info.sex = sex;

  return { info, issues };
}
