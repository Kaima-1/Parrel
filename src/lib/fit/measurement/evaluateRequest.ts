import type { FitBodyInput, FitSizeInput } from "./assessment";
import { isFitCategory, parseConstruction, type Construction, type FitCategory } from "./categories";
import { GARMENT_POINTS, isBodyPoint, isGarmentPoint, type BodyPointId, type GarmentPointId } from "./definitions";
import { normalizeMaterial, type MaterialProfile } from "./material";
import { normalizeBodyMeasurement, normalizeGarmentMeasurement, type RawGarmentInput } from "./normalize";
import { isFitPreference, type FitPreference, type IntendedFit } from "./rules";
import {
  isBodyMeasurementSource,
  isGarmentMeasurementSource,
  type BodyMeasurementSource,
  type GarmentMeasurementSource,
  type Unit,
} from "./types";
import { isUnit } from "./units";

/**
 * Stateless request body for POST /api/v1/fit/evaluate.
 *
 * This is the partner-facing contract: the caller supplies the body profile and the garment
 * variants directly, so the same measurement logic can be embedded in any platform without
 * sharing Parrel's database or marketplace accounts.
 */
export interface EvaluateRequest {
  category: FitCategory;
  construction: Construction;
  intendedFit: IntendedFit;
  preference: FitPreference;
  material: MaterialProfile;
  body: FitBodyInput;
  variants: FitSizeInput[];
}

export interface EvaluateIssue {
  code: string;
  message: string;
  point?: string;
}

export type ParseEvaluateResult =
  | { ok: true; value: EvaluateRequest; warnings: string[] }
  | { ok: false; issues: EvaluateIssue[] };

const MAX_BODY_POINTS = 32;
const MAX_VARIANTS = 100;
const MAX_POINTS_PER_VARIANT = 64;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

/**
 * Validates and normalizes an untrusted evaluate request. Measurements may be sent either as:
 *   { "cm": 92 }                                  canonical centimetres (body) / full circumference (garment)
 *   { "value": "36", "unit": "in" }               raw value with unit (or a typed unit inside value)
 *   { "value": "45", "unit": "cm", "basis": "flat" }  raw garment value; circumference points need basis
 * Optional top-level "unit" is used only for raw values that carry no unit of their own.
 */
