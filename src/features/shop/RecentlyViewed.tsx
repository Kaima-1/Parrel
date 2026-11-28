"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ProductImage from "@/components/ui/ProductImage";
import { productImages } from "@/lib/format";

const KEY = "recently_viewed_products";
const MAX = 12;
type Seen = { id: string; title: string; image: string | null };

const read = (): Seen[] => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };

/** Remembers the products this person looked at on this device, and shows the others as a row. Nothing is sent to the server. */
export default function RecentlyViewed({ product }: { product: any }) {
  const [others, setOthers] = useState<Seen[]>([]);

  useEffect(() => {
    if (!product?.id) return;
    const before = read();
    setOthers(before.filter((p) => p.id !== product.id).slice(0, 8));
    const entry: Seen = { id: product.id, title: String(product.title || "Product"), image: productImages(product)[0] || null };
    try { localStorage.setItem(KEY, JSON.stringify([entry, ...before.filter((p) => p.id !== product.id)].slice(0, MAX))); } catch { /* storage full or blocked */ }
  }, [product?.id]);

  if (others.length === 0) return null;
  return (
    <section className="mt-8 px-4 md:px-0" aria-label="Recently viewed">
      <h2 className="text-lg font-bold mb-3">Recently viewed</h2>
      <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
        {others.map((p) => (
          <Link key={p.id} href={`/product/${p.id}`} className="w-28 shrink-0">
            <div className="w-28 h-28 rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-800"><ProductImage url={p.image} /></div>
            <p className="text-xs font-semibold mt-1.5 line-clamp-2">{p.title}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
