/**
 * Shared types for the fit engine's measurement layer.
 * Pure TypeScript: no imports from the rest of Parrel, no I/O, no side effects.
 */

export type Unit = "cm" | "in";

/** Where a body measurement came from. Used for assessment provenance and confidence only. */
export type BodyMeasurementSource = "self_reported" | "tailor_measured" | "other";
export const BODY_MEASUREMENT_SOURCES: readonly BodyMeasurementSource[] = ["self_reported", "tailor_measured", "other"];

/** Where a garment measurement came from. "independently_measured" means someone other than the seller checked it. */
export type GarmentMeasurementSource = "seller_reported" | "independently_measured" | "other";
export const GARMENT_MEASUREMENT_SOURCES: readonly GarmentMeasurementSource[] = ["seller_reported", "independently_measured", "other"];

/** Product fit-data state defined in migration 145. "verified" is reserved for independent checks. */
export type ProductDataStatus = "unassessed" | "basic" | "structured" | "verified";

export const isBodyMeasurementSource = (value: unknown): value is BodyMeasurementSource =>
  typeof value === "string" && (BODY_MEASUREMENT_SOURCES as readonly string[]).includes(value);
export const isGarmentMeasurementSource = (value: unknown): value is GarmentMeasurementSource =>
  typeof value === "string" && (GARMENT_MEASUREMENT_SOURCES as readonly string[]).includes(value);
export const isProductDataStatus = (value: unknown): value is ProductDataStatus =>
  value === "unassessed" || value === "basic" || value === "structured" || value === "verified";

/** circumference: goes around the body/garment. linear: a straight or point-to-point length. */
export type MeasurementKind = "circumference" | "linear";

/**
 * How a garment value was taken.
 * flat: laid flat and measured straight across (half the circumference).
 * circumference: the full distance around.
 * linear: a length, so flat/circumference does not apply.
 */
export type MeasurementBasis = "flat" | "circumference" | "linear";

/** Optional note for stretchy parts such as elastic waistbands. Carried along, not used in any calculation yet. */
export type GarmentState = "relaxed" | "stretched";

export type IssueCode =
  | "unknown_point"
  | "unparseable"
  | "not_a_number"
  | "non_positive"
  | "unit_missing"
  | "unit_invalid"
  | "basis_missing"
  | "basis_invalid"
  | "out_of_range"
  | "possible_unit_mix_up"
  | "possible_basis_mix_up";

export interface Issue {
  code: IssueCode;
  message: string;
  point?: string;
}

export type Result<T> =
  | { ok: true; value: T; warnings: Issue[] }
  | { ok: false; issues: Issue[] };

export interface MeasurementDefinition<Id extends string = string> {
  id: Id;
  label: string;
  kind: MeasurementKind;
  /** How to take this measurement. Shown to customers and sellers, so keep it plain. */
  protocol: string;
  /**
   * Data-entry sanity bounds in cm (circumference-equivalent for circumference points).
   * These catch typos and unit mistakes. They are NOT fit thresholds and say nothing about what fits.
   * Provisional until reviewed with a tailor.
   */
  plausibleCm: readonly [number, number];
  /** True while the definition still needs sign-off from a tailor or fashion designer. */
  needsTailorReview: boolean;
}
