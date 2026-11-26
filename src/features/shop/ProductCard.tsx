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

// One product tile. Rounded card, pill chips, same proportions on every screen: the photo is always 6:7 and the text block
// always reserves the same height, so a grid never ends up with cards of different sizes.
export default function ProductCard({ product, showStore = true }: ProductCardProps) {
  const onSale = product.compare_at_price && product.compare_at_price > product.price;
  const discount = onSale ? Math.round((1 - product.price / product.compare_at_price) * 100) : 0;
  const soldOut = product.stock !== undefined && product.stock <= 0 && !(product.product_variants?.length > 0);

  return (
    <div className="cv-auto group relative flex flex-col h-full bg-white dark:bg-[#0A084B] rounded-3xl border border-gray-200 dark:border-gray-800 overflow-hidden md:hover:shadow-lg transition-shadow">
      <Link href={`/product/${product.id}`} className="flex flex-col flex-1 min-w-0">
        <div className="relative aspect-[6/7] bg-gray-100 dark:bg-gray-800 overflow-hidden">
          <ProductImage product={product} className="md:group-hover:scale-105 transition-transform duration-500" />
          {onSale && <span className="absolute top-2.5 left-2.5 h-6 px-2.5 rounded-full bg-red-500 text-white text-[11px] font-bold flex items-center">-{discount}%</span>}
          {soldOut && <span className="absolute inset-x-2.5 bottom-2.5 h-7 rounded-full bg-black/70 text-white text-xs font-semibold flex items-center justify-center">Sold out</span>}
        </div>
        <div className="px-2.5 pt-2 pb-2.5 flex flex-col gap-0.5 flex-1 min-w-0">
          <h3 className="font-semibold text-sm leading-snug line-clamp-2">{product.title}</h3>
          {(product.rating_count > 0 || (showStore && product.stores?.name)) && (
            <div className="flex items-center gap-1 min-w-0">
              {product.rating_count > 0
                ? <><Stars value={Number(product.rating_avg)} size={12} /><span className="text-[11px] text-gray-500">({product.rating_count})</span></>
                : <span className="text-xs text-gray-500 truncate">{product.stores.name}</span>}
            </div>
          )}
          <p className="pt-0.5 flex items-baseline gap-2 flex-wrap">
            <span className="font-bold text-[15px]">{formatPrice(product.price)}</span>
            {onSale && <span className="text-xs text-gray-400 line-through">{formatPrice(product.compare_at_price)}</span>}
          </p>
        </div>
      </Link>
      <ProductMenu product={product} className="absolute top-2 right-2" />
    </div>
  );
}
