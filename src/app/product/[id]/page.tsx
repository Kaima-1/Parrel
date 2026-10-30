"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../../utils/supabase/client";
import {
  addToCart,
  formatPrice,
  getCart,
  getCartTotalCount,
  subscribeToCart,
} from "../../../utils/cart";

type Store = {
  id: string;
  name: string;
  handle: string;
};

type Product = {
  id: string;
  title: string;
  description: string | null;
  price: number;
  stock?: number;
  store_id?: string;
};

export default function ProductPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading product...</div>}>
      <ProductDetails />
    </Suspense>
  );
}

function ProductDetails() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [store, setStore] = useState<Store | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [addedMessage, setAddedMessage] = useState<string | null>(null);

  useEffect(() => {
    setCartCount(getCartTotalCount(getCart()));
    const unsubscribe = subscribeToCart(() => {
      setCartCount(getCartTotalCount(getCart()));
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!id) return;
    const supabase = createClient();

    const fetchProductAndStore = async () => {
      setLoading(true);
      setError(null);

      const { data: productData, error: productError } = await supabase
        .from("products")
        .select("id, title, description, price, stock, store_id")
        .eq("id", id)
        .single();

      if (productError || !productData) {
        setError(productError?.message || "Product not found");
        setLoading(false);
        return;
      }

      setProduct(productData);

      if (productData.store_id) {
        const { data: storeData } = await supabase
          .from("stores")
          .select("id, name, handle")
          .eq("id", productData.store_id)
          .single();

        if (storeData) {
          setStore(storeData);
        }
      }

      setLoading(false);
    };

    fetchProductAndStore();
  }, [id]);

  const handleAddToCart = () => {
    if (!product) return;
    addToCart(
      {
        id: product.id,
        title: product.title,
        description: product.description,
        price: product.price,
        storeId: store?.id,
        storeName: store?.name,
      },
      quantity
    );
    setAddedMessage(`Added ${quantity} item${quantity > 1 ? "s" : ""} to cart!`);
    setTimeout(() => setAddedMessage(null), 3000);
  };

  const handleBuyNow = () => {
    if (!product) return;
    addToCart(
      {
        id: product.id,
        title: product.title,
        description: product.description,
        price: product.price,
        storeId: store?.id,
        storeName: store?.name,
      },
      quantity
    );
    router.push("/checkout");
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-gray-500 text-sm">Loading product details...</p>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-6 text-center">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Product Not Found</h1>
        <p className="text-gray-600 mb-6">{error || "Could not load the requested product."}</p>
        <button
          onClick={() => router.back()}
          className="bg-gray-900 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-800"
        >
          &larr; Go Back
        </button>
      </div>
    );
  }

  const inStock = product.stock === undefined || product.stock > 0;
  const maxStock = product.stock ?? 99;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-20 bg-white border-b border-gray-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <button
            onClick={() => router.back()}
            className="text-sm font-medium text-gray-600 hover:text-gray-900 flex items-center gap-1.5"
          >
            &larr; Back
          </button>
          {store && (
            <Link
              href={`/store/${store.handle}`}
              className="text-xs font-semibold text-gray-500 hover:text-gray-900 truncate max-w-xs"
            >
              Store: <span className="text-gray-900">@{store.handle}</span>
            </Link>
          )}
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

      {/* Product Details Section */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 flex-1 w-full">
        <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm p-6 sm:p-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            {/* Product Image Placeholder */}
            <div className="aspect-square bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl flex flex-col items-center justify-center text-gray-400 p-8">
              <svg className="w-20 h-20 text-gray-300 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">Product Showcase</span>
            </div>

            {/* Product Info & Actions */}
            <div className="flex flex-col">
              {store && (
                <Link
                  href={`/store/${store.handle}`}
                  className="inline-block text-xs font-semibold text-blue-600 hover:text-blue-700 uppercase tracking-wider mb-2"
                >
                  {store.name} &middot; @{store.handle}
                </Link>
              )}

              <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight mb-3">
                {product.title}
              </h1>

              <div className="text-3xl font-black text-gray-900 mb-4">
                {formatPrice(product.price)}
              </div>

              {/* Stock Status */}
              <div className="mb-6">
                {inStock ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    In Stock {product.stock !== undefined && `(${product.stock} available)`}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 bg-red-50 px-3 py-1 rounded-full border border-red-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                    Out of Stock
                  </span>
                )}
              </div>

              {/* Description */}
              {product.description && (
                <div className="mb-8">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Description</h3>
                  <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                    {product.description}
                  </p>
                </div>
              )}

              {/* Quantity selector */}
              {inStock && (
                <div className="mb-6">
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                    Quantity
                  </label>
                  <div className="inline-flex items-center border border-gray-300 rounded-xl bg-white shadow-sm overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={quantity <= 1}
                      className="px-3.5 py-2 text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent"
                    >
                      &minus;
                    </button>
                    <span className="px-4 py-2 text-sm font-bold text-gray-900 min-w-10 text-center">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                      disabled={quantity >= maxStock}
                      className="px-3.5 py-2 text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              {/* Feedback toast */}
              {addedMessage && (
                <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium rounded-xl flex items-center justify-between">
                  <span>{addedMessage}</span>
                  <Link href="/cart" className="underline font-bold hover:text-emerald-950">
                    View Cart &rarr;
                  </Link>
                </div>
              )}

              {/* Action Buttons */}
              <div className="mt-auto flex flex-col sm:flex-row gap-3 pt-6 border-t border-gray-100">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={!inStock}
                  className="flex-1 py-3 px-6 rounded-xl border border-gray-900 text-gray-900 text-sm font-bold hover:bg-gray-50 transition-colors disabled:opacity-40 disabled:pointer-events-none"
                >
                  Add to Cart
                </button>
                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={!inStock}
                  className="flex-1 py-3 px-6 rounded-xl bg-gray-900 text-white text-sm font-bold hover:bg-gray-800 transition-colors disabled:opacity-40 disabled:pointer-events-none shadow-sm"
                >
                  Buy Now
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
