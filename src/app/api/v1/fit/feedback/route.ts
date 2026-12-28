import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";

export const runtime = "nodejs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

const RESULTS = [
  "fits_well", "too_tight", "too_loose", "too_short", "too_long", "too_small", "too_large", "returned",
] as const;
type FeedbackResult = (typeof RESULTS)[number];

const optionalText = (value: unknown, max: number): string | null | undefined => {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) return undefined;
  return trimmed;
};

/**
 * Records how a specific size actually fit the signed-in customer.
 * This is unverified calibration evidence for future rule review, not a size recommendation input yet.
 */
export async function POST(req: Request) {
  const { supabase, user, error } = await requireUser();
  if (error) return error;

  const body = await req.json().catch(() => null);
  if (!isRecord(body)) return NextResponse.json({ error: "Send valid fit feedback." }, { status: 400 });

  const productId = typeof body.productId === "string" ? body.productId : "";
  if (!UUID_RE.test(productId)) {
    return NextResponse.json({ error: "Choose a valid product for this feedback." }, { status: 400 });
  }
  const sizeLabel = optionalText(body.sizeLabel, 40);
  if (!sizeLabel) return NextResponse.json({ error: "Choose the size you are reviewing." }, { status: 422 });
  if (typeof body.result !== "string" || !(RESULTS as readonly string[]).includes(body.result)) {
    return NextResponse.json({ error: "Choose how the size fit." }, { status: 422 });
  }
  const result = body.result as FeedbackResult;
  const recommendedSizeLabel = optionalText(body.recommendedSizeLabel, 40);
  if (recommendedSizeLabel === undefined) {
    return NextResponse.json({ error: "The recommended size label is too long." }, { status: 422 });
  }
  const notes = optionalText(body.notes, 1000);
  if (notes === undefined) {
    return NextResponse.json({ error: "Keep feedback notes under 1000 characters." }, { status: 422 });
  }
  const readVersion = (value: unknown): string | null | "invalid" => {
    const text = optionalText(value, 40);
    return text === undefined ? "invalid" : text;
  };
  const algorithmVersion = readVersion(body.algorithmVersion);
  const definitionsVersion = readVersion(body.definitionsVersion);
  const rulesVersion = readVersion(body.rulesVersion);
  if (algorithmVersion === "invalid" || definitionsVersion === "invalid" || rulesVersion === "invalid") {
    return NextResponse.json({ error: "Fit version details are too long." }, { status: 422 });
  }

  const { data: product, error: productError } = await supabase
    .from("products")
    .select("id,published")
    .eq("id", productId)
    .maybeSingle();
  if (productError) {
    console.error("fit feedback product read failed:", productError.message);
    return NextResponse.json({ error: "Could not save fit feedback. Please try again." }, { status: 500 });
  }
  if (!product || !product.published) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  const { data: inserted, error: insertError } = await supabase
    .from("fit_feedback")
    .insert({
      user_id: user.id,
      product_id: productId,
      size_label: sizeLabel,
      recommended_size_label: recommendedSizeLabel,
      result,
      notes,
      algorithm_version: algorithmVersion,
      definitions_version: definitionsVersion,
      rules_version: rulesVersion,
    })
    .select("id")
    .single();
  if (insertError) {
    if (/42P01|fit_feedback|schema cache/i.test(`${insertError.code || ""} ${insertError.message || ""}`)) {
      return NextResponse.json({ error: "Fit feedback is not available yet. Please try again later." }, { status: 503 });
    }
    console.error("fit feedback insert failed:", insertError.message);
    return NextResponse.json({ error: "Could not save fit feedback. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id: inserted.id }, { status: 201 });
}
