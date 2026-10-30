"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import { useRouter } from "next/navigation";

export default function CheckoutPage() {
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    setMounted(true);
    const items = JSON.parse(localStorage.getItem("cart") || "[]");
    if (items.length === 0) {
      router.push("/cart");
    } else {
      setCartItems(items);
    }
  }, [router]);

  const total = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cartItems.length === 0) return;
    setLoading(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push("/login");
      return;
    }

    const generatedRef = `ORD-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    const { data: orderData, error: orderError } = await supabase.from("orders").insert({
      buyer_id: user.id,
      reference: generatedRef,
      total: total,
      status: "paid", 
      shipping_address: address,
      phone: phone,
    }).select().single();

    if (orderError || !orderData) {
      console.error("Order Error:", orderError);
      alert(`Failed to place order: ${orderError?.message || 'Unknown error'}`);
      setLoading(false);
      return;
    }

    // Use `unit_price` instead of `price`
    const orderItems = cartItems.map(item => ({
      order_id: orderData.id,
      product_id: item.id,
      quantity: item.quantity,
      unit_price: item.price 
    }));

    const { error: itemsError } = await supabase.from("order_items").insert(orderItems);

    if (itemsError) {
      console.error("Order Items Error:", itemsError);
      alert(`Order placed, but failed to save items: ${itemsError.message}`);
      setLoading(false);
      return;
    }

    localStorage.removeItem("cart");
    router.push(`/checkout/success?orderId=${orderData.id}`);
  };

  if (!mounted) return null;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 p-4 md:p-8 max-w-4xl mx-auto w-full pb-24 md:pb-8">
        <h1 className="text-2xl font-bold mb-6">Checkout</h1>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-white dark:bg-[#16181C] p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800">
            <h2 className="text-lg font-bold mb-4">Delivery Details</h2>
            <form onSubmit={handlePlaceOrder} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Full Name</label>
                <input type="text" value={name} onChange={e => setName(e.target.value)} required className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Phone Number</label>
                <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} required className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Shipping Address</label>
                <textarea value={address} onChange={e => setAddress(e.target.value)} required rows={3} className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none resize-none" placeholder="Street, City, State" />
              </div>
              
              <button type="submit" disabled={loading} className="w-full mt-6 bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 disabled:opacity-50 transition-colors">
                {loading ? "Processing Payment..." : `Pay ₦${(total / 100).toLocaleString()}`}
              </button>
            </form>
          </div>

          <div className="bg-white dark:bg-[#16181C] p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 h-fit">
            <h2 className="text-lg font-bold mb-4">Order Summary</h2>
            <div className="space-y-4 mb-4">
              {cartItems.map((item) => (
                <div key={item.cartItemId} className="flex justify-between text-sm">
                  <div>
                    <p className="font-semibold">{item.title}</p>
                    {item.variantName && <p className="text-gray-500 text-xs">{item.variantName}</p>}
                    <p className="text-gray-500 text-xs">Qty: {item.quantity}</p>
                  </div>
                  <p className="font-medium">₦{((item.price * item.quantity) / 100).toFixed(2)}</p>
                </div>
              ))}
            </div>
            <div className="border-t border-gray-100 dark:border-gray-800 pt-4 flex justify-between items-center">
              <span className="font-bold">Total</span>
              <span className="font-black text-xl text-blue-600 dark:text-blue-400">₦{(total / 100).toFixed(2)}</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}