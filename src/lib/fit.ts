import { addToLocalCart, readCart, writeCart, type CartLine } from "./cart";
import { readJson, writeJson } from "./storage";

export type FitPreference = "slim" | "regular" | "relaxed";
export type MeasurementKey = "height" | "weight" | "bust" | "waist" | "hips" | "underbust" | "neck" | "shoulder" | "sleeve" | "inseam" | "thigh" | "calf" | "foot";
export type MeasurementValues = Partial<Record<MeasurementKey, number>>;
export type UnitSystem = "metric" | "imperial";
export type MeasurementGroup = "core" | "tailoring";

export interface MeasurementField {
  key: MeasurementKey;
  label: string;
  group: MeasurementGroup;
  hint: string;
  unit: "cm" | "kg";
  min: number;
  max: number;
  step: number;
  marks: number[];
}

export const MEASUREMENT_FIELDS: MeasurementField[] = [
  { key: "height", label: "Height", group: "core", hint: "Stand straight without shoes.", unit: "cm", min: 120, max: 220, step: 1, marks: [150, 160, 170, 180, 190, 200] },
  { key: "weight", label: "Weight", group: "core", hint: "Morning weight in light clothing.", unit: "kg", min: 30, max: 200, step: 1, marks: [40, 60, 80, 100, 120, 140] },
  { key: "bust", label: "Bust / chest", group: "core", hint: "Around the fullest part of your chest.", unit: "cm", min: 60, max: 170, step: 1, marks: [76, 86, 96, 106, 116, 126] },
  { key: "waist", label: "Waist", group: "core", hint: "Natural waist, usually near the navel.", unit: "cm", min: 45, max: 170, step: 1, marks: [56, 66, 76, 86, 96, 106] },
  { key: "hips", label: "Hips", group: "core", hint: "Around the fullest part of your hips.", unit: "cm", min: 60, max: 180, step: 1, marks: [80, 90, 100, 110, 120, 130] },
  { key: "underbust", label: "Underbust", group: "core", hint: "Snug measurement under the bust.", unit: "cm", min: 55, max: 160, step: 1, marks: [60, 70, 80, 90, 100, 110] },
  { key: "neck", label: "Neck", group: "tailoring", hint: "Around the base of your neck.", unit: "cm", min: 25, max: 60, step: 0.5, marks: [30, 35, 40, 45, 50, 55] },
  { key: "shoulder", label: "Shoulder width", group: "tailoring", hint: "Across the back, shoulder point to shoulder point.", unit: "cm", min: 30, max: 70, step: 0.5, marks: [34, 38, 42, 46, 50, 54] },
  { key: "sleeve", label: "Sleeve length", group: "tailoring", hint: "Shoulder point to wrist.", unit: "cm", min: 40, max: 90, step: 0.5, marks: [50, 55, 60, 65, 70, 75] },
  { key: "inseam", label: "Inseam", group: "tailoring", hint: "Crotch to ankle bone.", unit: "cm", min: 55, max: 110, step: 0.5, marks: [65, 70, 75, 80, 85, 90] },
  { key: "thigh", label: "Thigh", group: "tailoring", hint: "Around the fullest part of your thigh.", unit: "cm", min: 35, max: 100, step: 0.5, marks: [45, 52, 59, 66, 73, 80] },
  { key: "calf", label: "Calf", group: "tailoring", hint: "Around the widest part of your calf.", unit: "cm", min: 22, max: 65, step: 0.5, marks: [28, 33, 38, 43, 48, 53] },
  { key: "foot", label: "Foot length", group: "tailoring", hint: "Heel to the tip of your longest toe.", unit: "cm", min: 18, max: 35, step: 0.1, marks: [22, 23, 24, 25, 26, 27] },
];

const FIELD_BY_KEY = new Map(MEASUREMENT_FIELDS.map((f) => [f.key, f]));

