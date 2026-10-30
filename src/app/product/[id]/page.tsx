"use client";

import { useEffect, useState } from "react";
import { createClient } from "../../../../utils/supabase/client";
import { useParams, useRouter } from "next/navigation";

export default function ProductPage() {
  const params = useParams();
  const id = params.id as string;
  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const fetchProduct = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setCurrentUser(user);

      const { data, error } = await supabase
        .from("products")
        .select(`
          *,
          stores (
            name,
            handle,
            owner_id
          )
        `)
        .eq("id", id)
        .single();

      if (data) setProduct(data);
      setLoading(false);
    };
    if (id) fetchProduct();
  }, [id, supabase]);

  if (loading) return <div className="p-8 text-center">Loading product...</div>;
  if (!product) return <div className="p-8 text-center">Product not found.</div>;

  const isMyProduct = currentUser?.id === product.stores?.owner_id;

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-2">
          
          <div className="bg-gray-200 h-96 md:h-full min-h-[400px]"></div>

          <div className="p-8 flex flex-col justify-center">
            <div className="mb-6">
              <p className="text-sm text-gray-500 mb-2">
                Sold by <a href={`/store/${product.stores?.handle}`} className="text-blue-600 font-medium hover:underline">{product.stores?.name}</a>
              </p>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">{product.title}</h1>
              <p className="text-2xl font-bold text-gray-900 mb-4">
                ₦{(product.price / 100).toFixed(2)}
              </p>
              <p className="text-gray-600 mb-6 whitespace-pre-wrap">{product.description || "No description provided."}</p>
              
              <div className="flex items-center gap-2 mb-6">
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${product.stock > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                  {product.stock > 0 ? `In Stock (${product.stock})` : "Out of Stock"}
                </span>
              </div>
            </div>

            <div className="space-y-3 mt-auto">
              <button 
                disabled={product.stock <= 0}
                className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                Add to Cart
              </button>

              {!isMyProduct && (
                <button 
                  onClick={() => router.push(`/chat?sellerId=${product.stores?.owner_id}`)}
                  className="w-full bg-white border-2 border-gray-900 text-gray-900 py-3 rounded-lg font-medium hover:bg-gray-50 transition-colors"
                >
                  Message Seller
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}