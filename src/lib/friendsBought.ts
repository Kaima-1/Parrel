"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export interface FriendBuyer {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

export interface FriendsBought {
  buyers: FriendBuyer[];
  count: number;
}

export interface FriendsBoughtRow {
  product_id: string;
  buyer_id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  bought_count: number | string;
}

/** Rows come one per followed buyer; the total buyer count repeats on each row. */
export function groupFriendsBought(ids: string[], rows: FriendsBoughtRow[]): Map<string, FriendsBought> {
  const wanted = new Set(ids);
  const out = new Map<string, FriendsBought>();
  for (const r of rows) {
    if (!wanted.has(r.product_id) || !r.buyer_id || !r.username) continue;
    const entry = out.get(r.product_id) ?? { buyers: [], count: Number(r.bought_count) || 0 };
    entry.buyers.push({ id: r.buyer_id, username: r.username, display_name: r.display_name, avatar_url: r.avatar_url });
    out.set(r.product_id, entry);
  }
  return out;
}

// Cards ask for their product in the same render pass; one batched RPC answers them all and caches for the session.
// shortcut: following changes do not refresh the cache until reload, upgrade when cards need live social updates.
const cache = new Map<string, FriendsBought | null>();
const listeners = new Map<string, Set<() => void>>();
let queue = new Set<string>();
let scheduled = false;

async function flush() {
  const ids = Array.from(queue);
  queue = new Set();
  scheduled = false;
  let rows: FriendsBoughtRow[] = [];
  try {
    const { data, error } = await createClient().rpc("product_friends_bought", { p_ids: ids });
    if (!error && Array.isArray(data)) rows = data as FriendsBoughtRow[];
  } catch {
    // A failed lookup hides the community row; the product card still works.
  }
  const grouped = groupFriendsBought(ids, rows);
  for (const id of ids) {
    cache.set(id, grouped.get(id) ?? null);
    listeners.get(id)?.forEach((fn) => fn());
  }
}

function schedule(id: string) {
  queue.add(id);
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => { void flush(); });
}

export function useFriendsBought(productId: string): FriendsBought | null {
  const [state, setState] = useState<FriendsBought | null>(() => cache.get(productId) ?? null);
  useEffect(() => {
    const read = () => setState(cache.get(productId) ?? null);
    read();
    if (cache.has(productId)) return;
    let set = listeners.get(productId);
    if (!set) {
      set = new Set();
      listeners.set(productId, set);
    }
    set.add(read);
    schedule(productId);
    return () => {
      set.delete(read);
      if (set.size === 0) listeners.delete(productId);
    };
  }, [productId]);
  return state;
}
