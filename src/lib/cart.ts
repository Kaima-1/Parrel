/** Cart lives in localStorage. Items are keyed by product plus variant. */
export interface CartInput {
  product: { id: string; title: string; price: number; image_urls?: string[] | null; image_url?: string | null };
  variant?: { id: string; name: string; price?: number | null; image_url?: string | null } | null;
  quantity?: number;
}

export function addToLocalCart({ product, variant, quantity = 1 }: CartInput) {
  const cart = JSON.parse(localStorage.getItem("cart") || "[]");
  const cartItemId = variant ? `${product.id}-${variant.id}` : product.id;
  const price = variant?.price || product.price;
  const image = variant?.image_url || product.image_urls?.[0] || product.image_url || null;
  const existing = cart.findIndex((item: any) => item.cartItemId === cartItemId);
  if (existing > -1) cart[existing].quantity += quantity;
  else cart.push({ cartItemId, id: product.id, title: product.title, image, variantName: variant?.name ?? null, price, quantity });
  localStorage.setItem("cart", JSON.stringify(cart));
  return cartItemId;
}

export interface CartLine {
  cartItemId: string;
  id: string;
  title: string;
  image?: string | null;
  variantName?: string | null;
  price: number;
  quantity: number;
  // Filled in by enrichCart from the database
  storeId?: string;
  storeName?: string;
  storeHandle?: string;
  maxStock?: number | null;
}

export const readCart = (): CartLine[] => JSON.parse(localStorage.getItem("cart") || "[]");
export const writeCart = (items: CartLine[]) => localStorage.setItem("cart", JSON.stringify(items));

/** Adds photos, the store and live stock to cart lines, so old cart entries still show their product image. */
export async function enrichCart(supabase: any, items: CartLine[]): Promise<CartLine[]> {
  const ids = Array.from(new Set(items.map((i) => i.id)));
  if (ids.length === 0) return items;
  // Select everything, like the product pages do, so one missing column can never break the store lookup
  const { data, error } = await supabase.from("products").select("*, stores ( name, handle )").in("id", ids);
  if (error) console.error("enrichCart failed:", error.message);
  const byId = new Map<string, any>((data || []).map((p: any) => [p.id, p]));
  return items.map((i) => {
    const p = byId.get(i.id);
    if (!p) return i;
    const store = Array.isArray(p.stores) ? p.stores[0] : p.stores;
    return {
      ...i,
      image: i.image || p.image_urls?.[0] || p.image_url || null,
      storeId: p.store_id,
      storeName: store?.name,
      storeHandle: store?.handle,
      maxStock: i.variantName ? null : p.stock,
    };
  });
}

export function groupByStore(items: CartLine[]) {
  const map = new Map<string, { storeId: string; storeName: string; storeHandle?: string; items: CartLine[] }>();
  for (const item of items) {
    const key = item.storeId || "unknown";
    if (!map.has(key)) map.set(key, { storeId: key, storeName: item.storeName || "Store", storeHandle: item.storeHandle, items: [] });
    map.get(key)!.items.push(item);
  }
  return Array.from(map.values());
}
