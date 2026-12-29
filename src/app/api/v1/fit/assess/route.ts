import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import {
  assessGarmentSizes,
  bodyPointsFor,
  garmentPointsFor,
  inferFitCategory,
  isBodyMeasurementSource,
  isFitCategory,
  isFitEligibleShopCategory,
  isFitPreference,
  isGarmentMeasurementSource,
  isProductDataStatus,
  normalizeMaterial,
  parseConstruction,
  readStoredBodyInfo,
  findRuleSet,
  FIT_RULE_SETS,
  type BodyPointId,
  type BodyMeasurementSource,
  type FitPreference,
  type FitSizeInput,
  type GarmentMeasurementSource,
  type GarmentPointId,
  type Unit,
} from "@/lib/fit/measurement";

export const runtime = "nodejs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const validCm = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

type StoredFitPreference = "slim" | "regular" | "relaxed" | "oversized";

/** Maps the profile's stored preference onto the engine's fit-preference vocabulary without merging 'slim' into 'regular'. */
function readPreference(raw: unknown): { fitPreference: StoredFitPreference; preference: FitPreference } {
  if (raw === "slim" || raw === "fitted") return { fitPreference: "slim", preference: "fitted" };
  if (raw === "relaxed") return { fitPreference: "relaxed", preference: "relaxed" };
  if (raw === "oversized") return { fitPreference: "oversized", preference: "oversized" };
  return { fitPreference: "regular", preference: "regular" };
}

/**
 * Customer fit check for one product.
 * Uses the signed-in customer's private body measurements (only with consent) and the seller's
 * structured garment measurements, intended fit and material metadata.
 * Deterministic: the same profile, garment data and rule library always give the same answer.
 * When no calibrated rule set exists for the garment, no size is recommended.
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
    .select("id,title,category,published,size_guide,store_id,fit_category,fit_construction,fit_intended_fit,fit_material,fit_data_status,product_variants(id,name,sort_order,fit_measurements)")
    .eq("id", productId)
    .maybeSingle();
  if (productError) {
    console.error("fit assess product read failed:", productError.message);
    return NextResponse.json({ error: "Could not load this product. Please try again." }, { status: 500 });
  }
  if (!product) return NextResponse.json({ error: "Product not found." }, { status: 404 });

  // Unpublished products can only be checked by their owner previewing the listing.
  if (!product.published) {
    const { data: store } = await supabase
      .from("stores")
      .select("id")
      .eq("id", product.store_id)
      .eq("owner_id", user.id)
      .maybeSingle();
    if (!store) return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  // Fit check is limited to women's and men's clothing (same gate as the product page button and cart nudge).
  if (!isFitEligibleShopCategory(product.category)) {
    return NextResponse.json({ error: "Check fit is only available for women's and men's clothing." }, { status: 422 });
  }

  const category = isFitCategory(product.fit_category)
    ? product.fit_category
    : inferFitCategory(String(product.title || ""));
  if (!category) {
    return NextResponse.json({
      error: "Check fit works for tops, shirts, trousers, dresses and skirts. This item does not match one of those types yet.",
    }, { status: 422 });
  }
  const construction = parseConstruction(category, product.fit_construction);
  const requiredBody = bodyPointsFor(category, construction);
  const requiredGarment = garmentPointsFor(category, construction);

  const { data: profile, error: profileError } = await supabase
    .from("fit_profiles")
    .select("measurement_data, fit_preference, consent_at, unit_preference, details")
    .eq("user_id", user.id)
    .maybeSingle();
  if (profileError) {
    console.error("fit assess profile read failed:", profileError.message);
    return NextResponse.json({ error: "Could not read your measurement profile. Please try again." }, { status: 500 });
  }

  // Without recorded consent, stored body measurements are not used for an assessment.
  const hasConsent = !!profile?.consent_at;
  const stored: Record<string, unknown> = hasConsent && isRecord(profile?.measurement_data) ? profile.measurement_data : {};
  const bodyMap: Partial<Record<BodyPointId, { cm: number; source: BodyMeasurementSource }>> = {};
  for (const [point, value] of Object.entries(stored)) {
    if (isRecord(value) && validCm(value.cm)) {
      bodyMap[point as BodyPointId] = {
        cm: value.cm,
        source: isBodyMeasurementSource(value.source) ? value.source : "self_reported",
      };
    }
  }
  const missingBody = requiredBody.required.filter((point) => !bodyMap[point]);

  const { fitPreference, preference } = readPreference(profile?.fit_preference);
  const sex = readStoredBodyInfo(profile?.details).sex;
  const intendedFit = isFitPreference(product.fit_intended_fit) ? product.fit_intended_fit : "regular";
  const material = normalizeMaterial(product.fit_material);
  const productDataStatus = isProductDataStatus(product.fit_data_status) ? product.fit_data_status : "unassessed";
  const unitPreference: Unit = profile?.unit_preference === "in" ? "in" : "cm";

  type StoredVariant = { id: string; name: string | null; sort_order: number | null; fit_measurements: unknown };
  const variants = (Array.isArray(product.product_variants) ? product.product_variants : []) as StoredVariant[];
  variants.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const sizes: FitSizeInput[] = variants.map((variant) => {
    const measurements: FitSizeInput["measurements"] = {};
    const storedPoints = isRecord(variant.fit_measurements) ? variant.fit_measurements : {};
    for (const [point, value] of Object.entries(storedPoints)) {
      if (isRecord(value) && validCm(value.cm)) {
        const source: GarmentMeasurementSource = isGarmentMeasurementSource(value.source) ? value.source : "seller_reported";
        measurements[point as GarmentPointId] = { cm: value.cm, source };
      }
    }
    return { id: String(variant.id), label: String(variant.name || "Size"), measurements };
  });
  const hasGarmentData = sizes.some((size) => Object.keys(size.measurements).length > 0);
  const missingGarmentAll = sizes.length
    ? [...new Set(sizes.flatMap((size) => requiredGarment.required.filter((point) => !validCm(size.measurements[point]?.cm))))]
    : [...requiredGarment.required];

  const rules = findRuleSet(FIT_RULE_SETS, {
    category,
    intendedFit,
    preference,
    style: construction.style,
  });

  const base = {
    fitCategory: category,
    construction,
    intendedFit,
    fitPreference,
    preference,
    sex,
    unitPreference,
    consentAt: profile?.consent_at || null,
    calibration: rules && rules.validation !== "draft" ? rules.validation : "uncalibrated",
    rulesVersion: rules?.version ?? null,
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
    intendedFit,
    preference,
    material,
    productDataStatus,
    body: { measurements: bodyMap },
    sizes,
    rules,
  });

  return NextResponse.json({ ...base, status: assessment.status, assessment });
}
