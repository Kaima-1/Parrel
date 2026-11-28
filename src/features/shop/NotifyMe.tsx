"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** "Tell me when it is back" for a product that is out of stock. One tap turns the alert on or off. */
export default function NotifyMe({ productId, me }: { productId: string; me: any }) {
  const router = useRouter();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!me) return;
    createClient().from("stock_alerts").select("product_id").eq("product_id", productId).eq("user_id", me.id).maybeSingle().then(({ data }) => setOn(!!data));
  }, [me, productId]);

  const toggle = async () => {
    if (!me) return router.push(`/login?next=${encodeURIComponent(`/product/${productId}`)}`);
    setBusy(true);
    const supabase = createClient();
    const { error } = on
      ? await supabase.from("stock_alerts").delete().eq("product_id", productId).eq("user_id", me.id)
      : await supabase.from("stock_alerts").insert({ product_id: productId, user_id: me.id });
    setBusy(false);
    if (error) return setNote("Could not update this. Please try again.");
    setOn(!on);
    setNote(on ? "" : "We will tell you when it is back.");
  };

  return (
    <div className="mt-3">
      <button onClick={toggle} disabled={busy} className={`h-11 px-5 rounded-full text-sm font-bold border-2 transition-colors disabled:opacity-50 ${on ? "bg-[var(--accent)] border-[var(--accent)] text-white" : "border-gray-300 dark:border-gray-700"}`}>
        {on ? "Alert on, tap to turn off" : "Notify me when it is back"}
      </button>
      {note && <p className="text-xs text-gray-500 mt-1.5">{note}</p>}
    </div>
  );
}
