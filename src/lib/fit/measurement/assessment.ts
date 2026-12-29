import { bodyPointsFor, garmentPointsFor, type Construction, type FitCategory } from "./categories";
import { evaluateConfidence, type ConfidenceResult } from "./confidence";
import {
  BODY_POINTS,
  GARMENT_POINTS,
  MEASUREMENT_DEFINITIONS_VERSION,
  type BodyPointId,
  type GarmentPointId,
} from "./definitions";
import { CATEGORY_FIT_POINTS, type ComparisonMode, type FitPointBinding, type FitPointId } from "./mapping";
import { EMPTY_MATERIAL, evaluateMaterialEvidence, type MaterialProfile } from "./material";
import {
  isUsableRuleSet,
  type FitPointRule,
  type FitPreference,
  type FitRuleSet,
  type IntendedFit,
  type RuleValidation,
} from "./rules";
import type { BodyMeasurementSource, GarmentMeasurementSource, ProductDataStatus } from "./types";

/** Version of the assessment algorithm. Bump on any behaviour change so snapshots stay explainable. */
export const FIT_ENGINE_VERSION = "1.1.0";

export const FIT_DISCLAIMER =
  "Fit is an estimate based on the measurements and product information available. It is guidance, not a guarantee of comfort.";

export type FitAreaStatus =
  | "within_range"
  | "too_tight"
  | "too_loose"
  | "too_short"
  | "too_long"
  | "outside_range"
  | "not_calibrated";

export type FitSizeStatus = "acceptable" | "acceptable_with_warning" | "not_recommended" | "not_assessable";
export type FitAssessmentStatus = "recommended" | "needs_measurements" | "needs_calibration" | "no_acceptable_size";

export interface BodyValue {
  cm: number;
  source?: BodyMeasurementSource;
}
export interface GarmentValue {
  cm: number;
  source?: GarmentMeasurementSource;
}
export interface FitSizeInput {
  id: string;
  label: string;
  measurements: Partial<Record<GarmentPointId, GarmentValue>>;
}
export interface FitBodyInput {
  measurements: Partial<Record<BodyPointId, BodyValue>>;
}

export interface FitAreaResult {
  point: FitPointId;
  label: string;
  mode: ComparisonMode;
  bodyPoint: BodyPointId | null;
  garmentPoint: GarmentPointId;
  bodyCm: number | null;
  garmentCm: number | null;
  /**
   * ease/length: garment cm minus body cm.
   * absolute: garment cm minus the rule target cm (null when there is no calibrated rule).
   */
  differenceCm: number | null;
  status: FitAreaStatus;
  critical: boolean;
  explanation: string;
}

export interface FitSizeResult {
  sizeId: string;
  sizeLabel: string;
  status: FitSizeStatus;
  /** Weighted average penalty: 0 is fully inside every calibrated range; lower is better. Null when not assessable. */
  score: number | null;
  areas: FitAreaResult[];
  missingBodyPoints: BodyPointId[];
  missingGarmentPoints: GarmentPointId[];
  uncalibratedPoints: FitPointId[];
  failedCriticalPoints: FitPointId[];
  warnings: string[];
  reasons: string[];
}

export interface FitCalibrationGap {
  ruleSetMatched: boolean;
  ruleSetUsable: boolean;
  ruleSetVersion: string | null;
  validation: RuleValidation | "none";
  /** Required fit points that have no usable calibrated rule for this request. */
  missingPoints: FitPointId[];
}

export interface FitMissingInformation {
  body: BodyPointId[];
  /** Keyed by sizeId; only sizes with missing required garment points appear. */
  garment: Record<string, GarmentPointId[]>;
  calibration: FitCalibrationGap;
}

export interface FitAlternative {
  id: string;
  label: string;
  score: number;
  status: FitSizeStatus;
  tradeOff: string;
}

