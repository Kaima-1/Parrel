import type { FitCategory, FitStyle } from "./categories";
import type { FitPointId, ComparisonMode } from "./mapping";

/**
 * Fit rule model. A rule set is the only place where acceptable ease/length thresholds live.
 * It is keyed by category AND intended fit AND shopper preference (and optionally style),
 * because the same measurement means different things on a fitted shirt and an oversized top.
 */

/** What the shopper prefers to feel. Separate from the seller's intended fit of a garment. */
export type FitPreference = "fitted" | "regular" | "relaxed" | "oversized";
/** How the garment is designed to fit. Always preserved next to the shopper's preference. */
export type IntendedFit = FitPreference;

export const FIT_PREFERENCES: readonly FitPreference[] = ["fitted", "regular", "relaxed", "oversized"];
export const isFitPreference = (value: unknown): value is FitPreference =>
  typeof value === "string" && (FIT_PREFERENCES as readonly string[]).includes(value);

/**
 * draft:           not usable for recommendations (unreviewed working numbers).
 * tailor_reviewed: thresholds reviewed by a tailor/fashion designer, not yet tried on people.
 * pilot_validated: tested against independent physical try-on results.
 */
export type RuleValidation = "draft" | "tailor_reviewed" | "pilot_validated";

export const RULE_VALIDATION_LEVELS: readonly RuleValidation[] = ["draft", "tailor_reviewed", "pilot_validated"];
export const isRuleValidation = (value: unknown): value is RuleValidation =>
  typeof value === "string" && (RULE_VALIDATION_LEVELS as readonly string[]).includes(value);

export interface FitPointRule {
  /** Must match the fit point's comparison mode; omitted means the binding's own mode. */
  mode?: ComparisonMode;
  /**
   * For ease/length: the acceptable garment-minus-body difference interval, in cm.
   * For absolute: the acceptable garment measurement interval itself, in cm.
   */
  minCm: number;
  maxCm: number;
  /** Preferred difference (or garment value for absolute) inside the interval. */
  targetCm: number;
  /** Relative importance in the weighted score. Must be > 0. Defaults to 1. */
  weight?: number;
  /** A violation here rejects the size regardless of how well other areas score. Defaults to false. */
  critical?: boolean;
  /** Penalty slope for being below minCm (cm below the interval per cm). Defaults to 1. */
  tightPenaltyPerCm?: number;
  /** Penalty slope for being above maxCm (cm above the interval per cm). Defaults to 1. */
  loosePenaltyPerCm?: number;
}

export interface FitRuleSet {
  version: string;
  category: FitCategory;
  intendedFit: IntendedFit;
  preference: FitPreference;
  /** Optional style/silhouette this set is specific to. Omit for a category-wide set. */
  style?: FitStyle;
  validation: RuleValidation;
  points: Partial<Record<FitPointId, FitPointRule>>;
}

export interface RuleSetQuery {
  category: FitCategory;
  intendedFit: IntendedFit;
  preference: FitPreference;
  style?: FitStyle;
}

/**
 * Version of the bundled rule library. Bump it whenever a rule set is added or changed so stored
 * assessments can be traced back to the rules that were in force.
 */
export const RULE_LIBRARY_VERSION = "0-uncalibrated";

/**
 * Bundled calibration rules.
 *
 * INTENTIONALLY EMPTY. We do not have tailor-reviewed, physically validated ease thresholds yet.
 * Adding numbers here before the pilot would fabricate precision the evidence does not support.
 * Reviewed rule sets go in this list with a new version, and the engine only lets non-draft sets
 * produce a recommendation. Assessment output exposes the rule version used for every result.
 */
export const FIT_RULE_SETS: readonly FitRuleSet[] = [];

const validationRank = (validation: RuleValidation): number =>
  validation === "pilot_validated" ? 3 : validation === "tailor_reviewed" ? 2 : 1;

/**
 * Picks the most trustworthy rule set for a request.
 * Order: validated level first (pilot_validated > tailor_reviewed > draft), then style-specific
 * before category-wide, then the order rule sets were registered. Deterministic.
 */
export function findRuleSet(ruleSets: readonly FitRuleSet[], query: RuleSetQuery): FitRuleSet | null {
  const matches = ruleSets.filter((set) =>
    set.category === query.category &&
    set.intendedFit === query.intendedFit &&
    set.preference === query.preference &&
    (set.style === undefined || set.style === query.style),
  );
  if (!matches.length) return null;
  return matches
    .map((set, index) => ({ set, index }))
    .sort((a, b) =>
      validationRank(b.set.validation) - validationRank(a.set.validation) ||
      Number(b.set.style !== undefined) - Number(a.set.style !== undefined) ||
      a.index - b.index,
    )[0].set;
}

/** True when the rule set can actually be used for a recommendation. */
export const isUsableRuleSet = (set: FitRuleSet | null | undefined, query: RuleSetQuery): set is FitRuleSet =>
  !!set &&
  set.validation !== "draft" &&
  set.category === query.category &&
  set.intendedFit === query.intendedFit &&
  set.preference === query.preference &&
  (set.style === undefined || set.style === query.style);
