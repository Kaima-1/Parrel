"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CartItem,
  clearCart,
  formatPrice,
  getCart,
  getCartSubtotal,
  removeFromCart,
  subscribeToCart,
  updateCartQuantity,
} from "../../utils/cart";

const SHIPPING_FEE_KOBO = 150000; // ₦1,500 flat shipping

export default function CartPage() {
  const router = useRouter();
  const [items, setItems] = useState<CartItem[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setItems(getCart());

    const unsubscribe = subscribeToCart(() => {
      setItems(getCart());
    });

    return () => unsubscribe();
  }, []);

  if (!mounted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-sm text-gray-500">Loading cart...</p>
      </div>
    );
  }

  const subtotal = getCartSubtotal(items);
  const shippingTotal = items.length > 0 ? SHIPPING_FEE_KOBO : 0;
  const orderTotal = subtotal + shippingTotal;

  // Group items by store
  const storeGroups = items.reduce<Record<string, CartItem[]>>((acc, item) => {
    const key = item.storeName || "FashionApp Seller";
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-20 bg-white border-b border-gray-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="text-sm font-medium text-gray-600 hover:text-gray-900 flex items-center gap-1.5"
          >
            &larr; <span className="hidden sm:inline">Continue</span> Shopping
          </Link>
          <h1 className="text-base font-bold text-gray-900">Shopping Cart</h1>
          {items.length > 0 ? (
            <button
              onClick={() => clearCart()}
              className="text-xs font-semibold text-red-600 hover:text-red-700"
            >
              Clear all
            </button>
          ) : (
            <div className="w-12"></div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 flex-1 w-full">
        {items.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center max-w-lg mx-auto mt-6 shadow-sm">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Your cart is empty</h2>
            <p className="text-sm text-gray-500 mb-8 leading-relaxed">
              Looks like you haven't added anything to your cart yet. Explore our stores to find looks you love.
            </p>
            <Link
              href="/"
              className="inline-block bg-gray-900 text-white px-6 py-3 rounded-xl text-sm font-bold hover:bg-gray-800 transition-colors shadow-sm"
            >
              Start Shopping
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            {/* Left 2 Cols: Cart Items grouped by Seller */}
            <div className="lg:col-span-2 space-y-6">
              {Object.entries(storeGroups).map(([storeName, groupItems]) => (
                <div
                  key={storeName}
                  className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm"
                >
                  <div className="bg-gray-50 px-6 py-3.5 border-b border-gray-200 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-600">
                      Seller: <strong className="text-gray-900">{storeName}</strong>
                    </span>
                    <span className="text-[11px] text-gray-500">
                      Standard shipping applies
                    </span>
                  </div>

                  <div className="divide-y divide-gray-100 p-6 space-y-4">
                    {groupItems.map((item) => (
                      <div key={item.id} className="pt-4 first:pt-0 flex gap-4 items-start">
                        {/* Thumbnail placeholder */}
                        <div className="w-20 h-20 bg-gray-100 rounded-xl flex-shrink-0 flex items-center justify-center text-gray-400">
                          <svg className="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>

                        {/* Details */}
                        <div className="flex-1 min-w-0">
                          <Link
                            href={`/product/${item.id}`}
                            className="font-semibold text-gray-900 text-sm hover:text-blue-600 truncate block"
                          >
                            {item.title}
                          </Link>
                          <div className="text-sm font-bold text-gray-900 mt-1">
                            {formatPrice(item.price)}
                          </div>

                          <div className="mt-3 flex items-center justify-between">
                            {/* Quantity buttons */}
                            <div className="inline-flex items-center border border-gray-200 rounded-lg bg-gray-50">
                              <button
                                type="button"
                                onClick={() => updateCartQuantity(item.id, item.quantity - 1)}
                                className="px-2.5 py-1 text-gray-600 hover:text-gray-900 font-bold"
                              >
                                &minus;
                              </button>
                              <span className="px-3 py-1 text-xs font-bold text-gray-900 min-w-8 text-center">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQuantity(item.id, item.quantity + 1)}
                                className="px-2.5 py-1 text-gray-600 hover:text-gray-900 font-bold"
                              >
                                +
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeFromCart(item.id)}
                              className="text-xs font-medium text-red-600 hover:text-red-700"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Right Col: Order Summary */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm sticky top-24">
              <h2 className="text-base font-bold text-gray-900 mb-4 pb-3 border-b border-gray-100">
                Order Summary
              </h2>

              <div className="space-y-3 text-sm">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal</span>
                  <span className="font-semibold text-gray-900">{formatPrice(subtotal)}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Estimated Shipping</span>
                  <span className="font-semibold text-gray-900">{formatPrice(shippingTotal)}</span>
                </div>
                <div className="pt-3 border-t border-gray-100 flex justify-between text-base font-bold text-gray-900">
                  <span>Total</span>
                  <span className="text-lg">{formatPrice(orderTotal)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => router.push("/checkout")}
                className="mt-6 w-full py-3.5 px-4 bg-gray-900 text-white rounded-xl text-sm font-bold hover:bg-gray-800 transition-colors shadow-sm flex items-center justify-center gap-2"
              >
                Proceed to Checkout &rarr;
              </button>

              <p className="mt-4 text-center text-xs text-gray-400">
                Secure checkout &middot; Paystack payments
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
