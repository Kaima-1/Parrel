import type { MeasurementDefinition } from "./types";

/**
 * Bump this whenever a definition, protocol or plausible range changes.
 * Assessments should store it so an old recommendation can be explained later.
 * "-draft" means the tailor/fashion-designer review has not happened yet.
 */
export const MEASUREMENT_DEFINITIONS_VERSION = "0.2.0-draft";

export const BODY_POINT_IDS = [
  "bust", "waist", "hip", "shoulder_width", "upper_arm", "arm_length", "thigh", "inseam", "neck",
] as const;
export type BodyPointId = (typeof BODY_POINT_IDS)[number];

export const GARMENT_POINT_IDS = [
  "bust", "waist", "hip", "shoulder_width", "sleeve_width", "sleeve_length", "armhole", "collar",
  "thigh", "front_rise", "back_rise", "inseam", "outseam", "leg_opening", "length", "hem",
] as const;
export type GarmentPointId = (typeof GARMENT_POINT_IDS)[number];

type Def<Id extends string> = MeasurementDefinition<Id>;
const d = <Id extends string>(
  id: Id, label: string, kind: "circumference" | "linear", plausibleCm: readonly [number, number],
  protocol: string, needsTailorReview = true,
): Def<Id> => ({ id, label, kind, protocol, plausibleCm, needsTailorReview });

/** Body measurements are always full circumference (or a length). Never flat. */
export const BODY_POINTS: Record<BodyPointId, Def<BodyPointId>> = {
  bust: d("bust", "Bust / chest", "circumference", [50, 200], "Around the fullest part of the chest, tape level at the back, not tight."),
  waist: d("waist", "Waist", "circumference", [40, 200], "Around the natural waist, the narrowest part of the torso."),
  hip: d("hip", "Hip (full)", "circumference", [50, 220], "Around the fullest part of the hips and seat, feet together."),
  shoulder_width: d("shoulder_width", "Shoulder width", "linear", [25, 70], "Across the back from one shoulder point to the other."),
  upper_arm: d("upper_arm", "Upper arm", "circumference", [12, 70], "Around the fullest part of the upper arm, arm relaxed."),
  arm_length: d("arm_length", "Arm length", "linear", [40, 100], "From the shoulder point to the wrist bone, arm slightly bent."),
  thigh: d("thigh", "Thigh", "circumference", [25, 120], "Around the fullest part of the upper thigh."),
  inseam: d("inseam", "Inseam", "linear", [40, 110], "From the crotch to the ankle bone along the inside of the leg."),
  neck: d("neck", "Neck", "circumference", [25, 65], "Around the base of the neck, tape comfortably without pulling tight."),
};

/**
 * Garment measurements. For circumference points, a seller may enter a flat (laid-out) width or the full
 * circumference; the normalizer converts flat to circumference. plausibleCm is circumference-equivalent.
 */
export const GARMENT_POINTS: Record<GarmentPointId, Def<GarmentPointId>> = {
  bust: d("bust", "Bust / chest", "circumference", [60, 260], "Under the sleeves, at the fullest point of the chest, garment closed and laid flat."),
  waist: d("waist", "Waist", "circumference", [40, 220], "At the waistline (or waistband top edge for trousers and skirts), garment closed."),
  hip: d("hip", "Hip", "circumference", [60, 260], "At the fullest point of the hip, garment closed and laid flat."),
  shoulder_width: d("shoulder_width", "Shoulder width", "linear", [25, 80], "Straight across the back, shoulder seam to shoulder seam."),
  sleeve_width: d("sleeve_width", "Sleeve width (upper arm)", "circumference", [12, 90], "Across the sleeve just below the armhole, laid flat."),
  sleeve_length: d("sleeve_length", "Sleeve length", "linear", [5, 100], "From the shoulder seam to the sleeve edge."),
  armhole: d("armhole", "Armhole", "circumference", [20, 100], "Around the armhole seam. Straight vs. curved convention to be confirmed with a tailor."),
  collar: d("collar", "Collar / neck", "circumference", [25, 60], "Around the collar band, buttoned, from the centre of the button to the buttonhole end."),
  thigh: d("thigh", "Thigh", "circumference", [30, 140], "Across the leg 2.5 cm below the crotch seam, laid flat."),
  front_rise: d("front_rise", "Front rise", "linear", [15, 50], "From the crotch seam to the top of the waistband at the front."),
  back_rise: d("back_rise", "Back rise", "linear", [20, 65], "From the crotch seam to the top of the waistband at the back."),
  inseam: d("inseam", "Inseam", "linear", [5, 100], "From the crotch seam to the hem along the inside leg."),
  outseam: d("outseam", "Outseam", "linear", [30, 130], "From the top of the waistband to the hem along the outside leg."),
  leg_opening: d("leg_opening", "Leg opening", "circumference", [15, 100], "Across the hem of the leg, laid flat."),
  length: d("length", "Garment length", "linear", [20, 200], "From the highest point of the shoulder (or waistband) to the hem."),
  hem: d("hem", "Hem", "circumference", [40, 800], "Around the bottom hem, fully opened out. Full-circle skirts can be very wide."),
};

export const isBodyPoint = (id: string): id is BodyPointId => Object.prototype.hasOwnProperty.call(BODY_POINTS, id);
export const isGarmentPoint = (id: string): id is GarmentPointId => Object.prototype.hasOwnProperty.call(GARMENT_POINTS, id);
