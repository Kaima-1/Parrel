import { notify, uploadMedia } from "@/lib/social";

export const MAX_POST_FILES = 10;
export const MAX_CAPTION = 2200;

/** Uploads media, creates the post, then tags and notifies anyone mentioned with @username. */
export interface NewProductInput {
  storeId: string; title: string; price: number; category: string; stock: number;
  /** Simple variations: one photo each. Names and prices are filled in later in store management. */
  variations?: File[];
}
export interface PostExtras { location?: string; comments_off?: boolean; hide_like_count?: boolean; hide_share_count?: boolean; reposts_off?: boolean; hide_from_profile?: boolean }
export interface PostProductOptions { productId?: string | null; newProduct?: NewProductInput | null; onProgress?: (fraction: number) => void; extras?: PostExtras }

export async function createPost(supabase: any, userId: string, content: string, files: File[], product: PostProductOptions = {}): Promise<{ id: string }> {
  const urls: string[] = [];
  const steps = files.length + (product.newProduct?.variations?.length || 0) + 1;
  let doneSteps = 0;
  const tick = () => { doneSteps += 1; product.onProgress?.(Math.min(1, doneSteps / steps)); };
  for (const file of files) { urls.push(await uploadMedia(supabase, userId, file, "post")); tick(); }

  // Options are only sent when they are set. If the database does not have those columns yet (migration 099), the post still goes out without them.
  const ex = product.extras || {};
  const extra: Record<string, any> = {};
  if (ex.location?.trim()) extra.location = ex.location.trim();
  if (ex.comments_off) extra.comments_off = true;
  if (ex.hide_like_count) extra.hide_like_count = true;
  if (ex.hide_share_count) extra.hide_share_count = true;
  if (ex.reposts_off) extra.reposts_off = true;
  if (ex.hide_from_profile) extra.hide_from_profile = true;
  const base = { user_id: userId, content: content.trim(), image_urls: urls };
  let { data: created, error } = await supabase.from("posts").insert({ ...base, ...extra }).select("id").single();
  if (error && Object.keys(extra).length > 0) {
    ({ data: created, error } = await supabase.from("posts").insert(base).select("id").single());
  }
  if (error) throw error;

  // Attach a product: an existing one from the store, or one created right here (its photo is the first picture of the post)
  let productId = product.productId || null;
  if (!productId && product.newProduct) {
    const n = product.newProduct;
    const { data: made, error: pErr } = await supabase.from("products").insert({
      store_id: n.storeId, title: n.title.trim(), description: "", price: Math.round(n.price * 100), stock: n.variations?.length ? 0 : n.stock,
      published: true, image_urls: urls.filter((u) => !/\.(mp4|mov|webm)(\?|$)/i.test(u)).slice(0, 1), category: n.category, tags: [], options: n.variations?.length ? [{ name: "Option", values: n.variations.map((_, i) => `Variation ${i + 1}`) }] : [],
    }).select("id").single();
    if (pErr) throw pErr;
    productId = made.id;
    // Each variation photo becomes a variation of the product. The seller names them and sets prices later in the dashboard.
    const vars = n.variations || [];
    if (vars.length > 0) {
      const rows = [];
      for (let i = 0; i < vars.length; i++) {
        const img = await uploadMedia(supabase, userId, vars[i], "variant");
        rows.push({ product_id: made.id, name: `Variation ${i + 1}`, price: null, stock: n.stock, sku: null, image_url: img, sort_order: i });
        tick();
      }
      const { error: vErr } = await supabase.from("product_variants").insert(rows);
      if (vErr) throw vErr;
    }
  }
  tick();
  if (productId) {
    const { error: linkErr } = await supabase.from("post_products").insert({ post_id: created.id, product_id: productId });
    if (linkErr) throw linkErr;
  }

  const names: string[] = Array.from(new Set<string>((content.match(/@([a-z0-9_.]+)/gi) || []).map((m) => m.slice(1).toLowerCase())));
  if (names.length > 0) {
    const { data: tagged } = await supabase.from("profiles").select("id, username").in("username", names);
    for (const person of tagged || []) {
      if (person.id === userId) continue;
      const { error: tagError } = await supabase.from("post_tags").insert({ post_id: created.id, tagged_user_id: person.id, tagger_id: userId });
      if (!tagError) await notify(supabase, person.id, userId, "mention", created.id);
    }
  }
  return created;
}
