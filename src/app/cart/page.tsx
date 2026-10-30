"use client";

import Navbar from "../../components/Navbar";

export default function CartPage() {
  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 text-gray-900">
      <Navbar />
      <main className="flex-1 p-4 md:p-8 max-w-4xl mx-auto w-full pb-24 md:pb-8">
        <h1 className="text-2xl font-bold mb-4">Your Cart</h1>
        <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-100 text-center">
          <p className="text-gray-500 mb-4">Your cart is currently empty.</p>
          <a href="/" className="bg-blue-600 text-white px-6 py-2 rounded-full font-medium hover:bg-blue-700">
            Continue Shopping
          </a>
        </div>
      </main>
    </div>
  );
}
