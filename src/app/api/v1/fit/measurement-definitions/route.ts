import { NextResponse } from "next/server";
import { BODY_POINTS, GARMENT_POINTS, MEASUREMENT_DEFINITIONS_VERSION, FIT_CATEGORIES, bodyPointsFor, garmentPointsFor } from "@/lib/fit/measurement";

export const runtime = "nodejs";

/** Public, versioned contract for client apps and future partner integrations. */
export async function GET() {
  return NextResponse.json({
    version: MEASUREMENT_DEFINITIONS_VERSION,
    units: ["cm", "in"],
    internalUnit: "cm",
    categories: FIT_CATEGORIES.map((category) => ({
      id: category,
      body: bodyPointsFor(category),
      garment: garmentPointsFor(category),
    })),
    bodyPoints: BODY_POINTS,
    garmentPoints: GARMENT_POINTS,
    note: "Definitions and sanity ranges are drafts pending tailor/fashion-designer review. Sanity ranges are not fit thresholds.",
  });
}
