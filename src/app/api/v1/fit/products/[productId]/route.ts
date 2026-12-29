import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import {
  FIT_CATEGORIES,
  MEASUREMENT_DEFINITIONS_VERSION,
  isFitPreference,
  missingGarmentPoints,
  normalizeGarmentSize,
  normalizeMaterial,
  parseConstruction,
  type FitCategory,
  type Unit,
} from "@/lib/fit/measurement";

export const runtime = "nodejs";

type Context = { params: Promise<{ productId: string }> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const isRecord = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);

async function ownedProduct(productId: string, supabase: any, userId: string) {
  if (!UUID.test(productId)) return { product: null, error: NextResponse.json({ error: "Product not found." }, { status: 404 }) };
  const { data: product, error } = await supabase.from("products").select("id,store_id,fit_category,fit_construction,fit_intended_fit,fit_material,fit_variant_measurements,fit_data_status").eq("id", productId).maybeSingle();
  if (error || !product) return { product: null, error: NextResponse.json({ error: "Product not found." }, { status: 404 }) };
  const { data: store } = await supabase.from("stores").select("id").eq("id", product.store_id).eq("owner_id", userId).maybeSingle();
  if (!store) return { product: null, error: NextResponse.json({ error: "You cannot edit fit data for this product." }, { status: 403 }) };
  return { product, error: null };
}

export async function GET(_req: Request, context: Context) {
  const { supabase, user, error } = await requireUser();
  if (error) return error;
  const { productId } = await context.params;
  const owned = await ownedProduct(productId, supabase, user.id);
  if (owned.error) return owned.error;

  const { data: variants, error: variantsError } = await supabase
    .from("product_variants").select("id,name,fit_measurements").eq("product_id", productId).order("sort_order");
  if (variantsError) return NextResponse.json({ error: "Could not load product fit measurements." }, { status: 500 });

  const stableByName = owned.product.fit_variant_measurements || {};
  return NextResponse.json({
    product: owned.product,
    variants: (variants || []).map((variant: any) => ({
      ...variant,
      fit_measurements: stableByName[variant.name] || variant.fit_measurements || {},
    })),
    definitionsVersion: MEASUREMENT_DEFINITIONS_VERSION,
  });
}

