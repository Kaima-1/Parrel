import type { BodyPointId, GarmentPointId } from "./definitions";

/**
 * Fit categories. Not the same as Parrel's shop categories (women / men / kids ...): those say who a product is for,
 * these say what kind of garment it is and therefore which measurements matter.
 */
export const FIT_CATEGORIES = ["tops", "shirts_blouses", "trousers", "dresses", "skirts"] as const;
export type FitCategory = (typeof FIT_CATEGORIES)[number];

export const isFitCategory = (v: unknown): v is FitCategory =>
  typeof v === "string" && (FIT_CATEGORIES as readonly string[]).includes(v);

/**
 * Shop categories where fit measurement prompts and the customer Check fit are offered.
 * Fit data for products in other shop categories (kids, shoes, lingerie...) is ignored by the fit check.
 */
export const FIT_ELIGIBLE_SHOP_CATEGORIES = ["women", "men"] as const;
export function isFitEligibleShopCategory(v: unknown): boolean {
  return typeof v === "string" && (FIT_ELIGIBLE_SHOP_CATEGORIES as readonly string[]).includes(v);
}

/**
 * Best-effort garment type from a product title, used only when the seller has not picked a fit category.
 * Deterministic keyword order. Returns null when the type is unclear so we do not guess.
 */
export function inferFitCategory(text: string): FitCategory | null {
  const t = (text || "").toLowerCase();
  if (/\b(dress|gown|frock)\b/.test(t)) return "dresses";
  if (/\bskirts?\b/.test(t)) return "skirts";
  if (/\b(trousers?|pants?|jeans|shorts?|joggers?|chinos?|leggings?|bottoms?)\b/.test(t)) return "trousers";
  if (/\b(shirts?|blouses?|button[\s-]?down|polo)\b/.test(t)) return "shirts_blouses";
  if (/\b(tops?|t[\s-]?shirts?|tees?|tanks?|crop\s?tops?|camis?|hoodies?|sweaters?|jumpers?|cardigans?|jackets?|blazers?|tunics?)\b/.test(t)) return "tops";
  return null;
}

/**
 * DRAFT style/silhouette options per category, pending tailor/seller review.
 * Style and construction change which fit points matter; category alone is not enough.
 * Sellers may leave this unspecified.
 */
export const FIT_STYLE_OPTIONS = {
  tops: [
    { id: "fitted", label: "Fitted" },
    { id: "regular", label: "Classic / regular" },
    { id: "boxy", label: "Boxy" },
    { id: "cropped", label: "Cropped" },
  ],
  shirts_blouses: [
    { id: "fitted", label: "Fitted" },
    { id: "regular", label: "Classic" },
    { id: "oversized", label: "Oversized / relaxed" },
  ],
  trousers: [
    { id: "straight", label: "Straight leg" },
    { id: "wide_leg", label: "Wide leg" },
    { id: "tapered", label: "Tapered" },
    { id: "skinny", label: "Skinny" },
  ],
  dresses: [
    { id: "bodycon", label: "Bodycon" },
    { id: "a_line", label: "A-line" },
    { id: "wrap", label: "Wrap" },
    { id: "loose", label: "Loose / shift" },
  ],
  skirts: [
    { id: "straight", label: "Straight" },
    { id: "pencil", label: "Pencil" },
    { id: "a_line", label: "A-line" },
    { id: "flared", label: "Flared" },
  ],
} as const satisfies Record<FitCategory, readonly { id: string; label: string }[]>;

export type FitStyle = (typeof FIT_STYLE_OPTIONS)[FitCategory][number]["id"];

export function isFitStyle(category: FitCategory, value: unknown): value is FitStyle {
  return typeof value === "string" && FIT_STYLE_OPTIONS[category].some((option) => option.id === value);
}

export interface Construction {
  /** Leave undefined when unknown: sleeve points then stay optional instead of required. */
  sleeves?: "none" | "short" | "long";
  hasCollar?: boolean;
  /** Optional style/silhouette from the category's draft list. Unknown or invalid values are ignored. */
  style?: FitStyle;
}

/** Reads construction from untrusted input. Values that do not belong to the category are dropped. */
export function parseConstruction(category: FitCategory, raw: unknown): Construction {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const out: Construction = {};
  if (source.sleeves === "none" || source.sleeves === "short" || source.sleeves === "long") out.sleeves = source.sleeves;
  if (typeof source.hasCollar === "boolean") out.hasCollar = source.hasCollar;
  if (isFitStyle(category, source.style)) out.style = source.style;
  return out;
}

