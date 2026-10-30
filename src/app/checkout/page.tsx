"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import { useRouter } from "next/navigation";

export default function CheckoutPage() {
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  
  // Form State
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  
  // Delivery Zones
  const [zones, setZones] = useState<any[]>([]);
  const [selectedZone, setSelectedZone] = useState<any>(null);

  // Discounts
  const [discountCode, setDiscountCode] = useState("");
  const [appliedDiscount, setAppliedDiscount] = useState<any>(null);
  const [discountError, setDiscountError] = useState("");
  const [discountLoading, setDiscountLoading] = useState(false);

  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    setMounted(true);
    // Read the temporary checkout_items, fallback to cart if direct navigation
    const items = JSON.parse(localStorage.getItem("checkout_items") || localStorage.getItem("cart") || "[]");
    
    if (items.length === 0) {
      router.push("/cart");
    } else {
      setCartItems(items);
      fetchZones(items[0].id);
    }
  }, [router]);

  const fetchZones = async (productId: string) => {
    const { data: product } = await supabase.from("products").select("store_id").eq("id", productId).single();
    if (product) {
      const { data: zonesData } = await supabase.from("delivery_zones").select("*").eq("store_id", product.store_id);
      if (zonesData && zonesData.length > 0) {
        setZones(zonesData);
        setSelectedZone(zonesData[0]);
      }
    }
  };

  const applyDiscount = async () => {
    if (!discountCode) return;
    setDiscountLoading(true);
    setDiscountError("");
    
    const { data: product } = await supabase.from("products").select("store_id").eq("id", cartItems[0].id).single();
    
    const { data } = await supabase.from("discounts")
      .select("*")
      .eq("store_id", product?.store_id)
      .eq("code", discountCode.toUpperCase())
      .eq("is_active", true)
      .single();

    if (data) {
      setAppliedDiscount(data);
      setDiscountError("");
    } else {
      setAppliedDiscount(null);
      setDiscountError("Invalid code.");
    }
    setDiscountLoading(false);
  };

  const subtotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const shippingFee = selectedZone ? selectedZone.fee : 0;
  
  let discountAmount = 0;
  if (appliedDiscount) {
    if (appliedDiscount.discount_type === "percentage") {
      discountAmount = Math.round(subtotal * (appliedDiscount.value / 100));
    } else {
      discountAmount = appliedDiscount.value;
    }
  }

  const total = subtotal + shippingFee - discountAmount;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cartItems.length === 0) return;
    setLoading(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push("/login");

    const generatedRef = `ORD-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    const { data: orderData, error: orderError } = await supabase.from("orders").insert({
      buyer_id: user.id,
      reference: generatedRef,
      total: total,
      status: "paid", 
      shipping_address: address,
      phone: phone,
      shipping_fee: shippingFee,
      delivery_zone: selectedZone ? selectedZone.name : null,
      discount_amount: discountAmount
    }).select().single();

    if (orderError || !orderData) {
      alert(`Failed: ${orderError?.message}`);
      setLoading(false);
      return;
    }

    const orderItems = cartItems.map(item => ({
      order_id: orderData.id,
      product_id: item.id,
      quantity: item.quantity,
      unit_price: item.price 
    }));

    const { error: itemsError } = await supabase.from("order_items").insert(orderItems);

    if (itemsError) {
      alert(`Failed items: ${itemsError.message}`);
      setLoading(false);
      return;
    }

    // --- CLEANUP: Remove only the ordered items from the main cart ---
    const mainCart = JSON.parse(localStorage.getItem("cart") || "[]");
    const remainingCart = mainCart.filter((item: any) => !cartItems.find((i: any) => i.cartItemId === item.cartItemId));
    
    localStorage.setItem("cart", JSON.stringify(remainingCart));
    localStorage.removeItem("checkout_items");

    router.push(`/checkout/success?orderId=${orderData.id}`);
  };

  if (!mounted) return null;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      
      <main className="flex-1 p-4 md:p-8 max-w-5xl mx-auto w-full pb-32 md:pb-8">
        <h1 className="text-2xl font-black mb-6">Checkout</h1>
        
        <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
          
          <div className="space-y-6">
            <div className="bg-white dark:bg-[#16181C] p-5 md:p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
              <h2 className="text-lg font-bold mb-4">Delivery Details</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Full Name</label>
                  <input type="text" value={name} onChange={e => setName(e.target.value)} required className="w-full bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-black dark:focus:ring-white outline-none transition-all" placeholder="John Doe" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Phone Number</label>
                  <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} required className="w-full bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-black dark:focus:ring-white outline-none transition-all" placeholder="080..." />
                </div>
                {zones.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Delivery Zone</label>
                    <select 
                      value={selectedZone?.id} 
                      onChange={(e) => setSelectedZone(zones.find(z => z.id === e.target.value))}
                      className="w-full bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-black dark:focus:ring-white outline-none transition-all appearance-none"
                    >
                      {zones.map(z => (
                        <option key={z.id} value={z.id}>{z.name} - ₦{(z.fee / 100).toFixed(2)}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Shipping Address</label>
                  <textarea value={address} onChange={e => setAddress(e.target.value)} required rows={2} className="w-full bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-black dark:focus:ring-white outline-none transition-all resize-none" placeholder="Street, City, State" />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white dark:bg-[#16181C] p-5 md:p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
              <h2 className="text-lg font-bold mb-4">Order Summary</h2>
              
              <div className="space-y-3 mb-6">
                {cartItems.map((item) => (
                  <div key={item.cartItemId} className="flex justify-between text-sm">
                    <div>
                      <p className="font-semibold text-gray-900 dark:text-white">{item.title}</p>
                      {item.variantName && <p className="text-gray-500 text-xs">{item.variantName}</p>}
                      <p className="text-gray-500 text-xs">Qty: {item.quantity}</p>
                    </div>
                    <p className="font-medium">₦{((item.price * item.quantity) / 100).toFixed(2)}</p>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-gray-100 dark:border-gray-800">
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    placeholder="Discount Code" 
                    value={discountCode}
                    onChange={e => setDiscountCode(e.target.value)}
                    className="flex-1 bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm uppercase outline-none focus:ring-2 focus:ring-black dark:focus:ring-white transition-all"
                  />
                  <button type="button" onClick={applyDiscount} disabled={discountLoading} className="bg-black dark:bg-white text-white dark:text-black px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors shrink-0">
                    Apply
                  </button>
                </div>
                {discountError && <p className="text-red-500 text-xs mt-2 font-medium">{discountError}</p>}
                {appliedDiscount && <p className="text-green-500 text-xs mt-2 font-bold">Code {appliedDiscount.code} Applied!</p>}
              </div>

              <div className="space-y-2 text-sm border-t border-gray-100 dark:border-gray-800 mt-4 pt-4">
                <div className="flex justify-between text-gray-500">
                  <span>Subtotal</span>
                  <span>₦{(subtotal / 100).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>Shipping</span>
                  <span>₦{(shippingFee / 100).toFixed(2)}</span>
                </div>
                {appliedDiscount && (
                  <div className="flex justify-between text-green-500 font-medium">
                    <span>Discount</span>
                    <span>-₦{(discountAmount / 100).toFixed(2)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="hidden md:block md:col-span-2">
             <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold hover:bg-blue-700 disabled:opacity-50 transition-colors text-lg">
               {loading ? "Processing Payment..." : `Pay ₦${(total / 100).toLocaleString()}`}
             </button>
          </div>
        </form>
      </main>

      {/* Mobile Sticky Footer */}
      <div className="md:hidden fixed bottom-[60px] left-0 right-0 bg-white dark:bg-[#16181C] border-t border-gray-200 dark:border-gray-800 p-4 z-40 pb-safe shadow-[0_-5px_10px_rgba(0,0,0,0.05)]">
        <div className="flex justify-between items-center mb-3">
          <span className="text-gray-500 font-medium">Total</span>
          <span className="font-black text-xl text-blue-600 dark:text-blue-400">₦{(total / 100).toFixed(2)}</span>
        </div>
        <button onClick={handlePlaceOrder} disabled={loading} className="w-full bg-black dark:bg-white text-white dark:text-black py-3.5 rounded-xl font-bold disabled:opacity-50 transition-colors">
          {loading ? "Processing..." : `Pay Now`}
        </button>
      </div>
    </div>
  );
}