"use client";

import { productMatches } from "@/lib/productSearch";
import { useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import CachedImage from "@/components/ui/CachedImage";
import { formatPrice, productImages } from "@/lib/format";
import { haptics } from "@/lib/haptics";

interface Cat { key: string; label: string; short?: string }
interface Props {
  open: boolean;
  onClose: () => void;
  storeName: string;
  query: string;
  setQuery: (q: string) => void;
  products: any[];
  /** Categories this store actually sells */
  cats: Cat[];
  /** A category was tapped: show that category's items */
  onCategory: (key: string) => void;
  /** Enter was pressed without picking anything: show matching items, deals and reviews */
  onSubmit: () => void;
  /** On a phone the cart, bell and menu stay on the banner: the field stops just before them instead of running under them */
  leaveRoomForButtons?: boolean;
}

/**
 * Search inside one store. A drop down under the search field lists matching products (tap one to open its page) and
 * matching categories (tap one to show that category's items). Enter without picking applies the words to the Items,
 * Deals and Reviews tabs.
 */
export default function StoreSearch({ open, onClose, storeName, query, setQuery, products, cats, onCategory, onSubmit, leaveRoomForButtons = true }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const q = query.trim().toLowerCase();

  useEffect(() => { if (open) setTimeout(() => input.current?.focus(), 60); }, [open]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);

  const matchedProducts = useMemo(() => (q ? products.filter((p) => productMatches(q, p)).slice(0, 5) : []), [products, q]);
  const matchedCats = useMemo(() => cats.filter((c) => !q || c.label.toLowerCase().includes(q) || (c.short || "").toLowerCase().includes(q)).slice(0, 6), [cats, q]);

  if (!open) return null;
  const nothing = q && matchedProducts.length === 0 && matchedCats.length === 0;
  return (
    <div className="fixed inset-0 z-[320]" data-popup data-no-swipe>
      <button aria-label="Close search" onClick={onClose} className="absolute inset-0 scrim-plain anim-fade cursor-default" />
      <div className="relative px-3 md:max-w-xl md:mx-auto" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 5px)" }}>
        <div className={`flex items-center gap-2 anim-pop origin-top ${leaveRoomForButtons ? "max-md:pr-[156px]" : ""}`}>
          <div className="relative flex-1">
            <svg aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M21 21l-4.3-4.3M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" /></svg>
            <input
              ref={input}
              type="search"
              enterKeyHint="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); (e.target as HTMLInputElement).blur(); haptics.select(); onSubmit(); } }}
              placeholder={`Search in ${storeName}`}
              aria-label={`Search in ${storeName}`}
              className="ui-field !rounded-full !py-0 h-11 !pl-11 !pr-10 caret-[#2f8cff] [&::-webkit-search-cancel-button]:hidden"
            />
            {!query && <button onClick={onClose} aria-label="Close search" className="md:hidden absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full grid place-items-center text-gray-400 press"><svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 6l12 12M18 6L6 18" /></svg></button>}
            {query && <button onMouseDown={(e) => e.preventDefault()} onClick={() => { setQuery(""); input.current?.focus(); }} aria-label="Clear search" className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full grid place-items-center text-gray-400"><svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" /></svg></button>}
          </div>
          <button onClick={onClose} className="max-md:hidden h-11 px-2 text-[15px] font-semibold text-[var(--accent)] press">Close</button>
        </div>

        <div className="mt-2 glass-pop rounded-[24px] shadow-2xl p-2 max-h-[min(60dvh,460px)] overflow-y-auto no-scrollbar anim-pop origin-top">
          {matchedProducts.length > 0 && (
            <div className="mb-1">
              <p className="px-3 pt-1.5 pb-1 text-[12px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">Products</p>
              {matchedProducts.map((p) => (
                <button key={p.id} onClick={() => { haptics.select(); onClose(); router.push(`/product/${p.id}`); }} className="w-full flex items-center gap-3 px-2 py-2 rounded-2xl text-left active:bg-black/[0.05] dark:active:bg-white/10">
                  <span className="w-11 h-11 rounded-xl overflow-hidden bg-black/10 shrink-0">{productImages(p)[0] && <CachedImage src={productImages(p)[0]} alt="" className="w-full h-full object-cover" />}</span>
                  <span className="min-w-0 flex-1"><span className="block text-[14.5px] font-semibold truncate">{p.title}</span><span className="block text-[13px] text-gray-500 dark:text-gray-400">{formatPrice(p.price)}</span></span>
                  <svg className="w-4 h-4 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M9 5l7 7-7 7" /></svg>
                </button>
              ))}
            </div>
          )}
          {matchedCats.length > 0 && (
            <div>
              <p className="px-3 pt-1.5 pb-1 text-[12px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">Categories</p>
              {matchedCats.map((c) => (
                <button key={c.key} onClick={() => { haptics.select(); onCategory(c.key); }} className="w-full flex items-center gap-3 px-3 h-12 rounded-2xl text-left active:bg-black/[0.05] dark:active:bg-white/10">
                  <svg className="w-[18px] h-[18px] text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M3 5a2 2 0 012-2h5.172a2 2 0 011.414.586l8.828 8.828a2 2 0 010 2.828l-5.172 5.172a2 2 0 01-2.828 0L3.586 11.586A2 2 0 013 10.172V5z" /></svg>
                  <span className="flex-1 text-[14.5px] font-semibold truncate">{c.label}</span>
                </button>
              ))}
            </div>
          )}
          {nothing && <p className="px-3 py-6 text-center text-[14px] text-gray-500 dark:text-gray-400">No match for &quot;{query.trim()}&quot;. Press search to look in deals and reviews too.</p>}
          {!q && matchedCats.length === 0 && <p className="px-3 py-6 text-center text-[14px] text-gray-500 dark:text-gray-400">Type to search this store.</p>}
        </div>
      </div>
    </div>
  );
}
