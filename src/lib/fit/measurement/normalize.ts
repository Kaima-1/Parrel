import {
  BODY_POINTS, GARMENT_POINTS, MEASUREMENT_DEFINITIONS_VERSION,
  isBodyPoint, isGarmentPoint,
  type BodyPointId, type GarmentPointId,
} from "./definitions";
import { fromCm, isUnit, parseMeasurement, roundCm, toCm } from "./units";
import type { GarmentState, Issue, MeasurementBasis, MeasurementDefinition, Result, Unit } from "./types";

/** What a form or API caller sends. value may be a number or the text a person typed. */
export interface RawBodyInput { value: number | string; unit?: Unit }
export interface RawGarmentInput { value: number | string; unit?: Unit; basis?: MeasurementBasis; state?: GarmentState }

export interface NormalizeOptions {
  /** Used only when neither the input nor the typed text names a unit. */
  defaultUnit?: Unit;
}

export interface NormalizedBodyMeasurement {
  point: BodyPointId;
  /** Internal standard: centimetres, one decimal place. */
  cm: number;
  enteredValue: number;
  enteredUnit: Unit;
  definitionsVersion: string;
}

export interface NormalizedGarmentMeasurement {
  point: GarmentPointId;
  /** Centimetres. For circumference points this is the FULL circumference (flat values are doubled). */
  cm: number;
  enteredValue: number;
  enteredUnit: Unit;
  enteredBasis: MeasurementBasis;
  state?: GarmentState;
  definitionsVersion: string;
}

const fail = (issues: Issue[]): { ok: false; issues: Issue[] } => ({ ok: false, issues });
const issue = (code: Issue["code"], message: string, point?: string): Issue => ({ code, message, point });
const inRange = (cm: number, def: MeasurementDefinition) => cm >= def.plausibleCm[0] && cm <= def.plausibleCm[1];

const fmtNum = (n: number) => String(Number.isInteger(n) ? n : roundCm(n));

/** "50–200 cm" in the given display unit, for form hints and error messages. */
export function rangeHint(def: MeasurementDefinition, unit: Unit): string {
  const to = (cm: number) => Math.round(fromCm(cm, unit));
  return `${to(def.plausibleCm[0])}\u2013${to(def.plausibleCm[1])} ${unit}`;
}

/** Avoids repeating the same number twice, e.g. "12 cm" instead of "12 cm (12 cm)". */
const shownValue = (value: number, unit: Unit, cm: number) =>
  unit === "cm" ? `${fmtNum(value)} cm` : `${fmtNum(value)} in (${fmtNum(cm)} cm)`;

const rangeText = (def: MeasurementDefinition) => `${def.plausibleCm[0]}\u2013${def.plausibleCm[1]} cm`;

const mixUpMessage = (def: MeasurementDefinition, value: number, unit: Unit, cm: number, other: Unit, swapped: number) => {
  const direction = cm < def.plausibleCm[0] ? "small" : "large";
  return `${shownValue(value, unit, cm)} looks too ${direction} for ${def.label.toLowerCase()}. Did you mean ${fmtNum(value)} ${other} (${fmtNum(swapped)} cm)?`;
};

interface ReadValue { value: number; unit: Unit }

function readValue(point: string, input: { value: number | string; unit?: Unit }, opts?: NormalizeOptions): Result<ReadValue> | { ok: false; issues: Issue[] } {
  let value: number;
  let typedUnit: Unit | null = null;

  if (typeof input.value === "number") {
    value = input.value;
  } else if (typeof input.value === "string") {
    const parsed = parseMeasurement(input.value);
    if (!parsed) return fail([issue("unparseable", `Could not read "${input.value}" as a measurement.`, point)]);
    value = parsed.value;
    typedUnit = parsed.unit;
  } else {
    return fail([issue("not_a_number", "A measurement must be a number.", point)]);
  }

  if (!Number.isFinite(value)) return fail([issue("not_a_number", "A measurement must be a finite number.", point)]);
  if (value <= 0) return fail([issue("non_positive", "A measurement must be greater than zero.", point)]);

  if (input.unit !== undefined && !isUnit(input.unit)) return fail([issue("unit_invalid", `Unit must be "cm" or "in".`, point)]);
  const unit = input.unit ?? typedUnit ?? opts?.defaultUnit;
  if (!unit) return fail([issue("unit_missing", "Say whether this is in cm or inches.", point)]);

  return { ok: true, value: { value, unit }, warnings: [] };
}

