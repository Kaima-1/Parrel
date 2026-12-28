import { NextResponse } from "next/server";
import {
  BODY_POINTS,
  CATEGORY_FIT_POINTS,
  COMPARISON_MODES,
  FIT_CATEGORIES,
  FIT_ENGINE_VERSION,
  FIT_PREFERENCES,
  FIT_RULE_SETS,
  FIT_STYLE_OPTIONS,
  GARMENT_POINTS,
  MEASUREMENT_DEFINITIONS_VERSION,
  RULE_LIBRARY_VERSION,
  RULE_VALIDATION_LEVELS,
  bodyPointsFor,
  garmentPointsFor,
} from "@/lib/fit/measurement";

export const runtime = "nodejs";

/** Public, versioned contract for client apps and future partner integrations. */
export async function GET() {
  return NextResponse.json({
    version: MEASUREMENT_DEFINITIONS_VERSION,
    engineVersion: FIT_ENGINE_VERSION,
    ruleLibraryVersion: RULE_LIBRARY_VERSION,
    calibratedRuleSets: FIT_RULE_SETS.length,
    units: ["cm", "in"],
    internalUnit: "cm",
    comparisonModes: COMPARISON_MODES,
    fitPreferences: FIT_PREFERENCES,
    ruleValidationLevels: RULE_VALIDATION_LEVELS,
    categories: FIT_CATEGORIES.map((category) => ({
      id: category,
      body: bodyPointsFor(category),
      garment: garmentPointsFor(category),
      styles: FIT_STYLE_OPTIONS[category],
      fitPoints: CATEGORY_FIT_POINTS[category],
    })),
    bodyPoints: BODY_POINTS,
    garmentPoints: GARMENT_POINTS,
    note: "Definitions, protocols, styles, mapping and sanity ranges are drafts pending tailor/fashion-designer review. Sanity ranges are not fit thresholds. Fit rules ship uncalibrated until reviewed and physically validated.",
  });
}