export function parseEvaluateRequest(raw: unknown): ParseEvaluateResult {
  if (!isRecord(raw)) return { ok: false, issues: [{ code: "invalid_request", message: "Send a JSON object." }] };
  const issues: EvaluateIssue[] = [];
  const warnings: string[] = [];

  if (!isFitCategory(raw.category)) {
    issues.push({ code: "invalid_category", message: "category must be one of tops, shirts_blouses, trousers, dresses, skirts.", point: "category" });
    return { ok: false, issues };
  }
  const category = raw.category;

  const readFit = (field: "intendedFit" | "preference", value: unknown): FitPreference => {
    if (value === undefined) return "regular";
    if (isFitPreference(value)) return value;
    issues.push({ code: "invalid_fit", message: `${field} must be one of fitted, regular, relaxed, oversized.`, point: field });
    return "regular";
  };
  const intendedFit: IntendedFit = readFit("intendedFit", raw.intendedFit);
  const preference: FitPreference = readFit("preference", raw.preference);

  if (raw.unit !== undefined && !isUnit(raw.unit)) {
    issues.push({ code: "invalid_unit", message: 'unit must be "cm" or "in".', point: "unit" });
  }
  const defaultUnit: Unit | undefined = isUnit(raw.unit) ? raw.unit : undefined;

  const material = normalizeMaterial(raw.material);

  // ----- body -----
  const body: FitBodyInput = { measurements: {} };
  if (!isRecord(raw.body) || !isRecord(raw.body.measurements)) {
    issues.push({ code: "missing_body", message: "body.measurements must be an object of body measurements.", point: "body.measurements" });
  } else {
    const entries = Object.entries(raw.body.measurements);
    if (entries.length === 0) {
      issues.push({ code: "missing_body", message: "Add at least one body measurement.", point: "body.measurements" });
    }
    if (entries.length > MAX_BODY_POINTS) {
      issues.push({ code: "too_many_measurements", message: `A body profile cannot contain more than ${MAX_BODY_POINTS} measurements.`, point: "body.measurements" });
    }
    for (const [point, input] of entries.slice(0, MAX_BODY_POINTS)) {
      const path = `body.measurements.${point}`;
      if (!isBodyPoint(point)) {
        issues.push({ code: "unknown_point", message: `Unknown body measurement "${point}".`, point: path });
        continue;
      }
      if (!isRecord(input)) {
        issues.push({ code: "invalid_measurement", message: "Each measurement must be an object.", point: path });
        continue;
      }
      let source: BodyMeasurementSource = "self_reported";
      if (input.source !== undefined) {
        if (isBodyMeasurementSource(input.source)) source = input.source;
        else {
          issues.push({ code: "invalid_source", message: "source must be self_reported, tailor_measured or other.", point: `${path}.source` });
          continue;
        }
      }
      if ("cm" in input) {
        if (typeof input.cm !== "number") {
          issues.push({ code: "not_a_number", message: "cm must be a number.", point: `${path}.cm` });
          continue;
        }
        const result = normalizeBodyMeasurement(point, { value: input.cm, unit: "cm" });
        if (!result.ok) {
          issues.push(...result.issues.map((issue) => ({ code: issue.code, message: issue.message, point: path })));
          continue;
        }
        body.measurements[point as BodyPointId] = { cm: result.value.cm, source };
      } else if ("value" in input) {
        const result = normalizeBodyMeasurement(
          point,
          { value: input.value as string | number, ...(input.unit !== undefined ? { unit: input.unit as Unit } : {}) },
          { defaultUnit },
        );
        if (!result.ok) {
          issues.push(...result.issues.map((issue) => ({ code: issue.code, message: issue.message, point: path })));
          continue;
        }
        body.measurements[point as BodyPointId] = { cm: result.value.cm, source };
      } else {
        issues.push({ code: "invalid_measurement", message: 'Send either { "cm": number } or { "value": ..., "unit": ... }.', point: path });
      }
    }
  }

  // ----- variants -----
  const variants: FitSizeInput[] = [];
  if (!Array.isArray(raw.variants) || raw.variants.length === 0) {
    issues.push({ code: "missing_variants", message: "variants must be a non-empty array of garment sizes.", point: "variants" });
  } else if (raw.variants.length > MAX_VARIANTS) {
    issues.push({ code: "too_many_variants", message: `A request cannot contain more than ${MAX_VARIANTS} variants.`, point: "variants" });
  } else {
    const seenIds = new Set<string>();
    raw.variants.forEach((variant, index) => {
      const base = `variants[${index}]`;
      if (!isRecord(variant)) {
        issues.push({ code: "invalid_variant", message: "Each variant must be an object.", point: base });
        return;
      }
      const id = typeof variant.id === "string" ? variant.id.trim() : "";
      if (!id || id.length > 64) {
        issues.push({ code: "invalid_variant", message: "Each variant needs an id of 1-64 characters.", point: `${base}.id` });
        return;
      }
      if (seenIds.has(id)) {
        issues.push({ code: "duplicate_variant", message: `Variant id "${id}" is repeated.`, point: `${base}.id` });
        return;
      }
      seenIds.add(id);
      const label = typeof variant.label === "string" && variant.label.trim() ? variant.label.trim().slice(0, 40) : id;
      const measurements: FitSizeInput["measurements"] = {};

      if (!isRecord(variant.measurements)) {
        issues.push({ code: "invalid_measurements", message: "variant.measurements must be an object.", point: `${base}.measurements` });
      } else {
        const entries = Object.entries(variant.measurements);
        if (entries.length > MAX_POINTS_PER_VARIANT) {
          issues.push({ code: "too_many_measurements", message: `A variant cannot contain more than ${MAX_POINTS_PER_VARIANT} measurements.`, point: `${base}.measurements` });
        }
        for (const [point, input] of entries.slice(0, MAX_POINTS_PER_VARIANT)) {
          const path = `${base}.measurements.${point}`;
          if (!isGarmentPoint(point)) {
            issues.push({ code: "unknown_point", message: `Unknown garment measurement "${point}".`, point: path });
            continue;
          }
          if (!isRecord(input)) {
            issues.push({ code: "invalid_measurement", message: "Each measurement must be an object.", point: path });
            continue;
          }
          let source: GarmentMeasurementSource = "seller_reported";
          if (input.source !== undefined) {
            if (isGarmentMeasurementSource(input.source)) source = input.source;
            else {
              issues.push({ code: "invalid_source", message: "source must be seller_reported, independently_measured or other.", point: `${path}.source` });
              continue;
            }
          }
          const isCircumference = GARMENT_POINTS[point].kind === "circumference";
          let result;
          if ("cm" in input) {
            if (typeof input.cm !== "number") {
              issues.push({ code: "not_a_number", message: "cm must be a number.", point: `${path}.cm` });
              continue;
            }
            // Canonical garment cm is always the full circumference for circumference points.
            const canonicalBasis = isCircumference ? "circumference" : "linear";
            if (input.basis !== undefined && input.basis !== canonicalBasis) {
              issues.push({
                code: "basis_invalid",
                message: `cm for ${point} must already be the ${isCircumference ? "full circumference" : "linear length"}. Omit basis, or send { value, unit, basis } for a raw measurement.`,
                point: `${path}.cm`,
              });
              continue;
            }
            result = normalizeGarmentMeasurement(point, {
              value: input.cm,
              unit: "cm",
              basis: canonicalBasis,
            });
          } else if ("value" in input) {
            const rawGarment: RawGarmentInput = {
              value: input.value as string | number,
              ...(input.unit !== undefined ? { unit: input.unit as Unit } : {}),
              ...(input.basis !== undefined ? { basis: input.basis as RawGarmentInput["basis"] } : {}),
            };
            result = normalizeGarmentMeasurement(point, rawGarment, { defaultUnit });
          } else {
            issues.push({ code: "invalid_measurement", message: 'Send either { "cm": number } or { "value": ..., "unit": ..., "basis": ... }.', point: path });
            continue;
          }
          if (!result.ok) {
            issues.push(...result.issues.map((issue) => ({ code: issue.code, message: issue.message, point: path })));
            continue;
          }
          measurements[point as GarmentPointId] = { cm: result.value.cm, source };
        }
      }
      variants.push({ id, label, measurements });
    });
  }

  if (issues.length) return { ok: false, issues };
  return {
    ok: true,
    warnings,
    value: {
      category,
      construction: parseConstruction(category, raw.construction),
      intendedFit,
      preference,
      material,
      body,
      variants,
    },
  };
}
