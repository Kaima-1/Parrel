/**
 * Fabric/material profile and evidence grading.
 *
 * The engine is deliberately conservative: seller-reported stretch never widens an ease range.
 * It only tells us how much we know about the fabric, which affects confidence wording.
 *
 * Evidence levels (from the project handover):
 *  1. Unknown or generic description: no numerical stretch allowance, lowest confidence.
 *  2. Seller-reported stretch category and direction: qualitative context only, no range widening.
 *  3. Independently tested stretch, growth and recovery: NOT COLLECTED YET. Reserved for a future
 *     tested-material workflow and calibrated material adjustments.
 */

export const MATERIAL_STRETCH_VALUES = ["unknown", "none", "slight", "moderate", "high"] as const;
export type MaterialStretch = (typeof MATERIAL_STRETCH_VALUES)[number];

export const MATERIAL_DIRECTION_VALUES = ["unknown", "horizontal", "vertical", "multidirectional"] as const;
export type MaterialDirection = (typeof MATERIAL_DIRECTION_VALUES)[number];

export const MATERIAL_RECOVERY_VALUES = ["unknown", "poor", "moderate", "good"] as const;
export type MaterialRecovery = (typeof MATERIAL_RECOVERY_VALUES)[number];

export const MATERIAL_LINING_VALUES = ["unknown", "lined", "unlined"] as const;
export type MaterialLining = (typeof MATERIAL_LINING_VALUES)[number];

export interface MaterialProfile {
  composition: string;
  stretch: MaterialStretch;
  stretchDirection: MaterialDirection;
  recovery: MaterialRecovery;
  lining: MaterialLining;
}

export const EMPTY_MATERIAL: MaterialProfile = {
  composition: "",
  stretch: "unknown",
  stretchDirection: "unknown",
  recovery: "unknown",
  lining: "unknown",
};

const oneOf = <T extends string>(allowed: readonly T[], value: unknown, fallback: T): T =>
  typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;

/** Reads untrusted material input. Unknown or invalid enum values become "unknown", never an assumed property. */
export function normalizeMaterial(raw: unknown): MaterialProfile {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    composition: typeof source.composition === "string" ? source.composition.trim().slice(0, 160) : "",
    stretch: oneOf(MATERIAL_STRETCH_VALUES, source.stretch, "unknown"),
    stretchDirection: oneOf(MATERIAL_DIRECTION_VALUES, source.stretchDirection, "unknown"),
    recovery: oneOf(MATERIAL_RECOVERY_VALUES, source.recovery, "unknown"),
    lining: oneOf(MATERIAL_LINING_VALUES, source.lining, "unknown"),
  };
}

export interface MaterialEvidence {
  /** 1 = little or unusable info, 2 = seller-reported stretch category/direction. Level 3 is not collected yet. */
  level: 1 | 2;
  /** Always true today: no material adjustment is applied to fit ranges. */
  sellerReportedOnly: true;
  /** Whether a calibrated stretch adjustment may use this evidence. Always false until Level 3 exists. */
  eligibleForStretchAdjustment: false;
  notes: string[];
}

/** Grades material evidence without changing any fit threshold. */
export function evaluateMaterialEvidence(material: MaterialProfile = EMPTY_MATERIAL): MaterialEvidence {
  const notes: string[] = [];
  const stretchKnown = material.stretch !== "unknown";
  const directionKnown = material.stretchDirection !== "unknown";
  const noStretch = material.stretch === "none";
  const level2 = stretchKnown && (noStretch || directionKnown);

  if (!stretchKnown) notes.push("Stretch behaviour is unknown.");
  else if (!noStretch && !directionKnown) notes.push("Stretch direction is unknown, so the stretch level cannot be interpreted.");
  if (level2 && !noStretch && material.recovery === "unknown") notes.push("Recovery after stretching is unknown.");
  if (material.composition === "") notes.push("Fabric composition was not supplied.");
  if (material.lining === "unknown") notes.push("Lining information is unknown.");

  return {
    level: level2 ? 2 : 1,
    sellerReportedOnly: true,
    eligibleForStretchAdjustment: false,
    notes,
  };
}