export const MEASUREMENT_KEYS = MEASUREMENT_FIELDS.map((f) => f.key);
export const DEFAULT_MANNEQUIN_TONE = "#c68b66";
export const MANNEQUIN_TONES = ["#f1c27d", "#c68b66", "#8d5524", "#5c3a21", "#f5d6c6"];

export function unitLabel(key: MeasurementKey, units: UnitSystem) {
  const unit = FIELD_BY_KEY.get(key)?.unit ?? "cm";
  if (units === "metric") return unit;
  return unit === "kg" ? "lb" : "in";
}

export function canonicalToDisplay(key: MeasurementKey, value: number, units: UnitSystem) {
  if (units === "metric") return Math.round(value * 10) / 10;
  const converted = key === "weight" ? value * 2.2046226218 : value / 2.54;
  return Math.round(converted * 10) / 10;
}

export function displayToCanonical(key: MeasurementKey, value: number, units: UnitSystem) {
  if (units === "metric") return Math.round(value * 100) / 100;
  const converted = key === "weight" ? value / 2.2046226218 : value * 2.54;
  return Math.round(converted * 100) / 100;
}

export function displayRange(key: MeasurementKey, units: UnitSystem) {
  const field = FIELD_BY_KEY.get(key)!;
  const min = canonicalToDisplay(key, field.min, units);
  const max = canonicalToDisplay(key, field.max, units);
  const step = units === "metric" ? field.step : key === "weight" ? 0.5 : 0.1;
  return { min, max, step, marks: field.marks.map((m) => canonicalToDisplay(key, m, units)) };
}

export function parseMeasurements(raw: unknown): MeasurementValues {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const out: MeasurementValues = {};
  for (const field of MEASUREMENT_FIELDS) {
    const value = Number(source[field.key]);
    if (!Number.isFinite(value)) continue;
    const rounded = Math.round(value * 100) / 100;
    if (rounded >= field.min && rounded <= field.max) out[field.key] = rounded;
  }
  return out;
}

export const FIT_PREFERENCES: { value: FitPreference; label: string }[] = [
  { value: "slim", label: "Slim Fit" },
  { value: "regular", label: "Normal Fit" },
  { value: "relaxed", label: "Relaxed Fit" },
];

export const GENDER_OPTIONS = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "none", label: "None Above" },
];
export const AGE_OPTIONS = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"].map((value) => ({ value, label: value }));
export const BODY_SHAPES = [
  { value: "hourglass", label: "Hourglass" },
  { value: "triangle", label: "Triangle" },
  { value: "rounded", label: "Rounded" },
  { value: "straight", label: "Straight" },
  { value: "inverted_triangle", label: "Inverted Triangle" },
];
export const MOTHERHOOD_OPTIONS = [
  { value: "week_0_12", label: "Week 0-12" },
  { value: "week_13_28", label: "Week 13-28" },
  { value: "week_29_delivery", label: "Week 29 until delivery" },
  { value: "new_mother", label: "New Mother Phase" },
  { value: "none", label: "None" },
];

export const PREFERENCE_CATEGORIES = [
  { value: "women", label: "Women" },
  { value: "men", label: "Men" },
  { value: "plus_size", label: "Plus Size" },
  { value: "kids", label: "Kids" },
  { value: "home", label: "Home" },
  { value: "pet_supplies", label: "Pets Supplies" },
];
export const PREFERENCE_BUY_FOR = [
  { value: "myself", label: "Myself" },
  { value: "partner", label: "Partner" },
  { value: "parents", label: "Parents" },
  { value: "toddler_girls", label: "Toddler Girls 1-6 Yrs" },
  { value: "girls", label: "Girls 7-14 Yrs" },
  { value: "toddler_boys", label: "Toddler Boys 1-6 Yrs" },
  { value: "boys", label: "Boys 7-14 Yrs" },
  { value: "baby", label: "Baby 0-24 Months" },
  { value: "dogs", label: "Dogs" },
  { value: "cats", label: "Cats" },
];
export const PREFERENCE_STYLES = [
  { value: "basics", label: "Basics" },
  { value: "casual", label: "Casual" },
  { value: "elegant", label: "Elegant" },
  { value: "sexy", label: "Sexy" },
  { value: "sporty", label: "Sporty" },
  { value: "vintage", label: "Vintage" },
  { value: "vacation", label: "Vacation" },
  { value: "party", label: "Party" },
  { value: "workwear", label: "Workwear" },
  { value: "wedding_guest", label: "Wedding guest" },
];

