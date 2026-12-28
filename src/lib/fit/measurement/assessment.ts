import {
  bodyPointsFor,
  garmentPointsFor,
  type Construction,
  type FitCategory,
} from "./categories";
import type { BodyPointId, GarmentPointId } from "./definitions";
import type { Unit } from "./types";

export type FitPreference = "fitted" | "regular" | "relaxed" | "oversized";
export type FitAreaStatus = "within_range" | "too_tight" | "too_loose" | "not_calibrated";
export type FitAssessmentStatus = "recommended" | "needs_measurements" | "needs_calibration" | "no_acceptable_size";

export interface BodyValue { cm: number; source?: "self_reported" | "tailor_measured" | "other" }
export interface GarmentValue { cm: number; source?: "seller_reported" | "independently_measured" | "other" }
export interface FitSizeInput { id: string; label: string; measurements: Partial<Record<GarmentPointId, GarmentValue>> }
export interface FitBodyInput { measurements: Partial<Record<BodyPointId, BodyValue>> }
export interface EaseRule {
  /** Permitted garment-minus-body difference in cm. Set only after tailor-led calibration. */
  minCm: number;
  maxCm: number;
  targetCm: number;
  weight?: number;
  critical?: boolean;
}
export interface FitRuleSet {
  version: string;
  category: FitCategory;
  preference: FitPreference;
  /** Rules are keyed by matching body/garment measurement point IDs. */
  points: Partial<Record<BodyPointId & GarmentPointId, EaseRule>>;
  /** Set true only after independent physical validation. */
  validation: "draft" | "tailor_reviewed" | "pilot_validated";
}
export interface FitAreaResult {
  point: string;
  bodyCm: number;
  garmentCm: number;
  differenceCm: number;
  status: FitAreaStatus;
  critical: boolean;
  explanation: string;
}
export interface FitSizeResult {
  sizeId: string;
  sizeLabel: string;
  status: "acceptable" | "rejected" | "not_assessable";
  score: number | null;
  areas: FitAreaResult[];
  missingBodyPoints: string[];
  missingGarmentPoints: string[];
  reasons: string[];
}
export interface FitAssessment {
  status: FitAssessmentStatus;
  category: FitCategory;
  preference: FitPreference;
  rulesVersion: string | null;
  recommendedSize: { id: string; label: string } | null;
  alternatives: { id: string; label: string; score: number }[];
  sizes: FitSizeResult[];
  missingBodyPoints: string[];
  explanation: string;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const preferenceValue = (p: unknown): p is FitPreference =>
  p === "fitted" || p === "regular" || p === "relaxed" || p === "oversized";

/**
 * Deterministic fit comparison core.
 *
 * It calculates ease/dimensional differences, but deliberately does not invent
 * acceptable ease intervals. A size can only be recommended when every required
 * comparison has an explicitly supplied rule set. Rules remain non-production
 * until reviewed/validated by a tailor and physical try-on study.
 */
export function assessGarmentSizes(args: {
  category: FitCategory;
  construction?: Construction;
  preference: FitPreference;
  body: FitBodyInput;
  sizes: FitSizeInput[];
  rules?: FitRuleSet | null;
}): FitAssessment {
  const { category, construction = {}, preference, body, sizes } = args;
  const requirements = bodyPointsFor(category, construction);
  const garmentRequirements = garmentPointsFor(category, construction);
  const missingBody = requirements.required.filter((p) => !validCm(body.measurements[p]?.cm));
  const rules = args.rules && args.rules.category === category && args.rules.preference === preference
    ? args.rules : null;
  const ruleReady = !!rules && rules.validation !== "draft";
  const sizeResults: FitSizeResult[] = sizes.map((size) => {
    const missingGarment = garmentRequirements.required.filter((p) => !validCm(size.measurements[p]?.cm));
    const missingForSize = [...missingBody];
    const areas: FitAreaResult[] = [];
    const reasons: string[] = [];
    let weightedError = 0;
    let totalWeight = 0;
    let criticalFailure = false;
    let uncalibrated = false;

    for (const bodyPoint of requirements.required) {
      const bodyValue = body.measurements[bodyPoint]?.cm;
      const garmentValue = size.measurements[bodyPoint as GarmentPointId]?.cm;
      if (!validCm(bodyValue) || !validCm(garmentValue)) continue;
      const rule = rules?.points[bodyPoint as BodyPointId & GarmentPointId];
      const difference = round1(garmentValue - bodyValue);
      if (!rule || !Number.isFinite(rule.minCm) || !Number.isFinite(rule.maxCm) ||
          !Number.isFinite(rule.targetCm) || rule.minCm > rule.maxCm ||
          rule.targetCm < rule.minCm || rule.targetCm > rule.maxCm || !ruleReady) {
        uncalibrated = true;
        areas.push({
          point: bodyPoint, bodyCm: bodyValue, garmentCm: garmentValue,
          differenceCm: difference, status: "not_calibrated",
          critical: rule?.critical === true,
          explanation: `Measured difference: ${difference >= 0 ? "+" : ""}${difference} cm. Parrel has not calibrated an acceptable range for this area yet.`,
        });
        continue;
      }
      const status: FitAreaStatus = difference < rule.minCm ? "too_tight"
        : difference > rule.maxCm ? "too_loose" : "within_range";
      const weight = Math.max(0.1, rule.weight ?? 1);
      weightedError += Math.abs(difference - rule.targetCm) * weight;
      totalWeight += weight;
      if (status !== "within_range" && rule.critical) criticalFailure = true;
      areas.push({
        point: bodyPoint, bodyCm: bodyValue, garmentCm: garmentValue,
        differenceCm: difference, status, critical: rule.critical === true,
        explanation: status === "within_range"
          ? `The measured difference is within the calibrated range (${rule.minCm} to ${rule.maxCm} cm).`
          : status === "too_tight"
            ? `The garment is ${round1(rule.minCm - difference)} cm below the calibrated minimum ease for this area.`
            : `The garment is ${round1(difference - rule.maxCm)} cm above the calibrated maximum ease for this area.`,
      });
    }

    const missing = [...new Set([...missingForSize, ...missingGarment])];
    if (missing.length) reasons.push("Required body or garment measurements are missing.");
    if (uncalibrated) reasons.push("One or more required areas do not have validated fit rules.");
    if (criticalFailure) reasons.push("A critical area falls outside its calibrated range.");
    const assessable = missing.length === 0 && !uncalibrated;
    const rejected = criticalFailure || areas.some((a) => a.status === "too_tight" || a.status === "too_loose");
    return {
      sizeId: size.id,
      sizeLabel: size.label,
      status: !assessable ? "not_assessable" : rejected ? "rejected" : "acceptable",
      score: assessable && totalWeight > 0 ? round1(weightedError / totalWeight) : null,
      areas, missingBodyPoints: missingBody,
      missingGarmentPoints: missingGarment,
      reasons,
    };
  });

  const candidates = sizeResults
    .filter((s) => s.status === "acceptable" && s.score !== null)
    .sort((a, b) => (a.score as number) - (b.score as number));
  const alternatives = candidates.slice(1).map((s) => ({ id: s.sizeId, label: s.sizeLabel, score: s.score as number }));
  const missingAcrossSizes = [...new Set(sizeResults.flatMap((s) => [...s.missingBodyPoints, ...s.missingGarmentPoints]))];
  const hasUncalibrated = sizeResults.some((s) => s.areas.some((a) => a.status === "not_calibrated"));
  const status: FitAssessmentStatus = candidates.length
    ? "recommended"
    : missingAcrossSizes.length
      ? "needs_measurements"
      : hasUncalibrated || !ruleReady
        ? "needs_calibration"
        : "no_acceptable_size";

  return {
    status, category, preference, rulesVersion: ruleReady ? rules!.version : null,
    recommendedSize: candidates[0] ? { id: candidates[0].sizeId, label: candidates[0].sizeLabel } : null,
    alternatives,
    sizes: sizeResults,
    missingBodyPoints: missingAcrossSizes,
    explanation: status === "recommended"
      ? "This size is the closest match within the calibrated ranges for all required areas. Check the area-by-area results before relying on it."
      : status === "needs_measurements"
        ? "Add the missing body or garment measurements before Parrel can assess these sizes."
        : status === "needs_calibration"
          ? "Parrel can compare the recorded dimensions, but acceptable ease ranges for this garment category and fit preference still need tailor review and physical validation. No size recommendation has been made."
          : "None of the supplied sizes passed every calibrated required-area constraint. Consider another size or a different garment.",
  };
}

function validCm(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}
