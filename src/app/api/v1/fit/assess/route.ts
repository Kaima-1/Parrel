import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import {
  assessGarmentSizes,
  bodyPointsFor,
  garmentPointsFor,
  inferFitCategory,
  isFitCategory,
  type BodyPointId,
  type Construction,
  type FitPreference,
  type FitSizeInput,
  type GarmentPointId,
  type Unit,
} from "@/lib/fit/measurement";

export const runtime = "nodejs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isRecord = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);
const validCm = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

const PREFERENCE_MAP = { slim: "fitted", regular: "regular", relaxed: "relaxed" } as const;

function readConstruction(raw: unknown): Construction {
  const c = isRecord(raw) ? raw : {};
  const out: Construction = {};
  if (c.sleeves === "none" || c.sleeves === "short" || c.sleeves === "long") out.sleeves = c.sleeves;
  if (typeof c.hasCollar === "boolean") out.hasCollar = c.hasCollar;
  return out;
}

/**
 * Customer fit check for one product.
 * Uses the signed-in customer's private body measurements and the seller's structured garment measurements.
 * Deterministic: the same profile and garment data always give the same answer.
 */
export async function POST(req: Request) {
  const { supabase, user, error } = await requireUser();
  if (error) return error;

  const body = await req.json().catch(() => null);
  const productId = isRecord(body) ? body.productId : null;
  if (typeof productId !== "string" || !UUID_RE.test(productId)) {
    return NextResponse.json({ error: "Choose a valid product to check fit." }, { status: 400 });
  }

  const { data: product, error: productError } = await supabase
    .from("products")
    .select("id,title,category,published,size_guide,fit_category,fit_construction,product_variants(id,name,sort_order,fit_measurements)")
    .eq("id", productId)
    .maybeSingle();
  if (productError) {
    console.error("fit assess product read failed:", productError.message);
    return NextResponse.json({ error: "Could not load this product. Please try again." }, { status: 500 });
  }
  if (!product) return NextResponse.json({ error: "Product not found." }, { status: 404 });

  const category = isFitCategory(product.fit_category)
    ? product.fit_category
    : inferFitCategory(String(product.title || ""));
  if (!category) {
    return NextResponse.json({
      error: "Check fit works for tops, shirts, trousers, dresses and skirts. This item does not match one of those types yet.",
    }, { status: 422 });
  }
  const construction = readConstruction(product.fit_construction);
  const requiredBody = bodyPointsFor(category, construction);
  const requiredGarment = garmentPointsFor(category, construction);

  const { data: profile, error: profileError } = await supabase
    .from("fit_profiles")
    .select("measurement_data, fit_preference, consent_at, unit_preference")
    .eq("user_id", user.id)
    .maybeSingle();
  if (profileError) {
    console.error("fit assess profile read failed:", profileError.message);
    return NextResponse.json({ error: "Could not read your measurement profile. Please try again." }, { status: 500 });
  }

  const stored = isRecord(profile?.measurement_data) ? profile.measurement_data : {};
  const bodyMap: Partial<Record<BodyPointId, { cm: number; source: "self_reported" }>> = {};
  for (const [point, value] of Object.entries(stored)) {
    if (isRecord(value) && validCm(value.cm)) {
      bodyMap[point as BodyPointId] = { cm: value.cm, source: "self_reported" };
    }
  }
  const missingBody = requiredBody.required.filter((point) => !bodyMap[point]);

  const rawPreference = profile?.fit_preference;
  const fitPreference: "slim" | "regular" | "relaxed" =
    rawPreference === "slim" || rawPreference === "relaxed" ? rawPreference : "regular";
  const preference: FitPreference = PREFERENCE_MAP[fitPreference];
  const unitPreference: Unit = profile?.unit_preference === "in" ? "in" : "cm";

  const variants = (Array.isArray(product.product_variants) ? product.product_variants : [])
    .slice()
    .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const sizes: FitSizeInput[] = variants.map((variant: any) => {
    const measurements: FitSizeInput["measurements"] = {};
    const storedPoints = isRecord(variant.fit_measurements) ? variant.fit_measurements : {};
    for (const [point, value] of Object.entries(storedPoints)) {
      if (isRecord(value) && validCm(value.cm)) {
        measurements[point as GarmentPointId] = { cm: value.cm, source: "seller_reported" };
      }
    }
    return { id: String(variant.id), label: String(variant.name || "Size"), measurements };
  });
  const hasGarmentData = sizes.some((size) => Object.keys(size.measurements).length > 0);
  const missingGarmentAll = sizes.length
    ? [...new Set(sizes.flatMap((size) => requiredGarment.required.filter((point) => !validCm(size.measurements[point]?.cm))))]
    : [...requiredGarment.required];

  const base = {
    fitCategory: category,
    construction,
    fitPreference,
    preference,
    unitPreference,
    consentAt: profile?.consent_at || null,
    calibration: "draft" as const,
    body: {
      required: requiredBody.required,
      optional: requiredBody.optional,
      missing: missingBody,
    },
    garment: {
      required: requiredGarment.required,
      optional: requiredGarment.optional,
      missing: missingGarmentAll,
      hasData: hasGarmentData,
      sizeCount: sizes.length,
    },
  };

  if (missingBody.length) {
    return NextResponse.json({ ...base, status: "needs_measurements", assessment: null });
  }
  if (!hasGarmentData) {
    return NextResponse.json({ ...base, status: "no_garment_data", assessment: null });
  }

  const assessment = assessGarmentSizes({
    category,
    construction,
    preference,
    body: { measurements: bodyMap },
    sizes,
    rules: null,
  });

  return NextResponse.json({ ...base, status: assessment.status, assessment });
}