export interface FitDetails {
  gender?: string;
  ageRange?: string;
  bodyShape?: string;
  motherhood?: string;
}
export interface SavedPreferences {
  categories: string[];
  buyFor: string[];
  styles: string[];
}
export interface FitProfile {
  measurements: MeasurementValues;
  fitPreference: FitPreference;
  details: FitDetails;
  preferences: SavedPreferences;
  consentAt: string | null;
  updatedAt?: string;
}

const pickOne = (raw: unknown, options: { value: string }[]) => {
  const value = typeof raw === "string" ? raw : "";
  return options.some((o) => o.value === value) ? value : undefined;
};
const pickMany = (raw: unknown, options: { value: string }[]) => {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set(options.map((o) => o.value));
  return Array.from(new Set(raw.filter((v): v is string => typeof v === "string" && allowed.has(v)))).slice(0, 20);
};

export function cleanDetails(raw: unknown): FitDetails {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const details: FitDetails = {};
  const gender = pickOne(source.gender, GENDER_OPTIONS);
  const ageRange = pickOne(source.ageRange, AGE_OPTIONS);
  const bodyShape = pickOne(source.bodyShape, BODY_SHAPES);
  const motherhood = pickOne(source.motherhood, MOTHERHOOD_OPTIONS);
  if (gender) details.gender = gender;
  if (ageRange) details.ageRange = ageRange;
  if (bodyShape) details.bodyShape = bodyShape;
  if (motherhood) details.motherhood = motherhood;
  return details;
}

export function cleanPreferences(raw: unknown): SavedPreferences {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    categories: pickMany(source.categories, PREFERENCE_CATEGORIES),
    buyFor: pickMany(source.buyFor, PREFERENCE_BUY_FOR),
    styles: pickMany(source.styles, PREFERENCE_STYLES),
  };
}

export function cleanFitPreference(raw: unknown): FitPreference {
  return raw === "slim" || raw === "relaxed" || raw === "regular" ? raw : "regular";
}

export async function loadFitProfile(supabase: any, userId: string): Promise<FitProfile | null> {
  const { data, error } = await supabase
    .from("fit_profiles")
    .select("measurements, fit_preference, details, preferences, consent_at, updated_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    measurements: parseMeasurements(data.measurements),
    fitPreference: cleanFitPreference(data.fit_preference),
    details: cleanDetails(data.details),
    preferences: cleanPreferences(data.preferences),
    consentAt: typeof data.consent_at === "string" ? data.consent_at : null,
    updatedAt: typeof data.updated_at === "string" ? data.updated_at : undefined,
  };
}

