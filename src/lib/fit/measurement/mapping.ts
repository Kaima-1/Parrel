import type { FitCategory } from "./categories";
import type { BodyPointId, GarmentPointId } from "./definitions";

/**
 * How a garment measurement is compared with a body measurement (or with a garment target).
 *
 * ease:     circumference difference (garment minus body), the classic garment ease.
 * length:   a body/garment length compared with the matching body length (garment minus body).
 * linear:   a linear dimension such as shoulder width, compared directly with its body point.
 * absolute: a garment-only dimension (length, rise, hem, armhole...). Compared with a garment
 *           target range in cm, not with a body circumference. differenceCm = garment - target.
 *
 * Thresholds for every mode still come only from calibrated rule sets; nothing here is a threshold.
 */
export const COMPARISON_MODES = ["ease", "length", "linear", "absolute"] as const;
export type ComparisonMode = (typeof COMPARISON_MODES)[number];

/** Garment measurements with no matching body measurement. They belong to a garment's silhouette or design. */
export const GARMENT_ONLY_POINT_IDS = [
  "front_rise", "back_rise", "outseam", "leg_opening", "length", "hem", "armhole",
] as const;
export type GarmentOnlyPointId = (typeof GARMENT_ONLY_POINT_IDS)[number];

/** A fit point is one comparable dimension of the garment. Its id is how rules and results name it. */
export type FitPointId = BodyPointId | GarmentOnlyPointId;

export interface FitPointBinding {
  /** Stable fit-point key used in rule sets and assessment results. */
  id: FitPointId;
  mode: ComparisonMode;
  /** Body measurement to compare. Absent for garment-only (absolute) points. */
  bodyPoint?: BodyPointId;
  /** Garment measurement to compare. */
  garmentPoint: GarmentPointId;
}

type SharedPointId = Extract<BodyPointId, GarmentPointId>;

const ease = (bodyPoint: BodyPointId, garmentPoint: GarmentPointId): FitPointBinding =>
  ({ id: bodyPoint, mode: "ease", bodyPoint, garmentPoint });
/** Same-named body and garment circumference point. */
const same = (point: SharedPointId): FitPointBinding => ease(point, point);
const length = (bodyPoint: BodyPointId, garmentPoint: GarmentPointId): FitPointBinding =>
  ({ id: bodyPoint, mode: "length", bodyPoint, garmentPoint });
const linear = (bodyPoint: BodyPointId, garmentPoint: GarmentPointId): FitPointBinding =>
  ({ id: bodyPoint, mode: "linear", bodyPoint, garmentPoint });
const absolute = (garmentPoint: GarmentOnlyPointId): FitPointBinding =>
  ({ id: garmentPoint, mode: "absolute", garmentPoint });

/**
 * DRAFT body-to-garment comparison map per category, pending tailor/fashion-designer review.
 *
 * This is the single place that says which body point is compared with which garment point.
 * It intentionally does not compare every garment measurement with a same-named body one:
 * - body upper_arm is compared with garment sleeve_width (never with the armhole seam),
 * - body arm_length is compared with garment sleeve_length,
 * - body neck is compared with garment collar,
 * - rises, outseam, leg opening, hem, length and armhole are garment-only (absolute) dimensions.
 *
 * Whether a binding is required, optional or not applicable is resolved by categories.ts
 * (bodyPointsFor / garmentPointsFor), so construction rules such as sleeves and collar stay in one place.
 */
export const CATEGORY_FIT_POINTS: Record<FitCategory, readonly FitPointBinding[]> = {
  tops: [
    same("bust"),
    linear("shoulder_width", "shoulder_width"),
    same("waist"),
    ease("upper_arm", "sleeve_width"),
    length("arm_length", "sleeve_length"),
    absolute("length"),
  ],
  shirts_blouses: [
    same("bust"),
    same("waist"),
    same("shoulder_width"),
    ease("upper_arm", "sleeve_width"),
    length("arm_length", "sleeve_length"),
    ease("neck", "collar"),
    absolute("length"),
    absolute("armhole"),
  ],
  trousers: [
    same("waist"),
    same("hip"),
    same("thigh"),
    length("inseam", "inseam"),
    absolute("front_rise"),
    absolute("back_rise"),
    absolute("outseam"),
    absolute("leg_opening"),
  ],
  dresses: [
    same("bust"),
    same("waist"),
    same("hip"),
    same("shoulder_width"),
    ease("upper_arm", "sleeve_width"),
    length("arm_length", "sleeve_length"),
    absolute("armhole"),
    absolute("length"),
  ],
  skirts: [
    same("waist"),
    same("hip"),
    absolute("length"),
    absolute("hem"),
  ],
};

export const isFitPointId = (category: FitCategory, value: unknown): value is FitPointId =>
  typeof value === "string" && CATEGORY_FIT_POINTS[category].some((binding) => binding.id === value);

export const findFitPointBinding = (category: FitCategory, point: FitPointId): FitPointBinding | undefined =>
  CATEGORY_FIT_POINTS[category].find((binding) => binding.id === point);
