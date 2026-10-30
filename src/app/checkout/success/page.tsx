"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { formatPrice } from "../../../utils/cart";

type OrderReceipt = {
  orderId: string;
  items: Array<{
    id: string;
    title: string;
    price: number;
    quantity: number;
    storeName?: string;
  }>;
  subtotal: number;
  shippingFee: number;
  total: number;
  customer: {
    fullName: string;
    email: string;
    phone: string;
    address: string;
  };
  paymentMethod: string;
  date: string;
};

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading order receipt...</div>}>
      <ReceiptDetails />
    </Suspense>
  );
}

function ReceiptDetails() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("order_id");
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);

  useEffect(() => {
    if (!orderId) return;
    try {
      const stored = window.sessionStorage.getItem(`order_${orderId}`);
      if (stored) {
        setReceipt(JSON.parse(stored));
      }
    } catch (e) {
      console.error("Could not load receipt from storage", e);
    }
  }, [orderId]);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 py-12 px-4 sm:px-6 flex flex-col items-center justify-center">
      <div className="max-w-xl w-full bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden p-8 sm:p-10">
        {/* Success Icon */}
        <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <div className="text-center mb-8">
          <span className="inline-block text-xs font-bold uppercase tracking-widest text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full mb-2">
            Payment Confirmed
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">Thank you for your order!</h1>
          <p className="mt-2 text-sm text-gray-500">
            A confirmation receipt will be sent to your email.
          </p>
          {orderId && (
            <p className="mt-3 text-xs font-mono font-bold text-gray-600 bg-gray-100 py-1.5 px-3 rounded-lg inline-block">
              Order Ref: {orderId}
            </p>
          )}
        </div>

        {receipt ? (
          <div className="space-y-6 border-t border-gray-100 pt-6">
            {/* Delivery Details */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                Shipping Details
              </h3>
              <p className="text-sm font-semibold text-gray-900">{receipt.customer.fullName}</p>
              <p className="text-xs text-gray-600 leading-relaxed">{receipt.customer.address}</p>
              <p className="text-xs text-gray-500 mt-1">{receipt.customer.phone} &middot; {receipt.customer.email}</p>
            </div>

            {/* Items */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                Purchased Items ({receipt.items.length})
              </h3>
              <div className="divide-y divide-gray-100 border rounded-xl p-3 bg-gray-50">
                {receipt.items.map((item) => (
                  <div key={item.id} className="py-2 first:pt-0 last:pb-0 flex justify-between items-center text-xs">
                    <div>
                      <p className="font-semibold text-gray-900">{item.title}</p>
                      <p className="text-gray-500">Qty: {item.quantity}</p>
                    </div>
                    <span className="font-bold text-gray-900">
                      {formatPrice(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Total */}
            <div className="pt-2 border-t border-gray-100 flex justify-between items-center text-sm font-bold text-gray-900">
              <span>Amount Paid</span>
              <span className="text-lg text-emerald-600">{formatPrice(receipt.total)}</span>
            </div>
          </div>
        ) : (
          <div className="py-4 text-center text-sm text-gray-500">
            Your order has been recorded and will be delivered shortly.
          </div>
        )}

        {/* Action Button */}
        <div className="mt-8 pt-6 border-t border-gray-100 flex flex-col gap-3">
          <Link
            href="/"
            className="w-full py-3.5 px-4 bg-gray-900 text-white rounded-xl text-sm font-bold text-center hover:bg-gray-800 transition-colors shadow-sm"
          >
            Continue Shopping &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}
