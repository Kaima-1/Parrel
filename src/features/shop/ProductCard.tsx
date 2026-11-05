"use client";

import Link from "next/link";
import ProductMenu from "@/features/shop/ProductMenu";
import ProductImage from "@/components/ui/ProductImage";
import Stars from "@/components/ui/Stars";
import { formatPrice } from "@/lib/format";

interface ProductCardProps {
  product: any;
  showStore?: boolean;
}

export default function ProductCard({ product, showStore = true }: ProductCardProps) {
  const onSale = product.compare_at_price && product.compare_at_price > product.price;
  const soldOut = product.stock !== undefined && product.stock <= 0 && !(product.product_variants?.length > 0);

  return (
    <div className="group relative flex flex-col bg-white dark:bg-[#16181C] rounded-2xl border border-gray-200 dark:border-gray-800 hover:shadow-lg transition-all">
      <Link href={`/product/${product.id}`} className="block overflow-hidden rounded-2xl">
        <div className="relative aspect-square bg-gray-100 dark:bg-gray-800 overflow-hidden">
          <ProductImage product={product} className="group-hover:scale-105 transition-transform duration-500" />
          {onSale && <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold">SALE</span>}
          {soldOut && <span className="absolute inset-x-0 bottom-0 py-1 bg-black/70 text-white text-xs font-semibold text-center">Sold out</span>}
        </div>
        <div className="p-3">
          <h3 className="font-semibold text-sm line-clamp-1">{product.title}</h3>
          {showStore && product.stores?.name && <p className="text-xs text-gray-500 line-clamp-1 mt-0.5">{product.stores.name}</p>}
          {product.rating_count > 0 && <div className="flex items-center gap-1 mt-1"><Stars value={Number(product.rating_avg)} size={12} /><span className="text-[11px] text-gray-500">({product.rating_count})</span></div>}
          <p className="mt-1 text-sm">
            <span className="font-bold">{formatPrice(product.price)}</span>
            {onSale && <span className="ml-2 text-xs text-gray-400 line-through">{formatPrice(product.compare_at_price)}</span>}
          </p>
        </div>
      </Link>
      <ProductMenu product={product} className="absolute top-2 right-2" />
    </div>
  );
}
