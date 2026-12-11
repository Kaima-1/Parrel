/** Cart lives in localStorage. Items are keyed by product plus variant. */
export interface CartInput {
  product: { id: string; title: string; price: number; image_urls?: string[] | null; image_url?: string | null };
  variant?: { id: string; name: string; price?: number | null; image_url?: string | null } | null;
  quantity?: number;
  /** Buy now uses the cart too, but should not pop the "added" toast */
  silent?: boolean;
}

export function addToLocalCart({ product, variant, quantity = 1, silent = false }: CartInput) {
  let cart: any[];
  try { cart = JSON.parse(localStorage.getItem("cart") || "[]"); } catch { cart = []; }
  const cartItemId = variant ? `${product.id}-${variant.id}` : product.id;
  const price = variant?.price || product.price;
  const image = variant?.image_url || product.image_urls?.[0] || product.image_url || null;
  const existing = cart.findIndex((item: any) => item.cartItemId === cartItemId);
  if (existing > -1) cart[existing].quantity += quantity;
  else cart.push({ cartItemId, id: product.id, title: product.title, image, variantName: variant?.name ?? null, price, quantity });
  localStorage.setItem("cart", JSON.stringify(cart));
  if (!silent && typeof window !== "undefined") window.dispatchEvent(new CustomEvent("parrel:cart-added", { detail: { title: product.title, image } }));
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
  // Set when the price or stock changed since the item was added, so the buyer is told instead of surprised
  notice?: string;
  unavailable?: boolean;
}

export const readCart = (): CartLine[] => {
  try { return JSON.parse(localStorage.getItem("cart") || "[]"); } catch { return []; }
};
export const writeCart = (items: CartLine[]) => localStorage.setItem("cart", JSON.stringify(items));

/** Adds photos, the store and live stock to cart lines, so old cart entries still show their product image. */
export async function enrichCart(supabase: any, items: CartLine[]): Promise<CartLine[]> {
  const ids = Array.from(new Set(items.map((i) => i.id)));
  if (ids.length === 0) return items;
  // Select everything, like the product pages do, so one missing column can never break the store lookup
  const { data, error } = await supabase.from("products").select("*, stores ( name, handle )").in("id", ids);
  if (error) console.error("enrichCart failed:", error.message);
  const byId = new Map<string, any>((data || []).map((p: any) => [p.id, p]));

  // Variants carry their own price and stock
  const variantIdOf = (i: CartLine) => (i.cartItemId.length > i.id.length ? i.cartItemId.slice(i.id.length + 1) : null);
  const variantIds = items.map(variantIdOf).filter(Boolean) as string[];
  const variants = new Map<string, any>();
  if (variantIds.length) {
    const { data: vs } = await supabase.from("product_variants").select("id, price, stock").in("id", variantIds);
    (vs || []).forEach((v: any) => variants.set(v.id, v));
  }
  const money = (kobo: number) => `₦${(kobo / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

  return items.map((i) => {
    const p = byId.get(i.id);
    // The product was deleted or taken down
    if (!p || p.published === false) return { ...i, unavailable: true, notice: "This item is no longer available.", maxStock: 0 };
    const store = Array.isArray(p.stores) ? p.stores[0] : p.stores;
    const vid = variantIdOf(i);
    const variant = vid ? variants.get(vid) : null;
    if (vid && !variant) return { ...i, storeId: p.store_id, storeName: store?.name, storeHandle: store?.handle, unavailable: true, notice: "This option is no longer available.", maxStock: 0 };

    const freshPrice: number = (variant?.price || p.price) ?? i.price;
    const stock: number | null = variant ? variant.stock : p.stock;
    const notes: string[] = [];
    let quantity = i.quantity;
    if (freshPrice !== i.price) notes.push(`Price changed from ${money(i.price)} to ${money(freshPrice)}.`);
    if (stock != null && stock <= 0) notes.push("Out of stock.");
    else if (stock != null && quantity > stock) { notes.push(`Only ${stock} left, so the quantity was lowered.`); quantity = stock; }
    return {
      ...i,
      price: freshPrice,
      quantity,
      image: i.image || p.image_urls?.[0] || p.image_url || null,
      storeId: p.store_id,
      storeName: store?.name,
      storeHandle: store?.handle,
      maxStock: stock,
      unavailable: stock != null && stock <= 0,
      notice: notes.length ? notes.join(" ") : undefined,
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
