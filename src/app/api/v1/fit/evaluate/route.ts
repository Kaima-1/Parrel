import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import {
  assessGarmentSizes,
  findRuleSet,
  FIT_ENGINE_VERSION,
  FIT_RULE_SETS,
  MEASUREMENT_DEFINITIONS_VERSION,
  parseEvaluateRequest,
  RULE_LIBRARY_VERSION,
} from "@/lib/fit/measurement";

export const runtime = "nodejs";

/**
 * Stateless fit evaluation: the caller supplies body measurements and garment variants directly.
 * This is the partner-facing contract (API-first) so the same engine can later be sold as a B2B API
 * without exposing Parrel's database. For now it requires a signed-in Parrel session; partner API
 * keys, tenant isolation, rate limits and metering are a later integration layer.
 */
export async function POST(req: Request) {
  const { error } = await requireUser();
  if (error) return error;

  const raw = await req.json().catch(() => null);
  const parsed = parseEvaluateRequest(raw);
  if (!parsed.ok) {
    return NextResponse.json({ error: "Check the fit request.", issues: parsed.issues }, { status: 422 });
  }

  const request = parsed.value;
  const rules = findRuleSet(FIT_RULE_SETS, {
    category: request.category,
    intendedFit: request.intendedFit,
    preference: request.preference,
    style: request.construction.style,
  });
  const assessment = assessGarmentSizes({
    category: request.category,
    construction: request.construction,
    intendedFit: request.intendedFit,
    preference: request.preference,
    material: request.material,
    body: request.body,
    sizes: request.variants,
    rules,
  });

  return NextResponse.json(
    {
      engineVersion: FIT_ENGINE_VERSION,
      definitionsVersion: MEASUREMENT_DEFINITIONS_VERSION,
      ruleLibraryVersion: RULE_LIBRARY_VERSION,
      warnings: parsed.warnings,
      assessment,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
