import { addToLocalCart, CartLine, readCart } from "./cart";
import { readJson, writeJson } from "./storage";

export type MeasurementKey = "height" | "chest" | "waist" | "hips" | "inseam" | "foot";
export type Measurements = Partial<Record<MeasurementKey, number>>;
export type FitPreference = "slim" | "regular" | "relaxed";
export type FitRef = { productId: string; variantId: string | null };
export type Outfit = { id: string; name: string; items: FitRef[] };
export type WardrobeItem = { ref: FitRef; product: any; variant: any | null; purchased: boolean; category: string };
export const measurementFields: { key: MeasurementKey; label: string; min: number; max: number }[] = [
  { key: "height", label: "Height", min: 50, max: 250 },
  { key: "chest", label: "Chest / bust", min: 35, max: 220 },
  { key: "waist", label: "Waist", min: 30, max: 220 },
  { key: "hips", label: "Hips", min: 35, max: 240 },
  { key: "inseam", label: "Inseam", min: 20, max: 130 },
  { key: "foot", label: "Foot length", min: 8, max: 40 },
];
export const refKey = (r: FitRef) => r.variantId ? r.productId + ":" + r.variantId : r.productId;
export function validRef(r: unknown): r is FitRef {
  if (!r || typeof r !== "object") return false;
  const v = r as FitRef;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return typeof v.productId === "string" && uuid.test(v.productId) && (v.variantId === null || typeof v.variantId === "string" && uuid.test(v.variantId));
}
export function cleanRefs(value: unknown): FitRef[] {
  const seen = new Set<string>();
  return (Array.isArray(value) ? value : []).filter(validRef).filter(r => {
    const key = refKey(r);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 30);
}
export function parseMeasurements(values: Record<string, string>, imperial: boolean): Measurements {
  const result: Measurements = {};
  for (const f of measurementFields) {
    if (!values[f.key]?.trim()) continue;
    const n = Number(values[f.key]) * (imperial ? 2.54 : 1);
    if (!Number.isFinite(n) || n < f.min || n > f.max) throw new Error(f.label + " is outside the supported range.");
    result[f.key] = Math.round(n * 10) / 10;
  }
  return result;
}
// Only explicit centimetre ranges in a seller's chart are used for estimates.
export function recommendSize(guide: string | null | undefined, measurements: Measurements, preference: FitPreference = "regular"): string | null {
  if (!guide) return null;
  const rows = guide.split("|").map(row => {
    const colon = row.indexOf(":");
    if (colon < 1) return null;
    const label = row.slice(0, colon).trim();
    const detail = row.slice(colon + 1);
    const scores: number[] = [];
    for (const f of measurementFields) {
      const aliases = f.key === "chest" ? "(?:chest|bust)" : f.key === "foot" ? "foot(?: length)?" : f.key;
      const match = detail.match(new RegExp("\\b" + aliases + "\\s*[:=]?\\s*(\\d+(?:\\.\\d+)?)\\s*[-–]\\s*(\\d+(?:\\.\\d+)?)\\s*cm\\b", "i"));
      const value = measurements[f.key];
      if (!match || value == null) continue;
      const low = Number(match[1]), high = Number(match[2]);
      if (high < low || value < low || value > high) return null;
      const target = preference === "slim" ? low + (high-low)*0.35 : preference === "relaxed" ? low + (high-low)*0.7 : (low+high)/2;
      scores.push(Math.abs(value-target) / Math.max(1, high-low));
    }
    return scores.length ? { label, score: scores.reduce((a,b) => a+b,0)/scores.length, count: scores.length } : null;
  }).filter((r): r is {label: string; score: number; count: number} => !!r);
  return rows.sort((a,b) => b.count-a.count || a.score-b.score)[0]?.label ?? null;
}
export function resolveItem(ref: FitRef, products: any[], purchased: Set<string>): WardrobeItem | null {
  const product = products.find(p => p.id === ref.productId);
  if (!product) return null;
  const variant = ref.variantId ? (product.product_variants || []).find((v: any) => v.id === ref.variantId) : null;
  return { ref, product, variant, purchased: purchased.has(refKey(ref)), category: product.category || "Other" };
}
export function itemSoldOut(item: WardrobeItem) {
  return item.product.published === false || (!!item.ref.variantId && !item.variant) ||
    Number(item.variant ? item.variant.stock : item.product.stock) <= 0 || !!item.product.stores?.vacation_mode;
}
export function addOutfitToCart(outfit: Outfit, items: WardrobeItem[]) {
  const ids: string[] = [];
  for (const item of items) {
    if (itemSoldOut(item)) continue;
    const id = item.variant ? item.product.id + "-" + item.variant.id : item.product.id;
    const existing = readCart().find(c => c.cartItemId === id);
    const stock = Number(item.variant ? item.variant.stock : item.product.stock);
    if (existing && existing.quantity >= stock) continue;
    ids.push(addToLocalCart({ product: item.product, variant: item.variant, silent: true }));
  }
  if (ids.length) {
    const groups = readJson<{id: string; name: string; lineIds: string[]}[]>("local", "cart_outfits", []);
    writeJson("local", "cart_outfits", [...groups, { id: crypto.randomUUID(), name: outfit.name, lineIds: ids }]);
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("parrel:cart-added", { detail: { title: outfit.name } }));
  }
  return ids.length;
}
export type CartOutfit = { id: string; name: string; lineIds: string[] };
export function readCartOutfits(): CartOutfit[] {
  const lines = new Set(readCart().map((c: CartLine) => c.cartItemId));
  return readJson<CartOutfit[]>("local", "cart_outfits", []).map(g => ({ ...g, lineIds: g.lineIds.filter(id => lines.has(id)) })).filter(g => g.lineIds.length);
}

