"use client";
import OutfitCart from "@/features/shop/OutfitCart";
import { confirmAsk } from "@/lib/confirm";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import ProductImage from "@/components/ui/ProductImage";
import { CartLine, enrichCart, groupByStore, readCart, writeCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import YouMightAlsoLike from "@/features/shop/YouMightAlsoLike";
import { CartPageSkeleton } from "@/components/ui/PageSkeletons";
import { writeJson } from "@/lib/storage";

export default function CartPage() {
  const router = useRouter();
  const supabase = createClient();
  const [items, setItems] = useState<CartLine[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [cartTab, setCartTab] = useState<"items" | "outfits">("items");

  useEffect(() => {
    (async () => {
      const raw = readCart();
      const full = await enrichCart(supabase, raw);
      setItems(full);
      setSelected(full.filter((i) => !i.unavailable).map((i) => i.cartItemId));
      setLoading(false);
    })();
  }, [supabase]);

  const persist = (next: CartLine[]) => {
    setItems(next);
    // Only the fields the cart needs are stored, enrichment is rebuilt on load
    writeCart(next.map(({ storeId, storeName, storeHandle, maxStock, notice, unavailable, ...line }) => line as CartLine));
  };

  const setQuantity = (id: string, qty: number) => {
    const line = items.find((i) => i.cartItemId === id);
    if (!line) return;
    const cap = line.maxStock ?? 99;
    const next = Math.max(1, Math.min(qty, cap > 0 ? cap : 1));
    persist(items.map((i) => (i.cartItemId === id ? { ...i, quantity: next } : i)));
  };
  const remove = (id: string) => {
    persist(items.filter((i) => i.cartItemId !== id));
    setSelected((s) => s.filter((x) => x !== id));
  };
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const toggleStore = (ids: string[]) => setSelected((s) => (ids.every((id) => s.includes(id)) ? s.filter((x) => !ids.includes(x)) : Array.from(new Set([...s, ...ids]))));

  const chosen = useMemo(() => items.filter((i) => selected.includes(i.cartItemId) && !i.unavailable), [items, selected]);
  const subtotal = chosen.reduce((n, i) => n + i.price * i.quantity, 0);
  const count = chosen.reduce((n, i) => n + i.quantity, 0);
  const groups = useMemo(() => groupByStore(items), [items]);
  const [cartCats, setCartCats] = useState<string[]>([]);
  const idsKey = items.map((i) => i.id).join(",");
  useEffect(() => {
    const ids = Array.from(new Set(items.map((i) => i.id)));
    if (ids.length === 0) { setCartCats([]); return; }
    supabase.from("products").select("category").in("id", ids).then(({ data }: any) => setCartCats(Array.from(new Set((data || []).map((r: any) => r.category).filter(Boolean))) as string[]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, supabase]);
  const alsoLike = !loading ? <YouMightAlsoLike excludeIds={items.map((i) => i.id)} categories={cartCats} /> : null;

  const checkout = () => {
    if (chosen.length === 0) return;
    writeJson("local", "checkout_items", chosen.map(({ storeId, storeName, storeHandle, maxStock, notice, unavailable, ...line }) => line));
    router.push("/checkout");
  };

  const summary = (
    <div className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-5">
      <h2 className="font-bold text-lg mb-4">Order summary</h2>
      <div className="space-y-2 text-sm">
        <div className="flex justify-between"><span className="text-gray-500">Items ({count})</span><span className="font-semibold">{formatPrice(subtotal)}</span></div>
        <div className="flex justify-between"><span className="text-gray-500">Delivery</span><span className="text-gray-500">Calculated at checkout</span></div>
      </div>
      <div className="flex justify-between items-end mt-4 pt-4 border-t border-gray-100 dark:border-gray-800"><span className="font-bold">Subtotal</span><span className="text-2xl font-black">{formatPrice(subtotal)}</span></div>
      <button onClick={checkout} disabled={chosen.length === 0} className="w-full mt-5 h-12 rounded-full bg-black dark:bg-white text-white dark:text-black font-bold hover:opacity-85 disabled:opacity-40 transition-opacity">
        Checkout ({chosen.length})
      </button>
      <p className="text-xs text-gray-500 text-center mt-3">Items from different stores are ordered separately, each with its own delivery.</p>
    </div>
  );

  if (loading) return <CartPageSkeleton />;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 min-w-0 p-4 md:p-8 pb-24 md:pb-8">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6">
            <div><h1 className="text-2xl md:text-3xl font-black whitespace-nowrap">Shopping cart</h1><p className="text-sm text-gray-500">{items.length} item{items.length === 1 ? "" : "s"}{selected.length > 0 && selected.length !== items.length ? `, ${selected.length} selected` : ""}</p></div>
            {items.length > 0 && (
              <div className="flex gap-2 text-sm font-semibold">
                <button onClick={() => setSelected(selected.length === items.filter(i => !i.unavailable).length ? [] : items.filter(i => !i.unavailable).map((i) => i.cartItemId))} className="h-10 px-4 rounded-full whitespace-nowrap border border-blue-500/40 text-blue-600 dark:text-blue-400 active:bg-blue-500/10">{selected.length === items.length ? "Deselect all" : "Select all"}</button>
                <button onClick={async () => { if (await confirmAsk({ title: "Clear your cart?", body: "Everything will be removed.", confirmLabel: "Clear cart", danger: true })) { persist([]); setSelected([]); } }} className="h-10 px-4 rounded-full whitespace-nowrap border border-red-500/40 text-red-500 active:bg-red-50 dark:active:bg-red-900/20">Clear cart</button>
              </div>
            )}
          </div>

          {items.length > 0 && <div role="tablist" className="flex gap-2 mb-4">{(["items","outfits"] as const).map(t => <button key={t} role="tab" aria-selected={cartTab === t} onClick={() => { setCartTab(t); setSelected([]); }} className={"ui-chip capitalize " + (cartTab === t ? "ring-2 ring-[var(--accent)]" : "")}>{t}</button>)}</div>}
          {items.length === 0 ? (
            <div className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-12 text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center"><svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg></div>
              <h2 className="text-xl font-bold mb-1">Your cart is empty</h2>
              <p className="text-gray-500 mb-6">Find something you love in Explore.</p>
              <Link href="/explore" className="inline-flex items-center h-12 px-6 rounded-full bg-black dark:bg-white text-white dark:text-black font-semibold">Start shopping</Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
              <div className="space-y-4">
                {cartTab === "outfits" ? <OutfitCart items={items} selected={selected} onToggle={toggle} onGroup={toggleStore}/> : groups.map((g) => {
                  const ids = g.items.filter(i => !i.unavailable).map((i) => i.cartItemId);
                  return (
                    <section key={g.storeId} className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl overflow-hidden">
                      <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-gray-800">
                        <input type="checkbox" checked={ids.every((id) => selected.includes(id))} onChange={() => toggleStore(ids)} aria-label={`Select ${g.storeName}`} className="w-5 h-5 rounded" />
                        {g.storeHandle ? <Link href={`/store/${g.storeHandle}`} className="font-bold text-sm hover:underline">{g.storeName}</Link> : <span className="font-bold text-sm">{g.storeName}</span>}
                      </div>
                      <div className="divide-y divide-gray-100 dark:divide-gray-800">
                        {g.items.map((item) => (
                          <div key={item.cartItemId} className="p-4 flex gap-3 md:gap-4">
                            <input type="checkbox" disabled={item.unavailable} checked={selected.includes(item.cartItemId) && !item.unavailable} onChange={() => toggle(item.cartItemId)} aria-label={`Select ${item.title}`} className="w-5 h-5 mt-1 shrink-0 rounded" />
                            <Link href={`/product/${item.id}`} className="w-20 h-20 md:w-24 md:h-24 rounded-2xl overflow-hidden shrink-0 bg-gray-100 dark:bg-gray-800 block"><ProductImage url={item.image} /></Link>
                            <div className="flex-1 min-w-0 flex flex-col">
                              <Link href={`/product/${item.id}`} className="font-semibold line-clamp-2 break-words">{item.title}</Link>
                              {item.unavailable && <p className="text-xs font-bold text-red-500">Sold out · Excluded from checkout</p>}
                              {item.variantName && <p className="text-sm text-gray-500 truncate">{item.variantName}</p>}
                              <p className="font-black mt-1">{formatPrice(item.price)}</p>
                              <div className="flex items-center justify-between mt-auto pt-2">
                                <div className="flex items-center border border-gray-200 dark:border-gray-700 rounded-full overflow-hidden">
                                  <button onClick={() => setQuantity(item.cartItemId, item.quantity - 1)} aria-label="Decrease quantity" className="w-10 h-10 active:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30" disabled={item.quantity <= 1}>-</button>
                                  <span className="w-8 text-center text-sm font-semibold">{item.quantity}</span>
                                  <button onClick={() => setQuantity(item.cartItemId, item.quantity + 1)} aria-label="Increase quantity" className="w-10 h-10 active:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30" disabled={item.maxStock != null && item.quantity >= item.maxStock}>+</button>
                                </div>
                                <button onClick={() => remove(item.cartItemId)} className="h-10 px-3 -mr-3 rounded-full text-sm font-semibold text-red-500 active:bg-red-50 dark:active:bg-red-900/20">Remove</button>
                              </div>
                              {item.notice ? <p className="text-xs font-semibold text-orange-500 mt-1">{item.notice}</p> : item.maxStock != null && item.maxStock <= 5 && <p className="text-xs text-orange-500 mt-1">{item.maxStock > 0 ? `Only ${item.maxStock} left` : "Out of stock"}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
              <div className="hidden lg:block sticky top-6">{summary}</div>
            </div>
          )}
          {/* Phones and tablets: subtotal + Checkout below the items, sticking under the top bar (desktop has the summary card) */}
          {items.length > 0 && (
            <div className="portrait-action-bar portrait-action-bleed lg:hidden mt-4">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 truncate">Subtotal ({count})</p>
                  <p className="text-xl font-black tabular-nums truncate leading-tight">{formatPrice(subtotal)}</p>
                </div>
                <button onClick={checkout} disabled={chosen.length === 0} className="ui-btn h-12 px-6 text-sm whitespace-nowrap shrink-0">Checkout</button>
              </div>
            </div>
          )}
          {alsoLike}
        </div>
      </main>
    </div>
  );
}
