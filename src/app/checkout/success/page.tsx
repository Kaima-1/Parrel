"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { ListRowsSkeleton } from "@/components/ui/PageSkeletons";

import Navbar from "@/components/layout/Navbar";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { orderNumber } from "@/lib/orders";

function SuccessContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("orderId");
  const count = Number(searchParams.get("count") || 1);
  const supabase = createClient();
  const [order, setOrder] = useState<any>(null);

  useEffect(() => {
    if (!orderId) return;
    supabase.from("orders").select("id, reference").eq("id", orderId).maybeSingle().then(({ data }) => setOrder(data));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 p-4 md:p-8 w-full pb-24 md:pb-8 flex items-center justify-center">
        <div className="bg-white dark:bg-[#0B0B33] p-8 md:p-12 rounded-3xl shadow-sm border border-gray-200 dark:border-gray-800 max-w-lg w-full text-center">
          <div className="w-24 h-24 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-12 h-12 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
          </div>
          <h1 className="text-3xl font-black mb-2">Order confirmed</h1>
          <p className="text-gray-500 dark:text-gray-400 mb-8">Thank you for your purchase. {count > 1 ? `You placed ${count} orders, one for each store.` : "The seller has been told."}</p>

          {order && (
            <div className="bg-gray-50 dark:bg-black p-4 rounded-3xl mb-8 border border-gray-100 dark:border-gray-800">
              <p className="text-xs text-gray-500 uppercase tracking-wider font-bold mb-1">Order number</p>
              <p className="font-mono text-sm">{orderNumber(order)}</p>
            </div>
          )}

          <div className="space-y-3">
            <Link href={order ? `/orders/${order.id}` : "/orders"} className="flex items-center justify-center w-full h-12 bg-black dark:bg-white text-white dark:text-black rounded-full font-semibold hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors">Track my order</Link>
            <Link href="/orders" className="flex items-center justify-center w-full h-12 bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-full font-semibold hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">All my orders</Link>
            <Link href="/" className="block text-sm text-gray-500 pt-2">Continue shopping</Link>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<LoadingGate><div className="p-8"><ListRowsSkeleton rows={3} /></div></LoadingGate>}>
      <SuccessContent />
    </Suspense>
  );
}