export async function loadFitProfile(client: any, userId: string): Promise<{ measurements: Measurements; preference: FitPreference } | null> {
  const { data, error } = await client.from("fit_profiles").select("measurements, fit_preference").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Could not load your measurement profile.");
  return data ? { measurements: data.measurements || {}, preference: data.fit_preference || "regular" } : null;
}
export async function loadOutfits(client: any, userId: string): Promise<Outfit[]> {
  const { data, error } = await client.from("saved_outfits").select("id, name, items").eq("user_id", userId).order("updated_at", { ascending: false });
  if (error) throw new Error("Could not load outfits.");
  return (data || []).map((o: any) => ({ ...o, items: cleanRefs(o.items) }));
}
export async function saveOutfit(client: any, userId: string, name: string, items: FitRef[], id?: string): Promise<Outfit> {
  const payload = { user_id: userId, name: name.trim().slice(0, 80), items: cleanRefs(items), updated_at: new Date().toISOString() };
  const query = id ? client.from("saved_outfits").update(payload).eq("id", id).eq("user_id", userId) : client.from("saved_outfits").insert(payload);
  const { data, error } = await query.select("id, name, items").single();
  if (error || !data) throw new Error("Could not save your outfit. Please try again.");
  return { ...data, items: cleanRefs(data.items) };
}
export async function loadWardrobe(client: any, userId: string, outfits: Outfit[]): Promise<{items: WardrobeItem[]; products: any[]; purchased: Set<string>}> {
  const [saved, purchases] = await Promise.all([
    client.from("product_saves").select("product_id").eq("user_id", userId),
    client.rpc("fit_purchased_items"),
  ]);
  if (saved.error || purchases.error) throw new Error("Could not load your wardrobe.");
  const bought: FitRef[] = (purchases.data || []).map((p: any) => ({ productId: p.product_id, variantId: p.variant_id || null }));
  const refs = [...(saved.data || []).map((p: any) => ({ productId: p.product_id, variantId: null })), ...bought, ...outfits.flatMap(o => o.items)] as FitRef[];
  const ids = Array.from(new Set(refs.map(r => r.productId)));
  if (!ids.length) return { items: [], products: [], purchased: new Set() };
  const { data, error } = await client.from("products").select("*, stores ( name, handle, vacation_mode ), product_variants (*)").in("id", ids);
  if (error) throw new Error("Could not load wardrobe products.");
  const products = (data || []).map((p: any) => ({ ...p, stores: Array.isArray(p.stores) ? p.stores[0] : p.stores }));
  const purchased = new Set(bought.map(refKey));
  const unique = Array.from(new Map(refs.map(r => [refKey(r), r])).values());
  const items = unique.map(r => resolveItem(r, products, purchased)).filter((x): x is WardrobeItem => !!x);
  return { items, products, purchased };
}
