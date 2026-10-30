"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useParams, useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";

export default function ProductPage() {
  const params = useParams();
  const id = params.id as string;
  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [addedToCart, setAddedToCart] = useState(false);
  
  // Variation states
  const [selectedVariant, setSelectedVariant] = useState<any>(null);
  const [displayPrice, setDisplayPrice] = useState(0);
  const [displayStock, setDisplayStock] = useState(0);

  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const fetchProduct = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setCurrentUser(user);

      const { data } = await supabase.from("products")
        .select(`*, stores (name, handle, owner_id), product_variants (*)`)
        .eq("id", id)
        .single();

      if (data) {
        setProduct(data);
        setDisplayPrice(data.price);
        setDisplayStock(data.stock);
        
        // If there are variants, default to the first one
        if (data.product_variants && data.product_variants.length > 0) {
          const firstVariant = data.product_variants[0];
          setSelectedVariant(firstVariant);
          setDisplayPrice(firstVariant.price || data.price);
          setDisplayStock(firstVariant.stock);
        }
      }
      setLoading(false);
    };
    if (id) fetchProduct();
  }, [id, supabase]);

  const handleVariantSelect = (variant: any) => {
    setSelectedVariant(variant);
    setDisplayPrice(variant.price || product.price);
    setDisplayStock(variant.stock);
  };

  const handleAddToCart = () => {
    if (!product) return;
    
    const existingCart = JSON.parse(localStorage.getItem("cart") || "[]");
    const cartItemId = selectedVariant ? `${product.id}-${selectedVariant.id}` : product.id;
    
    const existingItemIndex = existingCart.findIndex((item: any) => item.cartItemId === cartItemId);
    
    if (existingItemIndex > -1) {
      existingCart[existingItemIndex].quantity += 1;
    } else {
      existingCart.push({
        cartItemId: cartItemId,
        id: product.id,
        title: product.title,
        variantName: selectedVariant ? selectedVariant.name : null,
        price: displayPrice,
        quantity: 1
      });
    }
    
    localStorage.setItem("cart", JSON.stringify(existingCart));
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 2000);
  };

  if (loading) return <div className="p-8 text-center text-gray-500">Loading product...</div>;
  if (!product) return <div className="p-8 text-center text-gray-500">Product not found.</div>;

  const isMyProduct = currentUser?.id === product.stores?.owner_id;
  const hasVariants = product.product_variants && product.product_variants.length > 0;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 p-4 md:p-8 w-full pb-24 md:pb-8 flex items-center justify-center">
        <div className="max-w-4xl w-full bg-white dark:bg-[#16181C] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden transition-colors">
          <div className="grid grid-cols-1 md:grid-cols-2">
            
            <div className="bg-gray-200 dark:bg-gray-800 h-96 md:h-full min-h-[400px] transition-colors"></div>

            <div className="p-8 flex flex-col justify-center">
              <div className="mb-6">
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">
                  Sold by <a href={`/store/${product.stores?.handle}`} className="text-blue-600 dark:text-blue-400 font-medium hover:underline">{product.stores?.name}</a>
                </p>
                <h1 className="text-3xl font-bold mb-2">{product.title}</h1>
                <p className="text-2xl font-bold mb-4">₦{(displayPrice / 100).toFixed(2)}</p>
                <p className="text-gray-600 dark:text-gray-300 mb-6 whitespace-pre-wrap">{product.description || "No description provided."}</p>
                
                {hasVariants && (
                  <div className="mb-6">
                    <p className="text-sm font-semibold mb-3">Select Variant</p>
                    <div className="flex flex-wrap gap-2">
                      {product.product_variants.map((v: any) => (
                        <button
                          key={v.id}
                          onClick={() => handleVariantSelect(v)}
                          disabled={v.stock <= 0}
                          className={`px-4 py-2 rounded-xl text-sm font-medium border-2 transition-all ${
                            selectedVariant?.id === v.id 
                              ? 'border-black dark:border-white bg-gray-100 dark:bg-gray-800' 
                              : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                          } ${v.stock <= 0 ? 'opacity-50 cursor-not-allowed line-through' : ''}`}
                        >
                          {v.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 mb-6">
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${displayStock > 0 ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'}`}>
                    {displayStock > 0 ? `In Stock (${displayStock})` : "Out of Stock"}
                  </span>
                </div>
              </div>

              <div className="space-y-3 mt-auto">
                <button 
                  onClick={handleAddToCart}
                  disabled={displayStock <= 0} 
                  className={`w-full py-3 rounded-xl font-semibold transition-colors disabled:opacity-50 ${addedToCart ? 'bg-green-600 text-white' : 'bg-black dark:bg-white text-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200'}`}
                >
                  {addedToCart ? "Added to Cart!" : "Add to Cart"}
                </button>

                {!isMyProduct && (
                  <button onClick={() => router.push(`/chat?sellerId=${product.stores?.owner_id}`)} className="w-full bg-transparent border-2 border-gray-900 dark:border-white text-gray-900 dark:text-white py-3 rounded-xl font-semibold hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                    Message Seller
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}