export async function saveFitProfile(
  supabase: any,
  userId: string,
  input: { measurements: MeasurementValues; fitPreference: FitPreference; details?: FitDetails; preferences?: SavedPreferences; consentAt: string },
) {
  const measurements = parseMeasurements(input.measurements);
  if (!Object.keys(measurements).length) throw new Error("Add at least one measurement before saving.");
  if (!input.consentAt) throw new Error("Please agree to store your measurement profile.");
  const row = {
    user_id: userId,
    measurements,
    fit_preference: cleanFitPreference(input.fitPreference),
    details: cleanDetails(input.details),
    preferences: cleanPreferences(input.preferences),
    consent_at: input.consentAt,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase.from("fit_profiles").upsert(row, { onConflict: "user_id" }).select("user_id").maybeSingle();
  if (error) {
    console.error("saveFitProfile failed:", error.message);
    throw new Error("Could not save your measurement profile. Please try again.");
  }
  return data;
}

export async function deleteFitProfile(supabase: any, userId: string) {
  const { error } = await supabase.from("fit_profiles").delete().eq("user_id", userId);
  if (error) throw new Error("Could not delete your measurement profile. Please try again.");
}

export function bodySummary(profile: FitProfile | null) {
  if (!profile) return "";
  const shape = BODY_SHAPES.find((s) => s.value === profile.details.bodyShape)?.label;
  const height = profile.measurements.height ? `${Math.round(profile.measurements.height)} cm` : "";
  const weight = profile.measurements.weight ? `${Math.round(profile.measurements.weight)} kg` : "";
  return [shape, height, weight].filter(Boolean).join(" | ");
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID_RE.test(value);

export interface FitRef {
  productId: string;
  variantId: string | null;
}
export interface Outfit {
  id: string;
  name: string;
  items: FitRef[];
  createdAt?: string;
  updatedAt?: string;
}

export const refKey = (productId: string, variantId: string | null = null) => `${productId}:${variantId ?? "base"}`;

export function validRef(raw: unknown): FitRef | null {
  if (!raw || typeof raw !== "object") return null;
  const ref = raw as Record<string, unknown>;
  if (!isUuid(ref.productId)) return null;
  if (ref.variantId !== null && ref.variantId !== undefined && !isUuid(ref.variantId)) return null;
  return { productId: ref.productId, variantId: typeof ref.variantId === "string" ? ref.variantId : null };
}

export function cleanRefs(raw: unknown, max = 30): FitRef[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: FitRef[] = [];
  for (const entry of raw) {
    const ref = validRef(entry);
    if (!ref) continue;
    const key = refKey(ref.productId, ref.variantId);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(ref);
    if (out.length >= max) break;
  }
  return out;
}

export function cleanOutfitName(raw: unknown) {
  return typeof raw === "string" ? raw.trim().slice(0, 80) : "";
}

export async function loadOutfits(supabase: any, userId: string): Promise<Outfit[]> {
  const { data, error } = await supabase
    .from("saved_outfits")
    .select("id, name, items, created_at, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(50);
  if (error || !Array.isArray(data)) return [];
  return data.map((row: any) => ({
    id: row.id,
    name: cleanOutfitName(row.name) || "My outfit",
    items: cleanRefs(row.items),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function loadProfileOutfits(supabase: any, profileId: string): Promise<Outfit[]> {
  if (!isUuid(profileId)) return [];
  const { data, error } = await supabase
    .from("saved_outfits")
    .select("id, name, items, created_at, updated_at")
    .eq("user_id", profileId)
    .order("updated_at", { ascending: false })
    .limit(50);
  if (error) throw new Error("Could not load saved outfits.");
  if (!Array.isArray(data)) return [];
  return data.map((row: any) => ({
    id: row.id,
    name: cleanOutfitName(row.name) || "My outfit",
    items: cleanRefs(row.items),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function saveOutfit(
  supabase: any,
  userId: string,
  input: { id?: string | null; name: string; items: FitRef[] },
): Promise<Outfit> {
  const name = cleanOutfitName(input.name);
  const items = cleanRefs(input.items);
  if (name.length < 1) throw new Error("Give this outfit a name.");
  if (!items.length) throw new Error("Add at least one item to the outfit.");
  const payload = { user_id: userId, name, items, updated_at: new Date().toISOString() };
  if (input.id) {
    const { data, error } = await supabase.from("saved_outfits").update(payload).eq("id", input.id).eq("user_id", userId).select("id, name, items, created_at, updated_at").maybeSingle();
    if (error || !data) throw new Error("Could not update this outfit. Please try again.");
    return { id: data.id, name: data.name, items: cleanRefs(data.items), createdAt: data.created_at, updatedAt: data.updated_at };
  }
  const { data, error } = await supabase.from("saved_outfits").insert(payload).select("id, name, items, created_at, updated_at").single();
  if (error || !data) throw new Error("Could not save this outfit. Please try again.");
  return { id: data.id, name: data.name, items: cleanRefs(data.items), createdAt: data.created_at, updatedAt: data.updated_at };
}

export async function deleteOutfit(supabase: any, userId: string, id: string) {
  if (!isUuid(id)) throw new Error("Outfit not found.");
  const { error } = await supabase.from("saved_outfits").delete().eq("id", id).eq("user_id", userId);
  if (error) throw new Error("Could not delete this outfit. Please try again.");
}

export interface WardrobeVariant {
  id: string;
  name: string;
  price: number;
  stock: number;
  imageUrl?: string | null;
  sortOrder?: number;
}

export interface WardrobeItem {
  productId: string;
  title: string;
  image: string | null;
  category: string | null;
  price: number;
  stock: number;
  published: boolean;
  vacationMode: boolean;
  storeName?: string | null;
  storeHandle?: string | null;
  variants: WardrobeVariant[];
  saved: boolean;
  purchased: boolean;
  purchasedVariantIds: string[];
}

export const isVariantSoldOut = (item: WardrobeItem, variantId: string | null) => {
  if (item.vacationMode || !item.published) return true;
  if (variantId) {
    const variant = item.variants.find((v) => v.id === variantId);
    return !variant || variant.stock <= 0;
  }
  // All variants are sold out OR no variants and no stock
  if (item.variants.length) return item.variants.every((v) => v.stock <= 0);
  return item.stock <= 0;
};

export const isPurchasedRef = (item: WardrobeItem | undefined, variantId: string | null) => {
  if (!item || !item.purchased) return false;
  if (variantId) return item.purchasedVariantIds.includes(variantId);
  return item.variants.length ? false : item.purchasedVariantIds.includes("base");
};

export function resolveVariant(item: WardrobeItem | undefined, variantId: string | null) {
  if (!item) return null;
  if (!item.variants.length) return null;
  if (variantId) return item.variants.find((v) => v.id === variantId) ?? null;
  return item.variants.find((v) => v.stock > 0) ?? item.variants[0] ?? null;
}

export function defaultRefForItem(item: WardrobeItem): FitRef {
  if (!item.variants.length) return { productId: item.productId, variantId: null };
  // Prefer in-stock variant; if none in stock, use the first variant so the UI shows something
  // But callers should check isVariantSoldOut before using this variant
  const preferred = item.variants.find((v) => v.stock > 0) ?? item.variants[0];
  return { productId: item.productId, variantId: preferred.id };
}

interface PurchasedRow {
  product_id: string;
  variant_id: string | null;
  purchased_at: string | null;
  title: string | null;
  image_url: string | null;
  variant_name: string | null;
  category: string | null;
  price: number | null;
  stock: number | null;
  published: boolean | null;
  vacation_mode: boolean | null;
  store_name: string | null;
  store_handle: string | null;
}

export async function loadWardrobe(supabase: any, userId: string): Promise<WardrobeItem[]> {
  const [savesRes, boughtRes] = await Promise.all([
    supabase.from("product_saves").select("product_id").eq("user_id", userId),
    supabase.rpc("fit_purchased_wardrobe"),
  ]);
  if (savesRes.error) console.error("loadWardrobe saves failed:", savesRes.error.message);
  if (boughtRes.error) console.error("loadWardrobe purchases failed:", boughtRes.error.message);
  const savedIds = new Set<string>(
    (Array.isArray(savesRes.data) ? savesRes.data : []).map((r: any) => r.product_id).filter(isUuid),
  );
  const purchasedRows = (Array.isArray(boughtRes.data) ? boughtRes.data : []) as PurchasedRow[];
  const purchasedByProduct = new Map<string, PurchasedRow[]>();
  for (const row of purchasedRows) {
    if (!isUuid(row.product_id)) continue;
    const list = purchasedByProduct.get(row.product_id) ?? [];
    list.push(row);
    purchasedByProduct.set(row.product_id, list);
  }
  const ids = Array.from(new Set([...Array.from(savedIds), ...Array.from(purchasedByProduct.keys())]));
  if (!ids.length) return [];
  const { data: products, error } = await supabase
    .from("products")
    .select("id, title, price, stock, image_urls, category, published, store_id, stores(name, handle, vacation_mode), product_variants(id, name, price, stock, image_url, sort_order)")
    .in("id", ids);
  if (error) console.error("loadWardrobe products failed:", error.message);
  const byId = new Map<string, any>((Array.isArray(products) ? products : []).map((p: any) => [p.id, p]));
  const items: WardrobeItem[] = [];
  for (const id of ids) {
    const p = byId.get(id);
    const bought = purchasedByProduct.get(id) ?? [];
    const purchasedVariantIds = Array.from(
      new Set(bought.map((r) => (isUuid(r.variant_id) ? r.variant_id : "base"))),
    );
    if (!p) {
      const latest = bought[0];
      if (!latest) continue;
      const variantsBySnapshot = new Map<string, WardrobeVariant>();
      for (const row of bought) {
        if (!isUuid(row.variant_id)) continue;
        if (!variantsBySnapshot.has(row.variant_id)) {
          variantsBySnapshot.set(row.variant_id, {
            id: row.variant_id,
            name: row.variant_name || "Option",
            price: Number(row.price ?? 0),
            stock: 0,
            imageUrl: null,
            sortOrder: 0,
          });
        }
      }
      items.push({
        productId: id,
        title: latest.title || "Purchased item",
        image: latest.image_url,
        category: latest.category,
        price: Number(latest.price ?? 0),
        stock: 0,
        published: false,
        vacationMode: !!latest.vacation_mode,
        storeName: latest.store_name,
        storeHandle: latest.store_handle,
        variants: Array.from(variantsBySnapshot.values()),
        saved: savedIds.has(id),
        purchased: bought.length > 0,
        purchasedVariantIds,
      });
      continue;
    }
    const store = Array.isArray(p.stores) ? p.stores[0] : p.stores;
    const rawVariants = Array.isArray(p.product_variants) ? [...p.product_variants] : [];
    rawVariants.sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    const variants: WardrobeVariant[] = rawVariants.map((v: any) => ({
      id: v.id,
      name: v.name || "Option",
      price: Number(v.price ?? p.price ?? 0),
      stock: Number(v.stock ?? 0),
      imageUrl: v.image_url ?? null,
      sortOrder: v.sort_order ?? 0,
    }));
    items.push({
      productId: id,
      title: p.title || "Item",
      image: p.image_urls?.[0] || null,
      category: p.category ?? null,
      price: Number(p.price ?? 0),
      stock: Number(p.stock ?? 0),
      published: p.published !== false,
      vacationMode: !!store?.vacation_mode,
      storeName: store?.name ?? null,
      storeHandle: store?.handle ?? null,
      variants,
      saved: savedIds.has(id),
      purchased: bought.length > 0,
      purchasedVariantIds,
    });
  }
  // Saved items first unless purchased, then alphabetical by title, stable and easy to scan.
  items.sort((a, b) => Number(b.purchased) - Number(a.purchased) || Number(b.saved) - Number(a.saved) || a.title.localeCompare(b.title));
  return items;
}

const KEY_SYNONYMS: Record<MeasurementKey, string[]> = {
  height: ["height"],
  weight: ["weight"],
  bust: ["bust", "chest"],
  waist: ["waist"],
  hips: ["hips", "hip"],
  underbust: ["underbust", "under bust"],
  neck: ["neck"],
  shoulder: ["shoulder width", "shoulders", "shoulder"],
  sleeve: ["sleeve length", "sleeve", "arm length"],
  inseam: ["inseam length", "inseam", "inner leg"],
  thigh: ["thigh"],
  calf: ["calf"],
  foot: ["foot length", "foot"],
};

interface SizeRow {
  size: string;
  ranges: Partial<Record<MeasurementKey, [number, number]>>;
}

function parseSizeGuide(guide: string): SizeRow[] {
  const rows: SizeRow[] = [];
  for (const rawRow of guide.split(/[|\n\r]+/)) {
    const row = rawRow.trim();
    if (!row) continue;
    const colon = row.indexOf(":");
    if (colon < 1 || colon > 32) continue;
    const size = row.slice(0, colon).trim();
    const detail = row.slice(colon + 1).trim();
    if (!size || !detail) continue;
    const ranges: Partial<Record<MeasurementKey, [number, number]>> = {};
    const normalized = detail.toLowerCase();
    for (const key of MEASUREMENT_KEYS) {
      for (const synonym of KEY_SYNONYMS[key]) {
        const escaped = synonym.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
        const re = new RegExp(`\\b${escaped}\\b\\s*[:=]?\\s*(\\d+(?:\\.\\d+)?)\\s*(?:(?:-|–|—|to)\\s*(\\d+(?:\\.\\d+)?))?\\s*(cm|in|inch|inches|kg|lb|lbs)?`, "i");
        const match = normalized.match(re);
        if (!match) continue;
        let lo = Number(match[1]);
        let hi = match[2] !== undefined ? Number(match[2]) : lo;
        if (!Number.isFinite(lo) || !Number.isFinite(hi)) continue;
        const unit = (match[3] || "").toLowerCase();
        if (unit.startsWith("in")) { lo *= 2.54; hi *= 2.54; }
        else if (unit.startsWith("lb")) { lo *= 0.45359237; hi *= 0.45359237; }
        else if (key === "weight") {
          // Weight without a unit is treated as kg.
        }
        // Any length without a unit in a marketplace that lists cm is treated as cm.
        ranges[key] = [Math.min(lo, hi), Math.max(lo, hi)];
        break;
      }
    }
    if (Object.keys(ranges).length) rows.push({ size, ranges });
  }
  return rows;
}

export interface SizeRecommendation {
  size: string;
  reason: string;
  confidence: "good" | "approximate";
}

export function recommendSize(guide: string | null | undefined, measurements: MeasurementValues, preference: FitPreference = "regular"): SizeRecommendation | null {
  if (!guide || typeof guide !== "string") return null;
  const values = parseMeasurements(measurements);
  if (!Object.keys(values).length) return null;
  const rows = parseSizeGuide(guide);
  if (!rows.length) return null;
  const candidates = rows.map((row) => {
    let score = 0;
    let matched = 0;
    let midpointTotal = 0;
    for (const key of Object.keys(values) as MeasurementKey[]) {
      const value = values[key];
      if (value === undefined) continue;
      const range = row.ranges[key];
      if (!range) continue;
      matched += 1;
      const [lo, hi] = range;
      const gap = value < lo ? lo - value : value > hi ? value - hi : 0;
      score += gap;
      midpointTotal += (lo + hi) / 2;
    }
    return { row, matched, score, midpoint: matched ? midpointTotal / matched : 0 };
  }).filter((c) => c.matched > 0);
  if (!candidates.length) return null;
  candidates.sort((a, b) => {
    if (Math.abs(a.score - b.score) > 0.01) return a.score - b.score;
    if (preference === "slim") return a.midpoint - b.midpoint;
    if (preference === "relaxed") return b.midpoint - a.midpoint;
    return Math.abs(a.midpoint - (values.bust ?? values.waist ?? values.hips ?? values.height ?? values.weight ?? a.midpoint)) -
      Math.abs(b.midpoint - (values.bust ?? values.waist ?? values.hips ?? values.height ?? values.weight ?? b.midpoint));
  });
  const best = candidates[0];
  const used = (Object.keys(values) as MeasurementKey[]).filter((k) => best.row.ranges[k]).map((k) => MEASUREMENT_FIELDS.find((f) => f.key === k)?.label.toLowerCase() || k);
  const preferenceText = preference === "slim" ? "Slim fit preference applied." : preference === "relaxed" ? "Relaxed fit preference applied." : "Normal fit preference applied.";
  const reason = `Matches your ${used.length ? used.join(", ") : "measurements"}${best.score > 0 ? " approximately" : ""}. ${preferenceText}`;
  return { size: best.row.size, reason, confidence: best.score <= 4 ? "good" : "approximate" };
}

export interface CartOutfit {
  id: string;
  name: string;
  lineIds: string[];
}
export const CART_OUTFITS_KEY = "cart_outfits";
const makeId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `of-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`);

export function readCartOutfits(validLineIds?: string[]): CartOutfit[] {
  const raw = readJson<unknown>("local", CART_OUTFITS_KEY, []);
  if (!Array.isArray(raw)) return [];
  const allowedLines = new Set(validLineIds ?? readCart().map((l) => l.cartItemId));
  const seen = new Set<string>();
  const out: CartOutfit[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Record<string, unknown>;
    if (typeof row.id !== "string" || typeof row.name !== "string") continue;
    const lineIds = Array.isArray(row.lineIds) ? row.lineIds.filter((id): id is string => typeof id === "string" && allowedLines.has(id)) : [];
    const unique = Array.from(new Set(lineIds));
    if (!unique.length || seen.has(row.id)) continue;
    seen.add(row.id);
    out.push({ id: row.id, name: row.name.slice(0, 80) || "Outfit", lineIds: unique });
  }
  return out;
}

export function writeCartOutfits(outfits: CartOutfit[]) {
  writeJson("local", CART_OUTFITS_KEY, outfits);
}

export function addOutfitToCart(outfit: { id?: string | null; name: string; items: { product: any; variant?: any | null; quantity?: number }[] }) {
  const items = outfit.items || [];
  if (!items.length) throw new Error("This outfit has no items to add.");
  const lineIds: string[] = [];
  for (const item of items) {
    const lineId = addToLocalCart({ product: item.product, variant: item.variant ?? null, quantity: item.quantity ?? 1, silent: true });
    if (!lineIds.includes(lineId)) lineIds.push(lineId);
  }
  const group: CartOutfit = {
    id: outfit.id || makeId(),
    name: cleanOutfitName(outfit.name) || "My outfit",
    lineIds,
  };
  const others = readCartOutfits(readCart().map((l) => l.cartItemId)).filter((g) => g.id !== group.id);
  // An outfit added again with different lines replaces its previous group while keeping any newly added items.
  writeCartOutfits([group, ...others]);
  if (typeof window !== "undefined") {
    const first = items[0];
    const image = first.variant?.image_url || first.product?.image_urls?.[0] || first.product?.image_url || null;
    window.dispatchEvent(new CustomEvent("parrel:cart-added", { detail: { title: group.name, image } }));
  }
  return group;
}

export function removeCartOutfit(groupId: string) {
  const cart = readCart();
  const outfits = readCartOutfits(cart.map((l) => l.cartItemId));
  const target = outfits.find((g) => g.id === groupId);
  if (!target) return;
  const remainingGroups = outfits.filter((g) => g.id !== groupId);
  const stillUsed = new Set(remainingGroups.flatMap((g) => g.lineIds));
  const linesToKeep = cart.filter((l) => !target.lineIds.includes(l.cartItemId) || stillUsed.has(l.cartItemId));
  writeCart(linesToKeep);
  writeCartOutfits(remainingGroups);
}

export function buildProductInput(item: WardrobeItem, variantId: string | null) {
  const variant = resolveVariant(item, variantId);
  return {
    product: {
      id: item.productId,
      title: item.title,
      price: variant?.price ?? item.price,
      image_urls: item.image ? [item.image] : [],
      image_url: item.image,
    },
    variant: variant ? { id: variant.id, name: variant.name, price: variant.price, image_url: variant.imageUrl ?? null } : null,
  };
}

export function lineFromRef(item: WardrobeItem, ref: FitRef, quantity = 1): CartLine {
  const variant = resolveVariant(item, ref.variantId);
  return {
    cartItemId: variant ? `${item.productId}-${variant.id}` : item.productId,
    id: item.productId,
    title: item.title,
    image: variant?.imageUrl || item.image,
    variantName: variant?.name ?? null,
    price: variant?.price ?? item.price,
    quantity,
  };
}
