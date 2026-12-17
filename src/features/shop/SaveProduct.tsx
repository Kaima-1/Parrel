"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** A heart that saves a product for later. Saved products are listed on the Saved page, and a price drop sends a notice. */
export default function SaveProduct({ productId, me, compact = false }: { productId: string; me: any; compact?: boolean }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!me) return;
    createClient().from("product_saves").select("product_id").eq("product_id", productId).eq("user_id", me.id).maybeSingle().then(({ data }) => setSaved(!!data));
  }, [me, productId]);

  const toggle = async () => {
    if (!me) return router.push(`/login?next=${encodeURIComponent(`/product/${productId}`)}`);
    if (busy) return;
    setBusy(true);
    const next = !saved;
    setSaved(next);
    const supabase = createClient();
    const { error } = next
      ? await supabase.from("product_saves").insert({ product_id: productId, user_id: me.id })
      : await supabase.from("product_saves").delete().eq("product_id", productId).eq("user_id", me.id);
    if (error) setSaved(!next);
    setBusy(false);
  };

  return (
    <button type="button" onClick={toggle} onPointerDown={(e) => e.stopPropagation()} aria-pressed={saved} aria-label={saved ? "Remove from saved products" : "Save product"}
      className={compact ? "w-11 h-11 md:w-14 md:h-14 rounded-full border border-white/10 bg-black/75 text-white backdrop-blur flex items-center justify-center shrink-0 active:scale-95 transition-transform" : "w-11 h-11 rounded-full border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0A084B] flex items-center justify-center shrink-0"}>
      <svg className={`${compact ? "w-5 h-5 md:w-7 md:h-7" : "w-5 h-5"} ${saved ? "text-red-500 fill-current" : ""}`} fill={saved ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>
    </button>
  );
}