interface Spec {
  body: { required: BodyPointId[]; optional: BodyPointId[]; sleeve: BodyPointId[]; longSleeve: BodyPointId[] };
  garment: { required: GarmentPointId[]; optional: GarmentPointId[]; sleeve: GarmentPointId[]; longSleeve: GarmentPointId[] };
}

const NONE = { sleeve: [], longSleeve: [] };

/**
 * DRAFT mapping taken from the project handover, pending review by a tailor or fashion designer.
 * sleeve: required when the garment has short or long sleeves; dropped when sleeveless.
 * longSleeve: required only for long sleeves (optional for short ones).
 */
export const CATEGORY_SPECS: Record<FitCategory, Spec> = {
  tops: {
    body: { required: ["bust", "shoulder_width"], optional: ["waist"], sleeve: ["upper_arm"], longSleeve: ["arm_length"] },
    garment: { required: ["bust", "shoulder_width"], optional: ["waist", "length"], sleeve: ["sleeve_width"], longSleeve: ["sleeve_length"] },
  },
  shirts_blouses: {
    body: { required: ["bust", "waist", "shoulder_width"], optional: [], sleeve: ["upper_arm"], longSleeve: ["arm_length"] },
    garment: { required: ["bust", "waist", "shoulder_width"], optional: ["length", "armhole"], sleeve: ["sleeve_width"], longSleeve: ["sleeve_length"] },
  },
  trousers: {
    body: { required: ["waist", "hip", "thigh", "inseam"], optional: [], ...NONE },
    garment: { required: ["waist", "hip", "thigh", "inseam"], optional: ["front_rise", "back_rise", "outseam", "leg_opening"], ...NONE },
  },
  dresses: {
    body: { required: ["bust", "waist", "hip", "shoulder_width"], optional: [], sleeve: ["upper_arm"], longSleeve: ["arm_length"] },
    garment: { required: ["bust", "waist", "hip", "shoulder_width", "length"], optional: ["armhole"], sleeve: ["sleeve_width"], longSleeve: ["sleeve_length"] },
  },
  skirts: {
    body: { required: ["waist", "hip"], optional: [], ...NONE },
    garment: { required: ["waist", "hip", "length"], optional: ["hem"], ...NONE },
  },
};

function resolve<P extends string>(
  part: { required: P[]; optional: P[]; sleeve: P[]; longSleeve: P[] },
  c: Construction,
): { required: P[]; optional: P[] } {
  const required = [...part.required];
  const optional = [...part.optional];
  if (c.sleeves === "short") { required.push(...part.sleeve); optional.push(...part.longSleeve); }
  else if (c.sleeves === "long") { required.push(...part.sleeve, ...part.longSleeve); }
  else if (c.sleeves === undefined) { optional.push(...part.sleeve, ...part.longSleeve); }
  // sleeves === "none": sleeve points are dropped entirely.
  return { required, optional };
}

export function bodyPointsFor(category: FitCategory, c: Construction = {}) {
  const r = resolve(CATEGORY_SPECS[category].body, c);
  if (c.hasCollar && category === "shirts_blouses") r.required.push("neck");
  else if (c.hasCollar === undefined && category === "shirts_blouses") r.optional.push("neck");
  return r;
}

export function garmentPointsFor(category: FitCategory, c: Construction = {}) {
  const r = resolve(CATEGORY_SPECS[category].garment, c);
  if (c.hasCollar && category === "shirts_blouses") r.required.push("collar");
  else if (c.hasCollar === undefined && category === "shirts_blouses") r.optional.push("collar");
  return r;
}

/** Body measurements still needed before this kind of garment can be assessed. Supports the progressive profile. */
export function missingBodyPoints(category: FitCategory, provided: Iterable<string>, c: Construction = {}): BodyPointId[] {
  const have = new Set(provided);
  return bodyPointsFor(category, c).required.filter((p) => !have.has(p));
}

/** Garment measurements a seller still needs to supply for this kind of garment. */
export function missingGarmentPoints(category: FitCategory, provided: Iterable<string>, c: Construction = {}): GarmentPointId[] {
  const have = new Set(provided);
  return garmentPointsFor(category, c).required.filter((p) => !have.has(p));
}
