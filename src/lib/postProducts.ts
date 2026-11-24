"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export interface AttachedProduct { id: string; title: string; price: number; image: string | null }

// Post cards ask for their attached product one by one. Asking is batched, so a whole feed page costs one database call.
const cache = new Map<string, AttachedProduct | null>();
const waiting = new Map<string, ((p: AttachedProduct | null) => void)[]>();
let timer: any = null;

async function flush() {
  timer = null;
  const ids = Array.from(waiting.keys());
  const batch = new Map(waiting);
  waiting.clear();
  try {
    const supabase = createClient();
    const { data } = await supabase.from("post_products").select("post_id, products ( id, title, price, image_urls )").in("post_id", ids).order("sort_order");
    const found = new Map<string, AttachedProduct>();
    for (const r of (data as any[]) || []) {
      const p = Array.isArray(r.products) ? r.products[0] : r.products;
      if (p && !found.has(r.post_id)) found.set(r.post_id, { id: p.id, title: p.title, price: p.price, image: p.image_urls?.[0] || null });
    }
    ids.forEach((id) => { const v = found.get(id) || null; cache.set(id, v); batch.get(id)?.forEach((cb) => cb(v)); });
  } catch {
    ids.forEach((id) => batch.get(id)?.forEach((cb) => cb(null)));
  }
}

export function useAttachedProduct(postId: string): AttachedProduct | null {
  const [p, setP] = useState<AttachedProduct | null>(() => cache.get(postId) ?? null);
  useEffect(() => {
    if (cache.has(postId)) { setP(cache.get(postId) ?? null); return; }
    const list = waiting.get(postId) || [];
    list.push(setP);
    waiting.set(postId, list);
    if (!timer) timer = setTimeout(flush, 30);
  }, [postId]);
  return p;
}

export function rememberAttached(postId: string, p: AttachedProduct | null) { cache.set(postId, p); }
