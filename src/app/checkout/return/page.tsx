"use client";
import Navbar from "@/components/layout/Navbar";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Paystack sends the buyer back here. This page does not decide whether the payment worked: it waits for the webhook
// to mark the payment paid in the database, and only then shows success.
function ReturnContent() {
  const ref = useSearchParams().get("ref") || "";
  const supabase = createClient();
  const [status, setStatus] = useState<"waiting" | "paid" | "failed" | "slow">("waiting");
  const [first, setFirst] = useState<string | null>(null);
  const tries = useRef(0);

  useEffect(() => {
    if (!ref) return;
    let stop = false;
    const tick = async () => {
      if (stop) return;
      tries.current += 1;
      const { data } = await supabase.from("payments").select("status").eq("reference", ref).maybeSingle();
      if (data?.status === "paid") {
        const { data: orders } = await supabase.from("orders").select("id").eq("checkout_ref", ref).limit(1);
        setFirst(orders?.[0]?.id ?? null);
        return setStatus("paid");
      }
      if (data && ["failed", "abandoned", "amount_mismatch"].includes(data.status)) return setStatus("failed");
      if (tries.current >= 20) return setStatus("slow");
      setTimeout(tick, 2000);
    };
    tick();
    return () => { stop = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref]);

  const box = "bg-white dark:bg-[#16181C] p-8 md:p-12 rounded-3xl border border-gray-200 dark:border-gray-800 max-w-lg w-full text-center";
  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100">
      <Navbar />
      <main className="flex-1 p-4 md:p-8 pb-24 md:pb-8 flex items-center justify-center">
        {status === "waiting" && (
          <div className={box}>
            <div className="w-12 h-12 mx-auto mb-5 rounded-full border-4 border-gray-200 dark:border-gray-700 border-t-blue-500 animate-spin" />
            <h1 className="text-2xl font-black mb-2">Confirming your payment</h1>
            <p className="text-gray-500">This usually takes a few seconds. Please do not close this page.</p>
          </div>
        )}
        {status === "paid" && (
          <div className={box}>
            <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-5"><svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg></div>
            <h1 className="text-2xl font-black mb-2">Payment received</h1>
            <p className="text-gray-500 mb-6">Your order is confirmed and the seller has been told.</p>
            <Link href={first ? `/orders/${first}` : "/orders"} className="flex items-center justify-center h-12 rounded-full bg-black dark:bg-white text-white dark:text-black font-semibold">Track my order</Link>
          </div>
        )}
        {status === "failed" && (
          <div className={box}>
            <h1 className="text-2xl font-black mb-2">Payment did not go through</h1>
            <p className="text-gray-500 mb-6">No money was taken for this payment. Your order is held for 30 minutes, so you can try again from My orders.</p>
            <Link href="/orders" className="flex items-center justify-center h-12 rounded-full bg-black dark:bg-white text-white dark:text-black font-semibold">Go to My orders</Link>
          </div>
        )}
        {status === "slow" && (
          <div className={box}>
            <h1 className="text-2xl font-black mb-2">Still waiting for the bank</h1>
            <p className="text-gray-500 mb-6">We have not heard back yet. If you were charged, your order will update by itself. You can check My orders in a few minutes.</p>
            <Link href="/orders" className="flex items-center justify-center h-12 rounded-full bg-black dark:bg-white text-white dark:text-black font-semibold">Go to My orders</Link>
          </div>
        )}
      </main>
    </div>
  );
}

export default function CheckoutReturnPage() {
  return <Suspense fallback={null}><ReturnContent /></Suspense>;
}
