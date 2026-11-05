"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { loginUrl } from "@/lib/auth";
import Navbar from "@/components/layout/Navbar";
import Avatar from "@/components/ui/Avatar";
import Stars from "@/components/ui/Stars";
import ProductImage from "@/components/ui/ProductImage";
import ProductMenu from "@/features/shop/ProductMenu";
import ProductCard from "@/features/shop/ProductCard";
import { addToLocalCart, readCart } from "@/lib/cart";
import { formatPrice, productImages } from "@/lib/format";
import { timeAgo } from "@/lib/time";

type Tab = "description" | "reviews" | "delivery";

export default function ProductPage() {
  const id = useParams().id as string;
  const router = useRouter();
  const supabase = createClient();

  const [product, setProduct] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [zones, setZones] = useState<any[]>([]);
  const [related, setRelated] = useState<any[]>([]);
  const [me, setMe] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [imageIndex, setImageIndex] = useState(0);
  const [variant, setVariant] = useState<any>(null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [tab, setTab] = useState<Tab>("description");
  const [myRating, setMyRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [myText, setMyText] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [savingReview, setSavingReview] = useState(false);

  const loadReviews = async () => {
    const { data } = await supabase.from("product_reviews").select("*, profiles ( id, username, display_name, avatar_url )").eq("product_id", id).order("created_at", { ascending: false });
    setReviews((data || []).map((r: any) => ({ ...r, profiles: Array.isArray(r.profiles) ? r.profiles[0] : r.profiles })));
  };

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setMe(user);
      const { data } = await supabase.from("products").select("*, stores ( id, name, handle, owner_id, logo_url, description ), product_variants (*)").eq("id", id).maybeSingle();
      if (!data) return setLoading(false);
      const store = Array.isArray(data.stores) ? data.stores[0] : data.stores;
      setProduct({ ...data, stores: store });
      if (data.product_variants?.length > 0) setVariant(data.product_variants[0]);
      const [zoneRes, relatedRes] = await Promise.all([
        supabase.from("delivery_zones").select("*").eq("store_id", data.store_id).order("fee"),
        supabase.from("products").select("*, stores ( name, handle, owner_id ), product_variants ( id )").eq("store_id", data.store_id).eq("published", true).neq("id", id).order("created_at", { ascending: false }).limit(4),
      ]);
      setZones(zoneRes.data || []);
      setRelated(relatedRes.data || []);
      await loadReviews();
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const mine = reviews.find((r) => r.user_id === me?.id);
  useEffect(() => { if (mine) { setMyRating(mine.rating); setMyText(mine.body || ""); } }, [mine?.id]);

  const stats = useMemo(() => {
    const n = reviews.length;
    const avg = n ? reviews.reduce((s, r) => s + r.rating, 0) / n : 0;
    const dist = [5, 4, 3, 2, 1].map((star) => ({ star, count: reviews.filter((r) => r.rating === star).length }));
    return { n, avg, dist };
  }, [reviews]);

  if (loading) return <div className="min-h-screen bg-gray-50 dark:bg-black p-8 text-center text-gray-500">Loading product...</div>;
  if (!product) return <div className="min-h-screen bg-gray-50 dark:bg-black p-8 text-center text-gray-500">Product not found.</div>;

  const images = productImages(product);
  const variants: any[] = product.product_variants || [];
  const price = variant?.price || product.price;
  const stock = variants.length > 0 ? variant?.stock ?? 0 : product.stock;
  const onSale = product.compare_at_price && product.compare_at_price > price;
  const discountPct = onSale ? Math.round((1 - price / product.compare_at_price) * 100) : 0;
  const isMine = me?.id === product.stores?.owner_id;
  const cheapest = zones.length ? Math.min(...zones.map((z) => z.fee)) : null;
  const maxQty = Math.max(1, Math.min(stock || 1, 10));

  const addToCart = () => {
    addToLocalCart({ product, variant, quantity: qty });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const buyNow = () => {
    const cartItemId = addToLocalCart({ product, variant, quantity: qty });
    const line = readCart().find((c) => c.cartItemId === cartItemId);
    if (line) localStorage.setItem("checkout_items", JSON.stringify([line]));
    router.push("/checkout");
  };

  const submitReview = async () => {
    if (!me) return router.push(loginUrl());
    if (myRating < 1) return setReviewError("Choose a star rating first.");
    setSavingReview(true);
    setReviewError("");
    const payload = { product_id: id, user_id: me.id, rating: myRating, body: myText.trim() || null };
    const { error } = mine ? await supabase.from("product_reviews").update(payload).eq("id", mine.id) : await supabase.from("product_reviews").insert(payload);
    setSavingReview(false);
    if (error) { console.error(error); return setReviewError(error.message.includes("product_reviews") ? "Run the latest SQL (068) first, then try again." : "Could not save your review."); }
    await loadReviews();
  };

  const deleteReview = async () => {
    if (!mine || !window.confirm("Delete your review?")) return;
    await supabase.from("product_reviews").delete().eq("id", mine.id);
    setMyRating(0); setMyText("");
    await loadReviews();
  };

  const tabs: { key: Tab; label: string }[] = [
    { key: "description", label: "Description" },
    { key: "reviews", label: `Reviews (${stats.n})` },
    { key: "delivery", label: "Delivery" },
  ];

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 min-w-0 p-4 md:p-8 pb-48 md:pb-10">
        <div className="max-w-6xl mx-auto">
          <nav className="text-sm text-gray-500 mb-4 flex items-center gap-2 flex-wrap">
            <Link href="/explore" className="hover:text-gray-900 dark:hover:text-white">Shop</Link><span>/</span>
            <Link href={`/store/${product.stores?.handle}`} className="hover:text-gray-900 dark:hover:text-white">{product.stores?.name}</Link><span>/</span>
            <span className="text-gray-900 dark:text-gray-100 truncate max-w-[220px]">{product.title}</span>
          </nav>

          <div className="grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] gap-6 lg:gap-10">
            {/* Gallery */}
            <div className="lg:sticky lg:top-6 self-start">
              <div className="relative aspect-square rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-800">
                <ProductImage url={images[imageIndex]} alt={product.title} />
                {onSale && <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-red-500 text-white text-xs font-bold">-{discountPct}%</span>}
                {images.length > 1 && (
                  <>
                    <button onClick={() => setImageIndex((i) => (i - 1 + images.length) % images.length)} aria-label="Previous image" className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" /></svg></button>
                    <button onClick={() => setImageIndex((i) => (i + 1) % images.length)} aria-label="Next image" className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" /></svg></button>
                  </>
                )}
              </div>
              {images.length > 1 && (
                <div className="flex gap-2 mt-3 overflow-x-auto no-scrollbar">
                  {images.map((src, i) => (
                    <button key={i} onClick={() => setImageIndex(i)} className={`w-16 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-colors ${i === imageIndex ? "border-black dark:border-white" : "border-transparent opacity-70 hover:opacity-100"}`}><img src={src} alt="" className="w-full h-full object-cover" /></button>
                  ))}
                </div>
              )}
            </div>

            {/* Buy box */}
            <div className="min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/store/${product.stores?.handle}`} className="text-sm font-semibold text-blue-600 dark:text-blue-400">{product.stores?.name}</Link>
                  <h1 className="text-2xl md:text-3xl font-black mt-1 break-words">{product.title}</h1>
                </div>
                <ProductMenu product={product} context="page" variant={variant} onAddToCart={addToCart} buttonClassName="w-10 h-10 rounded-full border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#16181C] flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors" />
              </div>

              <button onClick={() => { setTab("reviews"); document.getElementById("details")?.scrollIntoView({ behavior: "smooth" }); }} className="flex items-center gap-2 mt-3">
                <Stars value={stats.avg} size={18} />
                <span className="text-sm font-semibold">{stats.n > 0 ? stats.avg.toFixed(1) : "No ratings yet"}</span>
                {stats.n > 0 && <span className="text-sm text-gray-500 underline-offset-2 hover:underline">{stats.n} review{stats.n === 1 ? "" : "s"}</span>}
              </button>

              <div className="mt-4 flex items-end gap-3 flex-wrap">
                <span className="text-3xl md:text-4xl font-black">{formatPrice(price)}</span>
                {onSale && <><span className="text-lg text-gray-400 line-through">{formatPrice(product.compare_at_price)}</span><span className="px-2 py-0.5 rounded-md bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-xs font-bold">Save {discountPct}%</span></>}
              </div>

              {variants.length > 0 && (
                <div className="mt-6">
                  <p className="text-sm font-semibold mb-2">Option: <span className="font-normal text-gray-500">{variant?.name}</span></p>
                  <div className="flex flex-wrap gap-2">
                    {variants.map((v) => (
                      <button key={v.id} onClick={() => { setVariant(v); setQty(1); }} disabled={v.stock <= 0} className={`px-4 py-2 rounded-xl text-sm font-semibold border-2 transition-all ${variant?.id === v.id ? "border-black dark:border-white bg-gray-100 dark:bg-gray-800" : "border-gray-200 dark:border-gray-700 hover:border-gray-400"} ${v.stock <= 0 ? "opacity-40 cursor-not-allowed line-through" : ""}`}>{v.name}</button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-6 flex items-center gap-4">
                <div className="flex items-center border border-gray-300 dark:border-gray-700 rounded-xl overflow-hidden bg-white dark:bg-[#16181C]">
                  <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity" disabled={qty <= 1} className="w-10 h-11 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30">-</button>
                  <span className="w-10 text-center font-bold">{qty}</span>
                  <button onClick={() => setQty((q) => Math.min(maxQty, q + 1))} aria-label="Increase quantity" disabled={qty >= maxQty} className="w-10 h-11 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30">+</button>
                </div>
                <span className={`px-3 py-1 rounded-full text-sm font-semibold ${stock > 0 ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400" : "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400"}`}>{stock > 0 ? (stock <= 5 ? `Only ${stock} left` : "In stock") : "Out of stock"}</span>
              </div>

              <div className="hidden md:grid grid-cols-2 gap-3 mt-6">
                <button onClick={addToCart} disabled={stock <= 0} className={`py-3.5 rounded-xl font-bold border-2 transition-colors disabled:opacity-40 ${added ? "bg-green-600 border-green-600 text-white" : "border-black dark:border-white hover:bg-gray-100 dark:hover:bg-gray-900"}`}>{added ? "Added to cart" : "Add to cart"}</button>
                <button onClick={buyNow} disabled={stock <= 0} className="py-3.5 rounded-xl font-bold bg-black dark:bg-white text-white dark:text-black hover:opacity-85 disabled:opacity-40">Buy now</button>
              </div>
              {isMine && <Link href={`/dashboard/products/${product.id}/edit`} className="hidden md:block mt-3 text-center py-3 rounded-xl border border-gray-300 dark:border-gray-700 font-semibold hover:bg-gray-100 dark:hover:bg-gray-900">Edit product</Link>}

              {/* Delivery and trust */}
              <div className="mt-6 grid sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Delivery</p>
                  <p className="font-semibold">{cheapest === null ? "Arranged with the seller" : cheapest === 0 ? "Free delivery available" : `From ${formatPrice(cheapest)}`}</p>
                  <p className="text-xs text-gray-500 mt-1">{zones.length > 0 ? `${zones.length} delivery area${zones.length === 1 ? "" : "s"}. Choose yours at checkout.` : "Message the seller to agree delivery."}</p>
                </div>
                <div className="p-4 rounded-2xl bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Sold by</p>
                  <Link href={`/store/${product.stores?.handle}`} className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-gray-100 dark:bg-gray-800 overflow-hidden flex items-center justify-center font-bold text-gray-400 shrink-0">{product.stores?.logo_url ? <img src={product.stores.logo_url} alt="" className="w-full h-full object-cover" /> : product.stores?.name?.charAt(0)}</div>
                    <span className="font-semibold truncate">{product.stores?.name}</span>
                  </Link>
                  {!isMine && <button onClick={() => router.push(`/chat?sellerId=${product.stores?.owner_id}`)} className="mt-2 text-sm font-semibold text-blue-600 dark:text-blue-400">Message seller</button>}
                </div>
              </div>
            </div>
          </div>

          {/* Details */}
          <section id="details" className="mt-10 bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 rounded-2xl scroll-mt-6">
            <div className="flex border-b border-gray-200 dark:border-gray-800 overflow-x-auto no-scrollbar">
              {tabs.map((t) => <button key={t.key} onClick={() => setTab(t.key)} className={`px-6 py-4 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors ${tab === t.key ? "border-black dark:border-white" : "border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"}`}>{t.label}</button>)}
            </div>

            <div className="p-5 md:p-8">
              {tab === "description" && (
                <div className="max-w-3xl">
                  <p className="whitespace-pre-wrap break-words text-gray-700 dark:text-gray-300 leading-relaxed">{product.description || "The seller has not added a description yet."}</p>
                  <dl className="mt-6 grid grid-cols-2 gap-y-3 text-sm max-w-md">
                    {product.sku && <><dt className="text-gray-500">SKU</dt><dd className="font-semibold">{product.sku}</dd></>}
                    <dt className="text-gray-500">Availability</dt><dd className="font-semibold">{stock > 0 ? "In stock" : "Out of stock"}</dd>
                    {variants.length > 0 && <><dt className="text-gray-500">Options</dt><dd className="font-semibold">{variants.map((v) => v.name).join(", ")}</dd></>}
                  </dl>
                </div>
              )}

              {tab === "delivery" && (
                <div className="max-w-xl">
                  {zones.length === 0 ? <p className="text-gray-500">This seller has not published delivery areas. Message them to arrange delivery.</p> : (
                    <div className="divide-y divide-gray-100 dark:divide-gray-800 border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden">
                      {zones.map((z) => <div key={z.id} className="flex justify-between px-4 py-3 text-sm"><span className="font-semibold">{z.name}</span><span>{formatPrice(z.fee)}</span></div>)}
                    </div>
                  )}
                  <p className="text-xs text-gray-500 mt-3">Delivery is charged per store at checkout. Contact the seller for delivery times.</p>
                </div>
              )}

              {tab === "reviews" && (
                <div className="grid md:grid-cols-[240px_1fr] gap-8">
                  <div>
                    <p className="text-5xl font-black">{stats.n ? stats.avg.toFixed(1) : "-"}</p>
                    <Stars value={stats.avg} size={20} className="mt-2" />
                    <p className="text-sm text-gray-500 mt-1">{stats.n} review{stats.n === 1 ? "" : "s"}</p>
                    <div className="mt-4 space-y-1.5">
                      {stats.dist.map((d) => (
                        <div key={d.star} className="flex items-center gap-2 text-xs">
                          <span className="w-3 text-gray-500">{d.star}</span>
                          <div className="flex-1 h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden"><div className="h-full bg-amber-400" style={{ width: stats.n ? `${(d.count / stats.n) * 100}%` : "0%" }} /></div>
                          <span className="w-5 text-right text-gray-500">{d.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="min-w-0">
                    {!isMine && (
                      <div className="p-4 rounded-2xl border border-gray-200 dark:border-gray-800 mb-6">
                        <p className="font-bold mb-2">{mine ? "Your review" : "Rate this product"}</p>
                        <div className="flex gap-1 mb-3" onMouseLeave={() => setHoverRating(0)}>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button key={n} type="button" onMouseEnter={() => setHoverRating(n)} onClick={() => setMyRating(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} className="p-0.5">
                              <svg className={`w-7 h-7 ${n <= (hoverRating || myRating) ? "text-amber-400" : "text-gray-300 dark:text-gray-600"}`} fill="currentColor" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" /></svg>
                            </button>
                          ))}
                        </div>
                        <textarea value={myText} onChange={(e) => setMyText(e.target.value)} rows={3} maxLength={1000} placeholder="Share what you liked or did not like (optional)" className="w-full bg-gray-50 dark:bg-[#0f1114] border border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm outline-none resize-none focus:ring-2 focus:ring-blue-500" />
                        {reviewError && <p className="text-sm text-red-500 mt-2">{reviewError}</p>}
                        <div className="flex gap-3 mt-3">
                          <button onClick={submitReview} disabled={savingReview} className="px-5 py-2.5 rounded-xl bg-black dark:bg-white text-white dark:text-black text-sm font-bold hover:opacity-85 disabled:opacity-50">{savingReview ? "Saving..." : mine ? "Update review" : "Submit review"}</button>
                          {mine && <button onClick={deleteReview} className="text-sm font-semibold text-red-500">Delete</button>}
                        </div>
                      </div>
                    )}

                    {reviews.length === 0 ? <p className="text-gray-500">No reviews yet. Be the first to share your experience.</p> : (
                      <div className="divide-y divide-gray-100 dark:divide-gray-800">
                        {reviews.map((r) => (
                          <article key={r.id} className="py-4 first:pt-0">
                            <div className="flex items-center gap-3">
                              <Avatar url={r.profiles?.avatar_url} name={r.profiles?.username} size={36} userId={r.profiles?.id} username={r.profiles?.username} />
                              <div className="min-w-0"><p className="font-semibold text-sm truncate">{r.profiles?.display_name || r.profiles?.username}</p><div className="flex items-center gap-2"><Stars value={r.rating} size={13} /><span className="text-xs text-gray-500">{timeAgo(r.created_at)}</span></div></div>
                            </div>
                            {r.body && <p className="mt-2 text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words">{r.body}</p>}
                          </article>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          {related.length > 0 && (
            <section className="mt-10">
              <div className="flex items-center justify-between mb-4"><h2 className="text-xl font-bold">More from {product.stores?.name}</h2><Link href={`/store/${product.stores?.handle}`} className="text-sm font-semibold text-blue-600 dark:text-blue-400">View store</Link></div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5">{related.map((p) => <ProductCard key={p.id} product={p} showStore={false} />)}</div>
            </section>
          )}
        </div>
      </main>

      {/* Phones: sticky buy bar */}
      <div className="md:hidden fixed bottom-[56px] inset-x-0 z-40 bg-white/95 dark:bg-[#16181C]/95 backdrop-blur-md border-t border-gray-200 dark:border-gray-800 p-3 flex items-center gap-3">
        <div className="min-w-0"><p className="text-lg font-black truncate">{formatPrice(price)}</p>{onSale && <p className="text-xs text-gray-400 line-through">{formatPrice(product.compare_at_price)}</p>}</div>
        <button onClick={addToCart} disabled={stock <= 0} className={`flex-1 py-3 rounded-xl font-bold border-2 ${added ? "bg-green-600 border-green-600 text-white" : "border-black dark:border-white"} disabled:opacity-40`}>{added ? "Added" : "Add to cart"}</button>
        <button onClick={buyNow} disabled={stock <= 0} className="flex-1 py-3 rounded-xl font-bold bg-black dark:bg-white text-white dark:text-black disabled:opacity-40">Buy now</button>
      </div>
    </div>
  );
}
