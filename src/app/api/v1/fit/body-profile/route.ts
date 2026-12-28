import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import {
  MEASUREMENT_DEFINITIONS_VERSION,
  BODY_POINTS,
  normalizeBodyInfo,
  normalizeBodyProfile,
  readStoredBodyInfo,
  type BodyInfoIssue,
  type Unit,
} from "@/lib/fit/measurement";

export const runtime = "nodejs";

type StoredFitPreference = "slim" | "regular" | "relaxed" | "oversized";
/** Accepts "fitted" as an alias for the legacy stored value "slim". */
function readPreference(v: unknown): StoredFitPreference | null {
  if (v === "slim" || v === "fitted") return "slim";
  if (v === "regular" || v === "relaxed" || v === "oversized") return v;
  return null;
}
const validUnit = (v: unknown): v is Unit => v === "cm" || v === "in";
const isRecord = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);

export async function GET() {
  const { supabase, user, error } = await requireUser();
  if (error) return error;

  const { data, error: readError } = await supabase
    .from("fit_profiles")
    .select("measurement_data, fit_preference, consent_at, profile_version, measurement_definitions_version, unit_preference, details, updated_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (readError) return NextResponse.json({ error: "Could not load your measurement profile." }, { status: 500 });

  return NextResponse.json({
    profile: data ? {
      measurements: data.measurement_data || {},
      fitPreference: readPreference(data.fit_preference) || "regular",
      consentAt: data.consent_at,
      version: data.profile_version || 1,
      definitionsVersion: data.measurement_definitions_version || MEASUREMENT_DEFINITIONS_VERSION,
      unitPreference: data.unit_preference || "cm",
      bodyInfo: readStoredBodyInfo(data.details),
      updatedAt: data.updated_at,
    } : null,
    definitionsVersion: MEASUREMENT_DEFINITIONS_VERSION,
  });
}

export async function PUT(req: Request) {
  const { supabase, user, error } = await requireUser();
  if (error) return error;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Send a valid measurement profile." }, { status: 400 });
  }
  const fitPreference = readPreference(body.fitPreference);
  if (!fitPreference) {
    return NextResponse.json({ error: "Choose a valid fit preference." }, { status: 400 });
  }
  const unit: Unit = validUnit(body.unitPreference) ? body.unitPreference : "cm";
  if (body.consent !== true) {
    return NextResponse.json({ error: "Consent is required before saving body measurements." }, { status: 400 });
  }
  // Body details are optional: onboarding/fit check may save sex or preference before any measurement exists.
  const rawBody = body.measurements === undefined ? {} : body.measurements;
  if (!isRecord(rawBody)) {
    return NextResponse.json({ error: "Add at least one body measurement." }, { status: 400 });
  }

  const rawMeasurements: Record<string, any> = {};
  for (const [point, input] of Object.entries(rawBody)) {
    if (!isRecord(input) || !("value" in input)) {
      return NextResponse.json({ error: `Enter a value for ${point}.` }, { status: 422 });
    }
    rawMeasurements[point] = { value: input.value, ...(input.unit !== undefined ? { unit: input.unit } : {}) };
  }
  const normalized = normalizeBodyProfile(rawMeasurements, { defaultUnit: unit });
  const issues = normalized.issues;
  if (issues.length) return NextResponse.json({ error: "Check the highlighted measurements.", issues }, { status: 422 });
  // Measurements are optional on this endpoint: a customer may save only height/weight/body type from the fit check.
  if (Object.keys(rawBody).length && !Object.keys(normalized.measurements).length) {
    return NextResponse.json({ error: "Add at least one valid body measurement." }, { status: 400 });
  }

  const isBlankField = (v: unknown) => v === undefined || v === null || (typeof v === "string" && v.trim() === "");
  let nextBodyInfo: Record<string, unknown> | undefined;
  let clearedInfo: { heightCm: boolean; weightKg: boolean; sex: boolean; bodyType: boolean } | null = null;
  if (body.bodyInfo !== undefined) {
    if (!isRecord(body.bodyInfo)) {
      return NextResponse.json({ error: "Send valid body details." }, { status: 400 });
    }
    const hasKey = (key: string) => Object.prototype.hasOwnProperty.call(body.bodyInfo, key);
    const checked = normalizeBodyInfo(
      {
        height: body.bodyInfo.height,
        heightUnit: body.bodyInfo.heightUnit,
        weightKg: body.bodyInfo.weightKg,
        sex: body.bodyInfo.sex,
        bodyType: body.bodyInfo.bodyType,
      },
      { defaultHeightUnit: unit },
    );
    if (checked.issues.length) {
      const mapped: BodyInfoIssue[] = checked.issues;
      return NextResponse.json({
        error: "Check the highlighted body details.",
        issues: mapped.map((item) => ({ code: "out_of_range", message: item.message, point: item.point })),
      }, { status: 422 });
    }
    nextBodyInfo = checked.info as Record<string, unknown>;
    // Only keys that were actually sent as blank are cleared, so a partial update (for example sex only) keeps height and weight.
    clearedInfo = {
      heightCm: hasKey("height") && isBlankField(body.bodyInfo.height),
      weightKg: hasKey("weightKg") && isBlankField(body.bodyInfo.weightKg),
      sex: hasKey("sex") && isBlankField(body.bodyInfo.sex),
      bodyType: hasKey("bodyType") && isBlankField(body.bodyInfo.bodyType),
    };
  }

  const { data: existing, error: readError } = await supabase
    .from("fit_profiles")
    .select("measurement_data, profile_version, consent_at, details")
    .eq("user_id", user.id)
    .maybeSingle();
  if (readError) return NextResponse.json({ error: "Could not update your measurement profile." }, { status: 500 });

  const now = new Date().toISOString();
  const measurements = { ...(existing?.measurement_data || {}) } as Record<string, unknown>;
  for (const [point, value] of Object.entries(normalized.measurements)) {
    measurements[point] = {
      ...value,
      source: "self_reported",
      measuredAt: now,
    };
  }

  const nextVersion = Math.max(1, Number(existing?.profile_version || 0) + 1);
  const consentAt = existing?.consent_at || now;
  const removals = Array.isArray(body.removeMeasurements) ? body.removeMeasurements.filter((point: unknown) => typeof point === "string" && Object.prototype.hasOwnProperty.call(BODY_POINTS, point)) : [];
  for (const point of removals) delete measurements[point];

  const existingDetails = isRecord(existing?.details) ? existing.details : {};
  const previousInfo = isRecord(existingDetails.body_info) ? existingDetails.body_info : {};
  let details = existingDetails;
  if (nextBodyInfo !== undefined) {
    const mergedInfo: Record<string, unknown> = { ...previousInfo, ...nextBodyInfo };
    if (clearedInfo?.heightCm) delete mergedInfo.heightCm;
    if (clearedInfo?.weightKg) delete mergedInfo.weightKg;
    if (clearedInfo?.bodyType) delete mergedInfo.bodyType;
    if (clearedInfo?.sex) {
      delete mergedInfo.sex;
      delete mergedInfo.bodyType;
    } else if (nextBodyInfo.sex && nextBodyInfo.sex !== previousInfo.sex && !nextBodyInfo.bodyType) {
      // Changing sex invalidates a previously stored body type (or legacy value) unless a new valid one is sent.
      delete mergedInfo.bodyType;
    }
    details = { ...existingDetails, body_info: mergedInfo };
  }

  const { error: saveError } = await supabase.from("fit_profiles").upsert({
    user_id: user.id,
    measurement_data: measurements,
    fit_preference: fitPreference,
    unit_preference: unit,
    profile_version: nextVersion,
    measurement_definitions_version: MEASUREMENT_DEFINITIONS_VERSION,
    consent_at: consentAt,
    details,
    updated_at: now,
  }, { onConflict: "user_id" });

  if (saveError) {
    console.error("body measurement profile save failed:", saveError.message);
    return NextResponse.json({ error: "Could not save your measurements. Please try again." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    profile: {
      measurements,
      fitPreference,
      unitPreference: unit,
      consentAt,
      version: nextVersion,
      definitionsVersion: MEASUREMENT_DEFINITIONS_VERSION,
      bodyInfo: readStoredBodyInfo(details),
      updatedAt: now,
    },
  });
}
