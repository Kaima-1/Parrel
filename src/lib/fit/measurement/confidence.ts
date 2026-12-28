import type { MaterialEvidence } from "./material";
import type { RuleValidation } from "./rules";
import type { BodyMeasurementSource, GarmentMeasurementSource, ProductDataStatus } from "./types";

/**
 * Confidence is about the EVIDENCE behind a result, not a claimed probability that the garment fits.
 * The rubric is intentionally simple and transparent; it is not a statistical accuracy claim.
 */
export type ConfidenceLevel = "none" | "low" | "moderate" | "high";

export interface ConfidenceInputs {
  /** True only when a size was actually recommended. */
  recommended: boolean;
  rulesValidation: RuleValidation | "none";
  /** True when the recommended size has non-critical areas outside their calibrated range. */
  hasWarnings: boolean;
  bodySources: BodyMeasurementSource[];
  /** Source per compared garment measurement of the recommended size. */
  garmentSources: GarmentMeasurementSource[];
  material: MaterialEvidence;
  productDataStatus?: ProductDataStatus;
  optionalMeasurementsMissing: boolean;
}

export interface ConfidenceResult {
  level: ConfidenceLevel;
  reasons: string[];
}

/**
 * Rubric for a recommendation:
 *   +2 rules pilot_validated, +1 rules tailor_reviewed
 *   +1 every compared body measurement is tailor_measured
 *   +1 every compared garment measurement is independently_measured
 *   -1 when the recommended size has non-critical warnings
 * Then: >= 4 high, >= 2 moderate, otherwise low.
 * A recommendation always needs non-draft rules, so the common case (tailor-reviewed rules,
 * self-reported body, seller-reported garment) lands at low until the pilot validates the rules.
 */
export function evaluateConfidence(inputs: ConfidenceInputs): ConfidenceResult {
  const reasons: string[] = [];
  if (!inputs.recommended) {
    if (inputs.rulesValidation === "draft") reasons.push("Fit rules for this category are still drafts.");
    else if (inputs.rulesValidation === "none") reasons.push("No calibrated fit rules matched this garment type and fit.");
    else reasons.push("No size was recommended, so no confidence can be given.");
    return { level: "none", reasons };
  }

  let score = 0;
  if (inputs.rulesValidation === "pilot_validated") {
    score += 2;
    reasons.push("Fit rules have passed pilot validation.");
  } else if (inputs.rulesValidation === "tailor_reviewed") {
    score += 1;
    reasons.push("Fit rules were reviewed by a tailor, but have not yet been validated in physical try-ons.");
  } else {
    reasons.push("Fit rules are not calibrated.");
  }

  const bodyTailor = inputs.bodySources.length > 0 && inputs.bodySources.every((source) => source === "tailor_measured");
  if (bodyTailor) {
    score += 1;
    reasons.push("Body measurements were taken by a tailor.");
  } else if (inputs.bodySources.some((source) => source !== "tailor_measured")) {
    reasons.push("Body measurements are self-reported and were not independently checked.");
  }

  const garmentChecked =
    inputs.garmentSources.length > 0 && inputs.garmentSources.every((source) => source === "independently_measured");
  if (garmentChecked) {
    score += 1;
    reasons.push("Garment measurements were independently measured.");
  } else {
    reasons.push("Garment measurements are seller-reported and were not independently verified.");
  }

  if (inputs.hasWarnings) {
    score -= 1;
    reasons.push("The recommended size has areas outside the calibrated range.");
  }

  if (inputs.productDataStatus && inputs.productDataStatus !== "verified") {
    reasons.push(`Product fit data status is "${inputs.productDataStatus}", not independently verified.`);
  }
  if (inputs.material.level === 1) {
    reasons.push("Fabric information is incomplete or unknown and was not used in the fit calculation.");
  } else {
    reasons.push("Fabric stretch is seller-reported only and was not used to widen fit ranges.");
  }
  if (inputs.optionalMeasurementsMissing) {
    reasons.push("Some optional measurements were not supplied, so those areas were not scored.");
  }

  const level: ConfidenceLevel = score >= 4 ? "high" : score >= 2 ? "moderate" : "low";
  return { level, reasons };
}
