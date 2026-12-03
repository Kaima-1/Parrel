import type { SupabaseClient } from "@supabase/supabase-js";

/** Counts one visit to a profile, store or product. One count per person per day, never your own, and it never gets in the way of the page. */
export function trackView(supabase: SupabaseClient, kind: "profile" | "store" | "product", id: string | null | undefined) {
  if (!id || typeof window === "undefined") return;
  try {
    const mark = `pv:${kind}:${id}`;
    if (sessionStorage.getItem(mark)) return;
    sessionStorage.setItem(mark, "1");
    let key = localStorage.getItem("parrel_vk");
    if (!key) { key = crypto.randomUUID(); localStorage.setItem("parrel_vk", key); }
    supabase.rpc("track_view", { p_kind: kind, p_target: id, p_key: key }).then(() => {}, () => {});
  } catch { /* analytics must never break a page */ }
}
