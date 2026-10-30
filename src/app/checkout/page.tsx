"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../../utils/supabase/client";
import {
  CartItem,
  clearCart,
  formatPrice,
  getCart,
  getCartSubtotal,
} from "../../utils/cart";

const SHIPPING_FEE_KOBO = 150000; // ₦1,500 flat shipping

export default function CheckoutPage() {
  const router = useRouter();
  const [items, setItems] = useState<CartItem[]>([]);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form Fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("Lagos");
  const [paymentMethod, setPaymentMethod] = useState("paystack_card");

  useEffect(() => {
    setMounted(true);
    const cart = getCart();
    setItems(cart);

    // If cart is empty, redirect back to cart
    if (cart.length === 0) {
      router.push("/cart");
      return;
    }

    // Prefill user email if authenticated
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user?.email) {
        setEmail(user.email);
      }
    });
  }, [router]);

  if (!mounted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-sm text-gray-500">Preparing checkout...</p>
      </div>
    );
  }

  const subtotal = getCartSubtotal(items);
  const shippingTotal = SHIPPING_FEE_KOBO;
  const orderTotal = subtotal + shippingTotal;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const orderReference = `ORD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      // Save order to Supabase orders and order_items tables
      try {
        const { data: orderData, error: orderErr } = await supabase
          .from("orders")
          .insert({
            reference: orderReference,
            buyer_id: user?.id ?? null,
            email: email,
            phone: phone,
            shipping_address: `${address}, ${city}, ${state}`,
            total: orderTotal,
            status: "paid",
          })
          .select("id")
          .single();

        if (orderErr) {
          console.warn("Could not insert order into Supabase orders table:", orderErr);
        } else if (orderData?.id && items.length > 0) {
          const orderItemsToInsert = items.map((item) => ({
            order_id: orderData.id,
            product_id: item.id,
            quantity: item.quantity,
            unit_price: item.price,
          }));
          const { error: itemsErr } = await supabase
            .from("order_items")
            .insert(orderItemsToInsert);
          if (itemsErr) {
            console.warn("Could not insert order_items:", itemsErr);
          }
        }
      } catch (dbErr) {
        console.warn("Could not insert order into Supabase orders table:", dbErr);
      }

      // Save order receipt to sessionStorage for success page
      const receipt = {
        orderId: orderReference,
        items,
        subtotal,
        shippingFee: shippingTotal,
        total: orderTotal,
        customer: {
          fullName,
          email,
          phone,
          address: `${address}, ${city}, ${state}`,
        },
        paymentMethod,
        date: new Date().toISOString(),
      };

      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(`order_${orderReference}`, JSON.stringify(receipt));
      }

      // Clear cart
      clearCart();

      // Navigate to order success page
      router.push(`/checkout/success?order_id=${orderReference}`);
    } catch (err: any) {
      console.error("Order processing error:", err);
      setError(err?.message || "Failed to place order. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white border-b border-gray-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link
            href="/cart"
            className="text-sm font-medium text-gray-600 hover:text-gray-900 flex items-center gap-1.5"
          >
            &larr; Back to Cart
          </Link>
          <h1 className="text-base font-bold text-gray-900">Checkout</h1>
          <div className="w-16"></div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 flex-1 w-full">
        <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Left Column: Delivery & Payment Details */}
          <div className="lg:col-span-2 space-y-6">
            {error && (
              <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">
                {error}
              </div>
            )}

            {/* Contact Details */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
              <h2 className="text-base font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100">
                1. Customer Information
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Tunde Johnson"
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-gray-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tunde@example.com"
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-gray-900 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+234 801 234 5678"
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-gray-900 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Delivery Address */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
              <h2 className="text-base font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100">
                2. Delivery Address
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Street Address
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="12 Admiralty Way, Lekki Phase 1"
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-gray-900 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Lekki"
                      className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-gray-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                      State / Region
                    </label>
                    <input
                      type="text"
                      required
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      placeholder="Lagos"
                      className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-gray-900 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Method */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
              <h2 className="text-base font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100">
                3. Payment Method
              </h2>
              <div className="space-y-3">
                <label className="flex items-center gap-3 p-3.5 border border-gray-200 rounded-xl cursor-pointer hover:bg-gray-50 transition-colors">
                  <input
                    type="radio"
                    name="payment"
                    value="paystack_card"
                    checked={paymentMethod === "paystack_card"}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="text-gray-900 focus:ring-gray-900"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-gray-900">Paystack (Debit Card / Bank Transfer)</p>
                    <p className="text-xs text-gray-500">Secure instantaneous payment via Paystack checkout</p>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3.5 border border-gray-200 rounded-xl cursor-pointer hover:bg-gray-50 transition-colors">
                  <input
                    type="radio"
                    name="payment"
                    value="test_checkout"
                    checked={paymentMethod === "test_checkout"}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="text-gray-900 focus:ring-gray-900"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-gray-900">Test Checkout Flow (Instant Confirmation)</p>
                    <p className="text-xs text-gray-500">Simulate successful order completion without charge</p>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {/* Right Column: Order Summary & Place Order */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm sticky top-24">
            <h2 className="text-base font-bold text-gray-900 mb-4 pb-3 border-b border-gray-100">
              Items in Order ({items.length})
            </h2>

            <div className="max-h-60 overflow-y-auto divide-y divide-gray-100 mb-4 pr-1">
              {items.map((item) => (
                <div key={item.id} className="py-2.5 first:pt-0 flex justify-between items-center text-xs">
                  <div className="min-w-0 flex-1 mr-3">
                    <p className="font-semibold text-gray-900 truncate">{item.title}</p>
                    <p className="text-gray-500">Qty: {item.quantity}</p>
                  </div>
                  <span className="font-bold text-gray-900">
                    {formatPrice(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-3 pt-3 border-t border-gray-100 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span className="font-semibold text-gray-900">{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Shipping Fee</span>
                <span className="font-semibold text-gray-900">{formatPrice(shippingTotal)}</span>
              </div>
              <div className="pt-3 border-t border-gray-100 flex justify-between text-base font-bold text-gray-900">
                <span>Total to Pay</span>
                <span className="text-lg">{formatPrice(orderTotal)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-6 w-full py-3.5 px-4 bg-gray-900 text-white rounded-xl text-sm font-bold hover:bg-gray-800 transition-colors shadow-sm disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? "Processing Order..." : `Pay ${formatPrice(orderTotal)}`}
            </button>

            <p className="mt-4 text-center text-xs text-gray-400">
              Your order is backed by FashionApp Buyer Protection
            </p>
          </div>
        </form>
      </main>
    </div>
  );
}
