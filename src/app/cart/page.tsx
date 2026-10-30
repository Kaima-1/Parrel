"use client";

import { useEffect, useState } from "react";
import Navbar from "@/components/layout/Navbar";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function CartPage() {
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
    const items = JSON.parse(localStorage.getItem("cart") || "[]");
    setCartItems(items);
    // Select all items by default
    setSelectedItems(items.map((item: any) => item.cartItemId));
  }, []);

  const handleSelectItem = (cartItemId: string) => {
    setSelectedItems(prev => 
      prev.includes(cartItemId) 
        ? prev.filter(id => id !== cartItemId) 
        : [...prev, cartItemId]
    );
  };

  const handleSelectAll = () => {
    if (selectedItems.length === cartItems.length) {
      setSelectedItems([]);
    } else {
      setSelectedItems(cartItems.map(item => item.cartItemId));
    }
  };

  const removeItem = (cartItemId: string) => {
    const updated = cartItems.filter(item => item.cartItemId !== cartItemId);
    setCartItems(updated);
    setSelectedItems(selectedItems.filter(id => id !== cartItemId));
    localStorage.setItem("cart", JSON.stringify(updated));
  };

  const proceedToCheckout = () => {
    if (selectedItems.length === 0) return alert("Please select at least one item to checkout.");
    
    // Filter cart to only selected items
    const itemsToCheckout = cartItems.filter(item => selectedItems.includes(item.cartItemId));
    
    // Save selected items temporarily for the checkout page
    localStorage.setItem("checkout_items", JSON.stringify(itemsToCheckout));
    router.push("/checkout");
  };

  const isAllSelected = cartItems.length > 0 && selectedItems.length === cartItems.length;
  const selectedTotal = cartItems
    .filter(item => selectedItems.includes(item.cartItemId))
    .reduce((sum, item) => sum + (item.price * item.quantity), 0);

  if (!mounted) return null;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 p-4 md:p-8 max-w-4xl mx-auto w-full pb-32 md:pb-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-black">Shopping Cart</h1>
          {cartItems.length > 0 && (
            <button onClick={handleSelectAll} className="text-sm font-semibold text-blue-600 hover:underline">
              {isAllSelected ? "Deselect All" : "Select All"}
            </button>
          )}
        </div>
        
        {cartItems.length === 0 ? (
          <div className="bg-white dark:bg-[#16181C] p-8 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 text-center transition-colors">
            <div className="w-20 h-20 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
               <svg className="w-10 h-10 text-gray-400 dark:text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
            </div>
            <p className="text-gray-500 dark:text-gray-400 mb-6">Your cart is currently empty.</p>
            <Link href="/search" className="bg-black dark:bg-white text-white dark:text-black px-8 py-3 rounded-full font-semibold hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors inline-block">
              Continue Shopping
            </Link>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#16181C] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden transition-colors">
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {cartItems.map((item) => (
                <div key={item.cartItemId} className="p-4 flex items-center gap-4">
                  
                  {/* Checkbox */}
                  <button onClick={() => handleSelectItem(item.cartItemId)} className="shrink-0">
                    <div className={`w-6 h-6 rounded border flex items-center justify-center transition-colors ${selectedItems.includes(item.cartItemId) ? 'bg-black dark:bg-white border-black dark:border-white' : 'border-gray-300 dark:border-gray-600'}`}>
                      {selectedItems.includes(item.cartItemId) && <svg className="w-4 h-4 text-white dark:text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                    </div>
                  </button>

                  {/* Image Placeholder */}
                  <div className="w-16 h-16 bg-gray-200 dark:bg-gray-800 rounded-lg shrink-0"></div>
                  
                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold truncate">{item.title}</h3>
                    {item.variantName && <p className="text-sm text-gray-500 truncate">{item.variantName}</p>}
                    <p className="text-gray-500 dark:text-gray-400 text-xs mt-1">Qty: {item.quantity}</p>
                  </div>
                  
                  {/* Price & Remove */}
                  <div className="text-right shrink-0">
                    <p className="font-bold">₦{((item.price * item.quantity) / 100).toFixed(2)}</p>
                    <button onClick={() => removeItem(item.cartItemId)} className="text-red-500 text-xs hover:underline mt-1">Remove</button>
                  </div>
                </div>
              ))}
            </div>
            
            <div className="p-6 bg-gray-50 dark:bg-black/50 border-t border-gray-100 dark:border-gray-800">
              <div className="flex justify-between items-center mb-4">
                <span className="text-gray-600 dark:text-gray-400 font-medium">Selected Total ({selectedItems.length} items)</span>
                <span className="text-2xl font-black">₦{(selectedTotal / 100).toFixed(2)}</span>
              </div>
              <button 
                onClick={proceedToCheckout}
                disabled={selectedItems.length === 0}
                className="w-full bg-black dark:bg-white text-white dark:text-black py-3 rounded-xl font-bold hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors disabled:opacity-50"
              >
                Proceed to Checkout
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}