"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../../utils/supabase/client";
import { formatPrice, getCart, getCartTotalCount, subscribeToCart } from "../../../utils/cart";

type Store = {
  id: string;
  name: string;
  handle: string;
  description: string | null;
  owner_id: string;
  created_at: string;
};

type Product = {
  id: string;
  store_id: string;
  title: string;
  description: string | null;
  price: number;
  stock?: number;
  published?: boolean;
  created_at?: string;
};

export default function StorePage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading storefront...</div>}>
      <Storefront />
    </Suspense>
  );
}

function Storefront() {
  const { handle } = useParams<{ handle: string }>();
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    // Initial cart count & live subscription
    setCartCount(getCartTotalCount(getCart()));
    const unsubscribe = subscribeToCart(() => {
      setCartCount(getCartTotalCount(getCart()));
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!handle) return;
    const supabase = createClient();

    const fetchStoreAndProducts = async () => {
      setLoading(true);
      setError(null);

      // Clean handle (strip leading @ if present)
      const cleanHandle = handle.replace(/^@/, "").toLowerCase();

      // Fetch store by handle
      const { data: storeData, error: storeErr } = await supabase
        .from("stores")
        .select("*")
        .eq("handle", cleanHandle)
        .single();

      if (storeErr || !storeData) {
        setError(storeErr?.message || "Store not found");
        setLoading(false);
        return;
      }

      setStore(storeData);

      // Fetch products for this store
      const { data: productsData, error: productsErr } = await supabase
        .from("products")
        .select("*")
        .eq("store_id", storeData.id)
        .order("created_at", { ascending: false });

      if (productsErr) {
        console.error("Error fetching products:", productsErr);
      } else {
        setProducts(productsData || []);
      }

      setLoading(false);
    };

    fetchStoreAndProducts();
  }, [handle]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-gray-500 text-sm">Loading store @{handle}...</p>
      </div>
    );
  }

  if (error || !store) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-6 text-center">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Store Not Found</h1>
        <p className="text-gray-600 mb-6">We couldn't find a store with handle @{handle}.</p>
        <button
          onClick={() => router.push("/")}
          className="bg-gray-900 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-800"
        >
          &larr; Return Home
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-20 bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="text-sm font-medium text-gray-600 hover:text-gray-900 flex items-center gap-1.5"
          >
            &larr; <span className="hidden sm:inline">Back to</span> Home
          </Link>
          <div className="text-center">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Store</span>
            <h2 className="text-sm font-bold text-gray-900">@{store.handle}</h2>
          </div>
          <Link
            href="/cart"
            className="relative flex items-center gap-2 bg-gray-900 text-white px-4 py-2 rounded-full text-xs font-semibold hover:bg-gray-800 transition-colors"
          >
            <span>Cart</span>
            {cartCount > 0 && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </Link>
        </div>
      </header>

      {/* Store Header Banner */}
      <section className="bg-white border-b border-gray-200">
        <div className="h-40 bg-gradient-to-r from-gray-900 via-gray-800 to-blue-900"></div>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-8">
          <div className="relative -mt-14 sm:-mt-16 mb-4 flex items-end justify-between">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white p-1.5 shadow-md">
              <div className="w-full h-full rounded-xl bg-gray-900 text-white flex items-center justify-center text-3xl font-black uppercase">
                {store.name.charAt(0)}
              </div>
            </div>
            <div className="flex gap-2">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200">
                Verified Seller
              </span>
            </div>
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">{store.name}</h1>
            <p className="text-sm font-medium text-gray-500 mb-2">@{store.handle}</p>
            {store.description && (
              <p className="text-sm text-gray-700 max-w-2xl leading-relaxed">{store.description}</p>
            )}
            <div className="mt-4 flex items-center gap-6 text-xs text-gray-500">
              <span><strong>{products.length}</strong> {products.length === 1 ? "Product" : "Products"}</span>
              <span>Joined {new Date(store.created_at).toLocaleDateString(undefined, { month: "short", year: "numeric" })}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Catalog Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Products</h2>
            <p className="text-xs text-gray-500">Browse all items from {store.name}</p>
          </div>
        </div>

        {/* Product Grid */}
        {products.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
            <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
            </div>
            <h3 className="text-base font-semibold text-gray-900 mb-1">No products yet</h3>
            <p className="text-sm text-gray-500">This store hasn't listed any items for sale.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {products.map((product) => (
              /* Wrap product card in Next.js Link component */
              <Link
                key={product.id}
                href={`/product/${product.id}`}
                className="group flex flex-col bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md hover:border-gray-300 transition-all"
              >
                {/* Product Image / Placeholder */}
                <div className="aspect-square bg-gradient-to-br from-gray-100 to-gray-200 relative overflow-hidden flex items-center justify-center text-gray-400 group-hover:scale-[1.02] transition-transform duration-300">
                  <svg className="w-12 h-12 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  {product.stock !== undefined && product.stock <= 0 && (
                    <span className="absolute top-3 left-3 bg-red-600 text-white text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded">
                      Out of Stock
                    </span>
                  )}
                </div>

                {/* Product Card Details */}
                <div className="p-4 flex flex-col flex-1">
                  <h3 className="font-semibold text-gray-900 group-hover:text-blue-600 transition-colors line-clamp-1">
                    {product.title}
                  </h3>
                  {product.description && (
                    <p className="mt-1 text-xs text-gray-500 line-clamp-2 leading-relaxed">
                      {product.description}
                    </p>
                  )}
                  <div className="mt-auto pt-3 flex items-center justify-between border-t border-gray-100">
                    <span className="text-base font-bold text-gray-900">
                      {formatPrice(product.price)}
                    </span>
                    <span className="text-xs font-medium text-blue-600 group-hover:translate-x-0.5 transition-transform">
                      View details &rarr;
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