export async function PUT(req: Request, context: Context) {
  const { supabase, user, error } = await requireUser();
  if (error) return error;
  const { productId } = await context.params;
  const owned = await ownedProduct(productId, supabase, user.id);
  if (owned.error) return owned.error;

  const body = await req.json().catch(() => null);
  if (!isRecord(body)) return NextResponse.json({ error: "Send valid product fit data." }, { status: 400 });

  // Clearing the fit category removes the structured fit metadata but leaves the ordinary size guide untouched.
  if (body.fitCategory === null || body.fitCategory === "") {
    const { data: variantsToClear } = await supabase.from("product_variants").select("id").eq("product_id", productId);
    for (const variant of variantsToClear || []) {
      const { error: clearVariantError } = await supabase.from("product_variants")
        .update({ fit_measurements: {} }).eq("id", variant.id).eq("product_id", productId);
      if (clearVariantError) return NextResponse.json({ error: "Could not clear product fit measurements." }, { status: 500 });
    }
    const { error: clearProductError } = await supabase.from("products").update({
      fit_category: null, fit_construction: {}, fit_intended_fit: null,
      fit_material: {}, fit_variant_measurements: {}, fit_data_status: "unassessed",
    }).eq("id", productId);
    if (clearProductError) return NextResponse.json({ error: "Could not clear product fit details." }, { status: 500 });
    return NextResponse.json({ ok: true, status: "unassessed" });
  }

  if (!FIT_CATEGORIES.includes(body.fitCategory)) {
    return NextResponse.json({ error: "Choose a supported garment category." }, { status: 422 });
  }
  const category = body.fitCategory as FitCategory;
  // Drops construction/style/fabric values that do not belong to this category.
  const construction = parseConstruction(category, body.construction);
  const intendedFit = isFitPreference(body.intendedFit) ? body.intendedFit : "regular";
  const unit: Unit = body.unit === "in" ? "in" : "cm";
  const material = normalizeMaterial(body.material);

  const { data: variants, error: variantsError } = await supabase
    .from("product_variants").select("id,name").eq("product_id", productId);
  if (variantsError) return NextResponse.json({ error: "Could not validate product sizes." }, { status: 500 });
  const variantRows = (variants || []) as { id: string; name: string | null }[];
  const nameById = new Map(variantRows.map((v) => [v.id, v.name] as const));
  const validIds = new Set(nameById.keys());
  const supplied = Array.isArray(body.variants) ? body.variants : [];
  if (supplied.length > 100) return NextResponse.json({ error: "A product cannot submit more than 100 size options at once." }, { status: 422 });

  // Validate and normalize every row before writing anything, so an invalid later row cannot leave
  // earlier variants updated without the matching product-level fit data.
  const prepared: { variantId: string; name: string; payload: Record<string, unknown> }[] = [];
  const seenVariantIds = new Set<string>();
  const measuredAt = new Date().toISOString();
  for (const row of supplied) {
    if (!isRecord(row) || typeof row.variantId !== "string" || !validIds.has(row.variantId) || seenVariantIds.has(row.variantId)) {
      return NextResponse.json({ error: "A size option is missing, duplicated or does not belong to this product." }, { status: 422 });
    }
    seenVariantIds.add(row.variantId);
    const rawMeasurements = isRecord(row.measurements) ? row.measurements : {};
    const safeMeasurements: Record<string, any> = {};
    for (const [point, input] of Object.entries(rawMeasurements)) {
      if (!isRecord(input) || !("value" in input)) {
        return NextResponse.json({ error: `Enter a value for ${point} in this size option.` }, { status: 422 });
      }
      safeMeasurements[point] = {
        value: input.value,
        ...(input.unit !== undefined ? { unit: input.unit } : {}),
        ...(input.basis !== undefined ? { basis: input.basis } : {}),
      };
    }
    const normalized = normalizeGarmentSize(safeMeasurements, { defaultUnit: unit });
    if (normalized.issues.length) {
      return NextResponse.json({ error: `Check the garment measurements for ${row.name || "a size option"}.`, issues: normalized.issues }, { status: 422 });
    }
    const clean = normalized.measurements;
    const payload = Object.fromEntries(Object.entries(clean).map(([point, value]) => [point, {
      ...value,
      source: "seller_reported",
      measuredAt,
    }]));
    const canonicalVariantName = nameById.get(row.variantId);
    if (!canonicalVariantName) return NextResponse.json({ error: "A size option could not be found." }, { status: 422 });
    prepared.push({ variantId: row.variantId, name: String(canonicalVariantName), payload });
  }

  // Keep stored measurements for variants that were not part of this request, and drop names that no longer exist.
  const existingByName = isRecord(owned.product.fit_variant_measurements) ? owned.product.fit_variant_measurements : {};
  const currentNames = new Set(variantRows.map((v) => v.name).filter((name): name is string => typeof name === "string" && name.length > 0));
  const replacedNames = new Set(prepared.map((row) => row.name));
  const stableByName: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(existingByName)) {
    if (currentNames.has(name) && !replacedNames.has(name)) stableByName[name] = value;
  }
  for (const row of prepared) stableByName[row.name] = row.payload;

  const savedResults = prepared.map((row) => ({
    variantId: row.variantId,
    missing: missingGarmentPoints(category, Object.keys(row.payload), construction),
  }));
  for (const row of prepared) {
    const { error: updateError } = await supabase.from("product_variants")
      .update({ fit_measurements: row.payload }).eq("id", row.variantId).eq("product_id", productId);
    if (updateError) return NextResponse.json({ error: "Could not save one of the size measurements." }, { status: 500 });
  }

  const savedByVariant = variantRows.map((variant) => {
    const saved = typeof variant.name === "string" ? stableByName[variant.name] : undefined;
    return isRecord(saved) ? saved : {};
  });
  const anyMeasurements = savedByVariant.some((saved) => Object.keys(saved).length > 0);
  const allStructured = variantRows.length > 0 && savedByVariant.every((saved) => missingGarmentPoints(category, Object.keys(saved), construction).length === 0);
  const status = allStructured ? "structured" : anyMeasurements ? "basic" : "unassessed";
  const { error: productUpdateError } = await supabase.from("products").update({
    fit_category: category,
    fit_construction: construction,
    fit_intended_fit: intendedFit,
    fit_material: material,
    fit_variant_measurements: stableByName,
    fit_data_status: status,
  }).eq("id", productId);
  if (productUpdateError) return NextResponse.json({ error: "Could not save product fit details." }, { status: 500 });

  return NextResponse.json({
    ok: true,
    status,
    variants: savedResults,
    definitionsVersion: MEASUREMENT_DEFINITIONS_VERSION,
    note: "Seller-reported measurements are not independently verified. Material stretch is recorded but is not yet used to expand fit limits.",
  });
}
