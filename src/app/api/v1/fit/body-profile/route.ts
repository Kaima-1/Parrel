import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import {
  MEASUREMENT_DEFINITIONS_VERSION,
  BODY_POINTS,
  normalizeBodyProfile,
  type Unit,
} from "@/lib/fit/measurement";

export const runtime = "nodejs";

const validPreference = (v: unknown): v is "slim" | "regular" | "relaxed" =>
  v === "slim" || v === "regular" || v === "relaxed";
const validUnit = (v: unknown): v is Unit => v === "cm" || v === "in";
const isRecord = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);

export async function GET() {
  const { supabase, user, error } = await requireUser();
  if (error) return error;

  const { data, error: readError } = await supabase
    .from("fit_profiles")
    .select("measurement_data, fit_preference, consent_at, profile_version, measurement_definitions_version, unit_preference, updated_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (readError) return NextResponse.json({ error: "Could not load your measurement profile." }, { status: 500 });

  return NextResponse.json({
    profile: data ? {
      measurements: data.measurement_data || {},
      fitPreference: data.fit_preference || "regular",
      consentAt: data.consent_at,
      version: data.profile_version || 1,
      definitionsVersion: data.measurement_definitions_version || MEASUREMENT_DEFINITIONS_VERSION,
      unitPreference: data.unit_preference || "cm",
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
  if (!validPreference(body.fitPreference)) {
    return NextResponse.json({ error: "Choose a valid fit preference." }, { status: 400 });
  }
  const unit: Unit = validUnit(body.unitPreference) ? body.unitPreference : "cm";
  if (body.consent !== true) {
    return NextResponse.json({ error: "Consent is required before saving body measurements." }, { status: 400 });
  }
  if (!body.measurements || typeof body.measurements !== "object" || Array.isArray(body.measurements)) {
    return NextResponse.json({ error: "Add at least one body measurement." }, { status: 400 });
  }

  const rawMeasurements: Record<string, any> = {};
  for (const [point, input] of Object.entries(body.measurements)) {
    if (!isRecord(input) || !("value" in input)) {
      return NextResponse.json({ error: `Enter a value for ${point}.` }, { status: 422 });
    }
    rawMeasurements[point] = { value: input.value, ...(input.unit !== undefined ? { unit: input.unit } : {}) };
  }
  const normalized = normalizeBodyProfile(rawMeasurements, { defaultUnit: unit });
  const issues = normalized.issues;
  if (issues.length) return NextResponse.json({ error: "Check the highlighted measurements.", issues }, { status: 422 });
  if (!Object.keys(normalized.measurements).length) {
    return NextResponse.json({ error: "Add at least one valid body measurement." }, { status: 400 });
  }

  const { data: existing, error: readError } = await supabase
    .from("fit_profiles")
    .select("measurement_data, profile_version, consent_at")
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

  const { error: saveError } = await supabase.from("fit_profiles").upsert({
    user_id: user.id,
    measurement_data: measurements,
    fit_preference: body.fitPreference,
    unit_preference: unit,
    profile_version: nextVersion,
    measurement_definitions_version: MEASUREMENT_DEFINITIONS_VERSION,
    consent_at: consentAt,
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
      fitPreference: body.fitPreference,
      unitPreference: unit,
      consentAt,
      version: nextVersion,
      definitionsVersion: MEASUREMENT_DEFINITIONS_VERSION,
      updatedAt: now,
    },
  });
}