/** Body measurements are full circumference (or a length) and are always stored in cm. */
export function normalizeBodyMeasurement(point: string, input: RawBodyInput, opts?: NormalizeOptions): Result<NormalizedBodyMeasurement> {
  if (!isBodyPoint(point)) return fail([issue("unknown_point", `Unknown body measurement "${point}".`, point)]);
  const def = BODY_POINTS[point];

  const read = readValue(point, input, opts);
  if (!read.ok) return read;
  const { value, unit } = read.value;

  const cm = roundCm(toCm(value, unit));
  if (!inRange(cm, def)) {
    const other: Unit = unit === "cm" ? "in" : "cm";
    const swapped = roundCm(toCm(value, other));
    if (inRange(swapped, def)) {
      return fail([issue("possible_unit_mix_up", mixUpMessage(def, value, unit, cm, other, swapped), point)]);
    }
    return fail([issue("out_of_range",
      `${def.label} must be between ${rangeText(def)}. You entered ${shownValue(value, unit, cm)}.`, point)]);
  }

  return {
    ok: true, warnings: [],
    value: { point, cm, enteredValue: value, enteredUnit: unit, definitionsVersion: MEASUREMENT_DEFINITIONS_VERSION },
  };
}

/**
 * Garment measurements. Circumference points MUST say whether the number is flat or full circumference,
 * because that is the most common source of wrong size matches. Flat values are doubled.
 */
export function normalizeGarmentMeasurement(point: string, input: RawGarmentInput, opts?: NormalizeOptions): Result<NormalizedGarmentMeasurement> {
  if (!isGarmentPoint(point)) return fail([issue("unknown_point", `Unknown garment measurement "${point}".`, point)]);
  const def = GARMENT_POINTS[point];

  let basis: MeasurementBasis;
  if (def.kind === "circumference") {
    if (!input.basis) return fail([issue("basis_missing", `Say whether ${def.label.toLowerCase()} was measured flat (across) or all the way around.`, point)]);
    if (input.basis !== "flat" && input.basis !== "circumference") {
      return fail([issue("basis_invalid", `${def.label} must be "flat" or "circumference".`, point)]);
    }
    basis = input.basis;
  } else {
    if (input.basis && input.basis !== "linear") return fail([issue("basis_invalid", `${def.label} is a length, so flat/circumference does not apply.`, point)]);
    basis = "linear";
  }

  const read = readValue(point, input, opts);
  if (!read.ok) return read;
  const { value, unit } = read.value;

  const factor = basis === "flat" ? 2 : 1;
  const cm = roundCm(toCm(value, unit) * factor);

  if (!inRange(cm, def)) {
    const other: Unit = unit === "cm" ? "in" : "cm";
    const swapped = roundCm(toCm(value, other) * factor);
    if (inRange(swapped, def)) {
      return fail([issue("possible_unit_mix_up", mixUpMessage(def, value, unit, cm, other, swapped), point)]);
    }
    if (def.kind === "circumference") {
      const otherBasis = basis === "flat" ? "circumference" : "flat";
      const otherFactor = basis === "flat" ? 1 : 2;
      if (inRange(roundCm(toCm(value, unit) * otherFactor), def)) {
        return fail([issue("possible_basis_mix_up",
          `${shownValue(value, unit, cm)} looks too ${cm < def.plausibleCm[0] ? "small" : "large"} as a ${basis} measurement for ${def.label.toLowerCase()}. Was it measured ${otherBasis}?`, point)]);
      }
    }
    return fail([issue("out_of_range",
      `${def.label} must be between ${rangeText(def)}${basis === "flat" ? " (after doubling the flat width)" : ""}. You entered ${shownValue(value, unit, cm)}.`, point)]);
  }

  return {
    ok: true, warnings: [],
    value: {
      point, cm, enteredValue: value, enteredUnit: unit, enteredBasis: basis,
      ...(input.state ? { state: input.state } : {}),
      definitionsVersion: MEASUREMENT_DEFINITIONS_VERSION,
    },
  };
}

export interface NormalizedSet<T> {
  measurements: Partial<Record<string, T>>;
  /** Every problem found, keyed by point inside each issue. Valid points are still returned. */
  issues: Issue[];
}

/** Normalizes a whole body profile. Valid points are kept even when others fail, so a person can fix one box at a time. */
export function normalizeBodyProfile(raw: Record<string, RawBodyInput>, opts?: NormalizeOptions): NormalizedSet<NormalizedBodyMeasurement> {
  const measurements: Partial<Record<string, NormalizedBodyMeasurement>> = {};
  const issues: Issue[] = [];
  for (const [point, input] of Object.entries(raw)) {
    const r = normalizeBodyMeasurement(point, input, opts);
    if (r.ok) measurements[point] = r.value; else issues.push(...r.issues);
  }
  return { measurements, issues };
}

/** Normalizes one garment size's measurements (for example, size M of one product). */
export function normalizeGarmentSize(raw: Record<string, RawGarmentInput>, opts?: NormalizeOptions): NormalizedSet<NormalizedGarmentMeasurement> {
  const measurements: Partial<Record<string, NormalizedGarmentMeasurement>> = {};
  const issues: Issue[] = [];
  for (const [point, input] of Object.entries(raw)) {
    const r = normalizeGarmentMeasurement(point, input, opts);
    if (r.ok) measurements[point] = r.value; else issues.push(...r.issues);
  }
  return { measurements, issues };
}