export interface FitAssessment {
  algorithmVersion: string;
  definitionsVersion: string;
  rulesVersion: string | null;
  calibration: RuleValidation | "uncalibrated";
  status: FitAssessmentStatus;
  category: FitCategory;
  construction: Construction;
  intendedFit: IntendedFit;
  preference: FitPreference;
  recommendedSize: { id: string; label: string; warnings: string[] } | null;
  alternatives: FitAlternative[];
  sizes: FitSizeResult[];
  /** Area-by-area results for the recommended size (empty when there is no recommendation). */
  fitAssessment: FitAreaResult[];
  missingInformation: FitMissingInformation;
  confidence: ConfidenceResult;
  explanation: string;
  disclaimer: string;
}

export interface AssessGarmentSizesArgs {
  category: FitCategory;
  construction?: Construction;
  intendedFit: IntendedFit;
  preference: FitPreference;
  body: FitBodyInput;
  sizes: FitSizeInput[];
  rules?: FitRuleSet | null;
  material?: MaterialProfile;
  productDataStatus?: ProductDataStatus;
}

interface ApplicableBinding {
  binding: FitPointBinding;
  required: boolean;
  bodyRole: "required" | "optional" | "none";
  garmentRole: "required" | "optional" | "none";
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;
const validCm = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;
const unique = <T,>(items: T[]): T[] => [...new Set(items)];

const penaltySlopes = (rule: FitPointRule) => ({
  tight: rule.tightPenaltyPerCm ?? 1,
  loose: rule.loosePenaltyPerCm ?? 1,
});

/** Returns a plain-English problem, or null when the rule is well formed for this fit point. */
function validateRule(rule: FitPointRule, binding: FitPointBinding): string | null {
  if (rule.mode !== undefined && rule.mode !== binding.mode) return "Rule mode does not match the fit point";
  if (![rule.minCm, rule.maxCm, rule.targetCm].every(Number.isFinite)) return "Rule bounds must be finite numbers";
  if (rule.minCm > rule.maxCm) return "Rule minimum is greater than its maximum";
  if (rule.targetCm < rule.minCm || rule.targetCm > rule.maxCm) return "Rule target is outside its interval";
  const weight = rule.weight ?? 1;
  if (!Number.isFinite(weight) || weight <= 0) return "Rule weight must be greater than zero";
  const slopes = penaltySlopes(rule);
  if (!Number.isFinite(slopes.tight) || slopes.tight < 0 || !Number.isFinite(slopes.loose) || slopes.loose < 0) {
    return "Penalty slopes must be zero or greater";
  }
  return null;
}

function labelFor(binding: FitPointBinding): string {
  if (binding.mode === "absolute") return GARMENT_POINTS[binding.garmentPoint].label;
  return BODY_POINTS[binding.bodyPoint as BodyPointId].label;
}

function violationSummary(area: FitAreaResult): string {
  if (area.status === "too_tight") return "closer than the calibrated range";
  if (area.status === "too_loose") return "roomier than the calibrated range";
  if (area.status === "too_short") return "shorter than the calibrated range";
  if (area.status === "too_long") return "longer than the calibrated range";
  if (area.status === "outside_range") return "outside the calibrated garment range";
  return area.status;
}

function calibratedExplanation(
  binding: FitPointBinding,
  rule: FitPointRule,
  status: FitAreaStatus,
  differenceCm: number,
  garmentCm: number,
): string {
  const range = `${rule.minCm} to ${rule.maxCm} cm`;
  if (status === "within_range") {
    return binding.mode === "absolute"
      ? `The garment measurement is within the calibrated range (${range}).`
      : `The measured difference is within the calibrated range (${range}).`;
  }
  if (binding.mode === "absolute") {
    const below = garmentCm < rule.minCm;
    const amount = round1(below ? rule.minCm - garmentCm : garmentCm - rule.maxCm);
    return `The garment measurement is ${amount} cm ${below ? "below" : "above"} the calibrated garment range (${range}).`;
  }
  if (binding.mode === "length") {
    return status === "too_short"
      ? `The garment is ${round1(rule.minCm - differenceCm)} cm shorter than the calibrated range allows.`
      : `The garment is ${round1(differenceCm - rule.maxCm)} cm longer than the calibrated range allows.`;
  }
  if (binding.mode === "linear") {
    const below = differenceCm < rule.minCm;
    const amount = round1(below ? rule.minCm - differenceCm : differenceCm - rule.maxCm);
    return `The linear measurement difference is ${amount} cm ${below ? "below" : "above"} the calibrated range (${range}).`;
  }
  return status === "too_tight"
    ? `The garment is ${round1(rule.minCm - differenceCm)} cm tighter than the calibrated range allows.`
    : `The garment is ${round1(differenceCm - rule.maxCm)} cm roomier than the calibrated range allows.`;
}

function uncalibratedExplanation(binding: FitPointBinding, garmentCm: number, differenceCm: number | null): string {
  if (binding.mode === "absolute") {
    return `Measured garment value: ${garmentCm} cm. Parrel has not calibrated an acceptable range for this point yet.`;
  }
  const diff = differenceCm ?? 0;
  return `Measured difference: ${diff >= 0 ? "+" : ""}${diff} cm. Parrel has not calibrated an acceptable range for this area yet.`;
}

/** Plain-language trade-off of an alternative compared with the recommended size. */
function describeTradeOff(recommended: FitSizeResult, alternative: FitSizeResult): string {
  let deltaSum = 0;
  let compared = 0;
  for (const area of alternative.areas) {
    if (area.mode === "absolute" || area.differenceCm === null) continue;
    const base = recommended.areas.find((item) => item.point === area.point);
    if (!base || base.differenceCm === null) continue;
    deltaSum += area.differenceCm - base.differenceCm;
    compared += 1;
  }
  const average = compared > 0 ? deltaSum / compared : 0;
  const room =
    average >= 0.5
      ? `More room on average (about ${round1(average)} cm more ease)`
      : average <= -0.5
        ? `Closer fit on average (about ${round1(Math.abs(average))} cm less ease)`
        : "Similar overall room";
  const warningDelta = alternative.warnings.length - recommended.warnings.length;
  const warningText =
    warningDelta > 0
      ? `; ${warningDelta} more area${warningDelta === 1 ? "" : "s"} outside the calibrated range`
      : warningDelta < 0
        ? `; ${Math.abs(warningDelta)} fewer area${warningDelta === -1 ? "" : "s"} outside the calibrated range`
        : "";
  return `${room}${warningText}.`;
}

/**
 * Deterministic, policy-driven fit assessment.
 *
 * Every candidate size is evaluated independently:
 *  1. Fit points are mapped explicitly to body and garment measurements (mapping.ts).
 *  2. Ease / length / garment-only differences are calculated in centimetres.
 *  3. Each difference is compared with an interval from a rule set matched on category,
 *     intended fit, shopper preference and (optionally) style. No rule set means no recommendation.
 *  4. Violations of critical points reject a size; other violations add an asymmetric penalty.
 *  5. Candidates are ranked by weighted penalty; critical failures can never be hidden by a good average.
 *  6. A recommendation needs complete required data and a non-draft rule set. Otherwise the engine
 *     returns the measurements it could compare, the calibration gaps and a confidence assessment.
 */
export function assessGarmentSizes(args: AssessGarmentSizesArgs): FitAssessment {
  const { category, construction = {}, intendedFit, preference, body, sizes } = args;

  const bodyRequirements = bodyPointsFor(category, construction);
  const garmentRequirements = garmentPointsFor(category, construction);
  const requiredBody = unique(bodyRequirements.required);
  const optionalBody = unique(bodyRequirements.optional.filter((point) => !requiredBody.includes(point)));
  const requiredGarment = unique(garmentRequirements.required);
  const optionalGarment = unique(garmentRequirements.optional.filter((point) => !requiredGarment.includes(point)));

  const bodyRequiredSet = new Set<string>(requiredBody);
  const bodyOptionalSet = new Set<string>(optionalBody);
  const garmentRequiredSet = new Set<string>(requiredGarment);
  const garmentOptionalSet = new Set<string>(optionalGarment);

  const applicable: ApplicableBinding[] = [];
  for (const binding of CATEGORY_FIT_POINTS[category]) {
    const bodyRole: ApplicableBinding["bodyRole"] = !binding.bodyPoint
      ? "none"
      : bodyRequiredSet.has(binding.bodyPoint)
        ? "required"
        : bodyOptionalSet.has(binding.bodyPoint)
          ? "optional"
          : "none";
    const garmentRole: ApplicableBinding["garmentRole"] = garmentRequiredSet.has(binding.garmentPoint)
      ? "required"
      : garmentOptionalSet.has(binding.garmentPoint)
        ? "optional"
        : "none";
    if (bodyRole === "none" && garmentRole === "none") continue;
    const required =
      binding.mode === "absolute"
        ? garmentRole === "required"
        : bodyRole === "required" && garmentRole === "required";
    applicable.push({ binding, required, bodyRole, garmentRole });
  }

  const missingBody = requiredBody.filter((point) => !validCm(body.measurements[point]?.cm));

  const query = { category, intendedFit, preference, style: construction.style };
  const matchedRules =
    args.rules &&
    args.rules.category === query.category &&
    args.rules.intendedFit === query.intendedFit &&
    args.rules.preference === query.preference &&
    (args.rules.style === undefined || args.rules.style === query.style)
      ? args.rules
      : null;
  const usableRules = isUsableRuleSet(matchedRules, query) ? matchedRules : null;

  const requiredBindings = applicable.filter((item) => item.required);
  const missingRulePoints: FitPointId[] = requiredBindings
    .filter((item) => {
      if (!usableRules) return true;
      const rule = usableRules.points[item.binding.id];
      return !rule || validateRule(rule, item.binding) !== null;
    })
    .map((item) => item.binding.id);

  const sizeResults: FitSizeResult[] = sizes.map((size) => {
    const missingGarment = requiredGarment.filter((point) => !validCm(size.measurements[point]?.cm));
    const areas: FitAreaResult[] = [];
    const uncalibratedRequired = new Set<FitPointId>();
    const failedCritical = new Set<FitPointId>();
    let weightedPenalty = 0;
    let totalWeight = 0;

    for (const item of applicable) {
      const { binding, required } = item;
      const bodyCm = binding.bodyPoint ? body.measurements[binding.bodyPoint]?.cm : undefined;
      const garmentCm = size.measurements[binding.garmentPoint]?.cm;
      const hasGarment = validCm(garmentCm);
      const hasBody = !binding.bodyPoint || validCm(bodyCm);

      // Missing required garment/body data is reported in the per-size missing lists.
      // An optional point without both sides is simply not compared.
      if (!hasGarment || !hasBody) continue;

      const label = labelFor(binding);
      const measuredDifference =
        binding.mode === "absolute" ? null : round1((garmentCm as number) - (bodyCm as number));
      const rule = usableRules ? usableRules.points[binding.id] : undefined;
      const ruleProblem = rule ? validateRule(rule, binding) : "missing";

      if (!rule || ruleProblem) {
        if (required) {
          uncalibratedRequired.add(binding.id);
          areas.push({
            point: binding.id,
            label,
            mode: binding.mode,
            bodyPoint: binding.bodyPoint ?? null,
            garmentPoint: binding.garmentPoint,
            bodyCm: binding.bodyPoint && hasBody ? (bodyCm as number) : null,
            garmentCm: garmentCm as number,
            differenceCm: measuredDifference,
            status: "not_calibrated",
            critical: rule?.critical === true,
            explanation: uncalibratedExplanation(binding, garmentCm as number, measuredDifference),
          });
        }
        continue;
      }

      const sloped = penaltySlopes(rule);
      const weight = rule.weight ?? 1;
      let status: FitAreaStatus;
      let differenceCm: number;
      let penalty = 0;

      if (binding.mode === "absolute") {
        const value = garmentCm as number;
        differenceCm = round1(value - rule.targetCm);
        if (value < rule.minCm) {
          status = "outside_range";
          penalty = (rule.minCm - value) * sloped.tight;
        } else if (value > rule.maxCm) {
          status = "outside_range";
          penalty = (value - rule.maxCm) * sloped.loose;
        } else {
          status = "within_range";
        }
      } else {
        differenceCm = measuredDifference as number;
        if (differenceCm < rule.minCm) {
          status = binding.mode === "length" ? "too_short" : binding.mode === "ease" ? "too_tight" : "outside_range";
          penalty = (rule.minCm - differenceCm) * sloped.tight;
        } else if (differenceCm > rule.maxCm) {
          status = binding.mode === "length" ? "too_long" : binding.mode === "ease" ? "too_loose" : "outside_range";
          penalty = (differenceCm - rule.maxCm) * sloped.loose;
        } else {
          status = "within_range";
        }
      }

      weightedPenalty += penalty * weight;
      totalWeight += weight;
      const critical = rule.critical === true;
      if (status !== "within_range" && critical) failedCritical.add(binding.id);

      areas.push({
        point: binding.id,
        label,
        mode: binding.mode,
        bodyPoint: binding.bodyPoint ?? null,
        garmentPoint: binding.garmentPoint,
        bodyCm: binding.bodyPoint && hasBody ? (bodyCm as number) : null,
        garmentCm: garmentCm as number,
        differenceCm,
        status,
        critical,
        explanation: calibratedExplanation(binding, rule, status, differenceCm, garmentCm as number),
      });
    }

    const assessable = missingBody.length === 0 && missingGarment.length === 0 && uncalibratedRequired.size === 0;
    let status: FitSizeStatus;
    if (!assessable) status = "not_assessable";
    else if (failedCritical.size > 0) status = "not_recommended";
    else if (areas.some((area) => area.status !== "within_range" && area.status !== "not_calibrated" && !area.critical)) {
      status = "acceptable_with_warning";
    } else status = "acceptable";

    const warnings = areas
      .filter((area) => area.status !== "within_range" && area.status !== "not_calibrated")
      .map((area) => `${area.label} is ${violationSummary(area)}`);

    const reasons: string[] = [];
    if (missingBody.length || missingGarment.length) reasons.push("Required body or garment measurements are missing.");
    if (uncalibratedRequired.size > 0) reasons.push("One or more required areas do not have validated fit rules.");
    if (failedCritical.size > 0) reasons.push("A critical area falls outside its calibrated range.");
    if (status === "acceptable_with_warning") reasons.push("Some areas fall outside their calibrated range.");

    return {
      sizeId: size.id,
      sizeLabel: size.label,
      status,
      score: assessable && totalWeight > 0 ? round2(weightedPenalty / totalWeight) : null,
      areas,
      missingBodyPoints: missingBody,
      missingGarmentPoints: missingGarment,
      uncalibratedPoints: [...uncalibratedRequired],
      failedCriticalPoints: [...failedCritical],
      warnings,
      reasons,
    };
  });

  const candidates = sizeResults
    .filter((size) => (size.status === "acceptable" || size.status === "acceptable_with_warning") && size.score !== null)
    .slice()
    .sort((a, b) =>
      (a.score as number) - (b.score as number) ||
      Number(a.status !== "acceptable") - Number(b.status !== "acceptable") ||
      a.warnings.length - b.warnings.length,
    );

  const best = candidates[0] ?? null;
  const alternatives: FitAlternative[] = best
    ? candidates.slice(1).map((size) => ({
        id: size.sizeId,
        label: size.sizeLabel,
        score: size.score as number,
        status: size.status,
        tradeOff: describeTradeOff(best, size),
      }))
    : [];

  const garmentMissingBySize: Record<string, GarmentPointId[]> = {};
  for (const size of sizeResults) {
    if (size.missingGarmentPoints.length > 0) garmentMissingBySize[size.sizeId] = size.missingGarmentPoints;
  }

  const anyCompleteGarmentSize = sizeResults.some((size) => size.missingGarmentPoints.length === 0);
  const anyAssessableSize = sizeResults.some(
    (size) => size.status === "acceptable" || size.status === "acceptable_with_warning" || size.status === "not_recommended",
  );

  let status: FitAssessmentStatus;
  if (best) status = "recommended";
  else if (missingBody.length > 0) status = "needs_measurements";
  else if (sizes.length === 0 || !anyCompleteGarmentSize) status = "needs_measurements";
  else if (anyAssessableSize) status = "no_acceptable_size";
  else status = "needs_calibration";

  const calibration: FitCalibrationGap = {
    ruleSetMatched: matchedRules !== null,
    ruleSetUsable: usableRules !== null,
    ruleSetVersion: matchedRules?.version ?? null,
    validation: usableRules ? usableRules.validation : matchedRules ? "draft" : "none",
    missingPoints: missingRulePoints,
  };

  const recommendedInput = best ? sizes.find((size) => size.id === best.sizeId) : undefined;
  const comparedAreas = best ? best.areas.filter((area) => area.garmentCm !== null) : [];
  const bodySources = comparedAreas
    .filter((area) => area.bodyPoint !== null)
    .map((area) => body.measurements[area.bodyPoint as BodyPointId]?.source ?? "self_reported");
  const garmentSources = best && recommendedInput
    ? comparedAreas.map((area) => recommendedInput.measurements[area.garmentPoint]?.source ?? "seller_reported")
    : [];
  const optionalMeasurementsMissing =
    best !== null &&
    usableRules !== null &&
    applicable.some((item) => {
      if (item.required) return false;
      // Only note optional points that actually have a calibrated rule; otherwise they were never scored.
      const rule = usableRules.points[item.binding.id];
      if (!rule || validateRule(rule, item.binding) !== null) return false;
      const bodyMissing =
        item.bodyRole === "optional" &&
        item.binding.bodyPoint !== undefined &&
        !validCm(body.measurements[item.binding.bodyPoint]?.cm);
      const garmentMissing =
        item.garmentRole === "optional" && !validCm(recommendedInput?.measurements[item.binding.garmentPoint]?.cm);
      return bodyMissing || garmentMissing;
    });

  const materialEvidence = evaluateMaterialEvidence(args.material ?? EMPTY_MATERIAL);
  const confidence = evaluateConfidence({
    recommended: best !== null,
    rulesValidation: usableRules ? usableRules.validation : matchedRules ? "draft" : "none",
    hasWarnings: !!best && best.warnings.length > 0,
    bodySources,
    garmentSources,
    material: materialEvidence,
    productDataStatus: args.productDataStatus,
    optionalMeasurementsMissing,
  });

  let explanation: string;
  if (status === "recommended" && best) {
    explanation = best.warnings.length > 0
      ? "This size is the closest match within the calibrated ranges, with warnings in some areas. Check the area-by-area results before relying on it."
      : "This size is within the calibrated ranges for every assessed area. Check the area-by-area results before relying on it.";
  } else if (status === "needs_measurements") {
    const needBody = missingBody.length > 0;
    const needGarment = sizes.length === 0 || !anyCompleteGarmentSize;
    explanation = needBody && needGarment
      ? "Add the missing body measurements and seller garment measurements before Parrel can assess these sizes."
      : needBody
        ? "Add the missing body measurements before Parrel can assess these sizes."
        : "The seller still needs to add garment measurements for every required point before Parrel can assess the available sizes.";
  } else if (status === "needs_calibration") {
    explanation = usableRules
      ? "Some required measurements do not have validated fit limits yet, so Parrel has compared what it can but has not recommended a size."
      : "Parrel has compared your measurements with each size below. Fit limits for this garment type and your fit preference still need tailor review and try-on testing before a size can be recommended.";
  } else {
    explanation = "None of the supplied sizes passed every calibrated required-area constraint. Consider another size or a different garment.";
  }

  return {
    algorithmVersion: FIT_ENGINE_VERSION,
    definitionsVersion: MEASUREMENT_DEFINITIONS_VERSION,
    rulesVersion: usableRules?.version ?? null,
    calibration: usableRules ? usableRules.validation : "uncalibrated",
    status,
    category,
    construction,
    intendedFit,
    preference,
    recommendedSize: best ? { id: best.sizeId, label: best.sizeLabel, warnings: best.warnings } : null,
    alternatives,
    sizes: sizeResults,
    fitAssessment: best ? best.areas : [],
    missingInformation: { body: missingBody, garment: garmentMissingBySize, calibration },
    confidence,
    explanation,
    disclaimer: FIT_DISCLAIMER,
  };
}
