import { notify, uploadMedia } from "@/lib/social";

export const MAX_POST_FILES = 10;
export const MAX_CAPTION = 2200;

/** Uploads media, creates the post, then tags and notifies anyone mentioned with @username. */
export interface NewProductInput { storeId: string; title: string; price: number; category: string; stock: number }
export interface PostProductOptions { productId?: string | null; newProduct?: NewProductInput | null }

export async function createPost(supabase: any, userId: string, content: string, files: File[], product: PostProductOptions = {}): Promise<{ id: string }> {
  const urls: string[] = [];
  for (const file of files) urls.push(await uploadMedia(supabase, userId, file, "post"));

  const { data: created, error } = await supabase
    .from("posts")
    .insert({ user_id: userId, content: content.trim(), image_urls: urls })
    .select("id")
    .single();
  if (error) throw error;

  // Attach a product: an existing one from the store, or one created right here (its photo is the first picture of the post)
  let productId = product.productId || null;
  if (!productId && product.newProduct) {
    const n = product.newProduct;
    const { data: made, error: pErr } = await supabase.from("products").insert({
      store_id: n.storeId, title: n.title.trim(), description: "", price: Math.round(n.price * 100), stock: n.stock,
      published: true, image_urls: urls.filter((u) => !/\.(mp4|mov|webm)(\?|$)/i.test(u)).slice(0, 1), category: n.category, tags: [], options: [],
    }).select("id").single();
    if (pErr) throw pErr;
    productId = made.id;
  }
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
