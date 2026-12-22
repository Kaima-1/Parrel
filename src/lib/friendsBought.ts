"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { onFollowChange } from "@/lib/social";

export interface FriendBuyer {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  group: "friend" | "other";
  shared_count: number;
}

export interface FriendsBought {
  buyers: FriendBuyer[];
}

/** The menu's Community row and avatar stack only count mutual friends, never friends-of-friends. */
export function friendBuyers(buyers?: FriendBuyer[] | null): FriendBuyer[] {
  return (buyers ?? []).filter((buyer) => buyer.group === "friend");
}

export interface FriendsBoughtRow {
  product_id: string;
  buyer_id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  buyer_group: "friend" | "other";
  shared_count: number;
}

/** Rows come friend-first, newest purchase first, for mutual friends and eligible friends-of-friends only. */
export function groupFriendsBought(ids: string[], rows: FriendsBoughtRow[]): Map<string, FriendsBought> {
  const wanted = new Set(ids);
  const out = new Map<string, FriendsBought>();
  for (const r of rows) {
    if (!wanted.has(r.product_id) || !r.buyer_id || !r.username) continue;
    const entry = out.get(r.product_id) ?? { buyers: [] };
    if (!entry.buyers.some((b) => b.id === r.buyer_id)) {
      entry.buyers.push({ id: r.buyer_id, username: r.username, display_name: r.display_name, avatar_url: r.avatar_url, group: r.buyer_group, shared_count: Number(r.shared_count) || 0 });
    }
    out.set(r.product_id, entry);
  }
  return out;
}

// Cards ask for their product in the same render pass; one batched RPC answers them all and caches for the session.
// Every mounted card refreshes in the background (and again when its menu opens), so cached cards stay current.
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
    if (error || !Array.isArray(data)) return; // Failed lookups are retried, never cached as "no buyers".
    rows = data as FriendsBoughtRow[];
  } catch {
    // A failed lookup hides the community row for now; the next mount or open retries it.
    return;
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

/** Refreshes every loaded or waiting product card after the viewer's follows change. */
export function refreshFriendsBought() {
  for (const id of new Set([...cache.keys(), ...listeners.keys()])) schedule(id);
}

onFollowChange(refreshFriendsBought);

export function useFriendsBought(productId: string, refresh = false): FriendsBought | null {
  const [state, setState] = useState<FriendsBought | null>(() => cache.get(productId) ?? null);
  useEffect(() => {
    const read = () => setState(cache.get(productId) ?? null);
    read();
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
  useEffect(() => {
    if (refresh) schedule(productId);
  }, [refresh, productId]);
  return state;
}
