"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Avatar from "@/components/ui/Avatar";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { MAX_CAPTION } from "@/lib/posts";
import CharMeter from "@/components/ui/CharMeter";
import { formatPrice } from "@/lib/format";
import { rememberAttached } from "@/lib/postProducts";
import { confirmAsk } from "@/lib/confirm";
import { haptics } from "@/lib/haptics";
import Navbar from "@/components/layout/Navbar";
import LoadingGate from "@/components/ui/LoadingGate";
import { SinglePostSkeleton } from "@/components/ui/PageSkeletons";
import CachedImage from "@/components/ui/CachedImage";
import { isVideoUrl } from "@/lib/social";

type Pick = { id: string; title: string; price: number; image: string | null };

const Chevron = () => <svg className="w-5 h-5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>;

/**
 * Edit a post you made: the caption, and the product attached to it (change it, take it off, or attach one).
 * The photos and videos of a published post stay as they are. Laid out like the post itself.
 */
export default function EditPostPage() {
  const { id } = useParams() as { id: string };
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [state, setState] = useState<"loading" | "ready" | "denied">("loading");
  const [me, setMe] = useState<any>(null);
  const [media, setMedia] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [original, setOriginal] = useState("");
  const [storeId, setStoreId] = useState<string | null>(null);
  const [product, setProduct] = useState<Pick | null>(null);
  const [originalProduct, setOriginalProduct] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<Pick[] | null>(null);
  const [picker, setPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.replace("/login");
      const { data: post } = await supabase.from("posts").select("id, user_id, content, image_urls, image_url").eq("id", id).maybeSingle();
      if (!post || post.user_id !== user.id) return setState("denied");
      const [{ data: prof }, { data: st }, { data: link }] = await Promise.all([
        supabase.from("profiles").select("id, username, display_name, avatar_url").eq("id", user.id).maybeSingle(),
        supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle(),
        supabase.from("post_products").select("product_id, products ( id, title, price, image_urls )").eq("post_id", id).order("sort_order").limit(1),
      ]);
      setMe(prof || { id: user.id });
      setStoreId(st?.id || null);
      setMedia(post.image_urls?.length ? post.image_urls : post.image_url ? [post.image_url] : []);
      setText(post.content || "");
      setOriginal(post.content || "");
      const row: any = (link || [])[0];
      const p = row ? (Array.isArray(row.products) ? row.products[0] : row.products) : null;
      if (p) { setProduct({ id: p.id, title: p.title, price: p.price, image: p.image_urls?.[0] || null }); setOriginalProduct(p.id); }
      setState("ready");
    })();
  }, [supabase, router, id]);

  useEffect(() => { const el = area.current; if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } }, [text, state]);

  const openPicker = async () => {
    haptics.tap();
    setPicker(true);
    if (catalog || !storeId) return;
    const { data } = await supabase.from("products").select("id, title, price, image_urls").eq("store_id", storeId).eq("published", true).order("created_at", { ascending: false }).limit(80);
    setCatalog((data || []).map((p: any) => ({ id: p.id, title: p.title, price: p.price, image: p.image_urls?.[0] || null })));
  };

  const changed = text.trim() !== original.trim() || (product?.id || null) !== originalProduct;
  const back = async () => {
    if (saving) return;
    if (changed && !(await confirmAsk({ title: "Discard your changes?", confirmLabel: "Discard", danger: true }))) return;
    router.back();
  };

  const save = async () => {
    if (!me?.id || saving || !changed) return;
    setSaving(true);
    setError("");
    try {
      if (text.trim() !== original.trim()) {
        const { error: e } = await supabase.from("posts").update({ content: text.trim() }).eq("id", id).eq("user_id", me.id);
        if (e) throw e;
      }
      if ((product?.id || null) !== originalProduct) {
        const { error: d } = await supabase.from("post_products").delete().eq("post_id", id);
        if (d) throw d;
        if (product) {
          const { error: i } = await supabase.from("post_products").insert({ post_id: id, product_id: product.id });
          if (i) throw i;
        }
        rememberAttached(id, product ? { id: product.id, title: product.title, price: product.price, image: product.image } : null);
      }
      window.dispatchEvent(new Event("parrel:post-created"));
      router.back();
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Could not save your changes. Please try again.");
      setSaving(false);
    }
  };

  const grid = media.length >= 4 ? "grid-cols-2 grid-rows-2" : media.length === 3 ? "grid-cols-2 grid-rows-2" : media.length === 2 ? "grid-cols-2" : "grid-cols-1";

  return (
    <div className="ui-page flex flex-col md:flex-row min-h-[100dvh]">
      <Navbar hideTopBar />
      <main className="flex-1 min-w-0 pb-28 md:pb-10">
        <div className="ui-header ui-header-safe sticky top-0 z-30 flex items-center gap-4">
          <button onClick={back} aria-label="Back" className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center active:bg-black/10 dark:active:bg-white/10"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
          <h1 className="text-[20px] font-extrabold tracking-tight">Edit post</h1>
          {state === "ready" && <button onClick={save} disabled={saving || !changed} className="ml-auto ui-btn h-9 px-5 text-[14px] disabled:opacity-40">{saving ? "Saving" : "Done"}</button>}
        </div>

        <div className="w-full max-w-[640px] mx-auto md:border-x md:border-[var(--card-edge)] min-h-[70dvh]">
          {state === "loading" && <LoadingGate><SinglePostSkeleton /></LoadingGate>}
          {state === "denied" && (
            <div className="text-center py-20 px-6">
              <p className="text-gray-500 mb-5">You can only edit your own posts.</p>
              <button onClick={() => router.back()} className="ui-btn h-11 px-6 text-sm">Go back</button>
            </div>
          )}

          {state === "ready" && (
            <article className="px-4 pt-4">
              <div className="flex items-start gap-3">
                <Avatar url={me?.avatar_url} name={me?.username || "?"} size={48} ring={false} />
                <div className="min-w-0 flex-1 leading-tight pt-0.5">
                  <span className="block font-extrabold text-[16px] break-words">{me?.display_name || me?.username}</span>
                  <span className="block text-[14.5px] text-gray-500 break-words">@{me?.username}</span>
                </div>
              </div>

              <textarea ref={area} value={text} onChange={(e) => setText(e.target.value.slice(0, MAX_CAPTION))} rows={1} placeholder="Write a caption..." aria-label="Caption" className="mt-3 block w-full bg-transparent outline-none resize-none text-[20px] leading-[1.35] placeholder:text-gray-400" />
              <div className="flex justify-end"><CharMeter used={text.length} max={MAX_CAPTION} /></div>

              {media.length > 0 && (
                <div className={`mt-3 grid ${grid} gap-0.5 rounded-[20px] overflow-hidden border border-[var(--card-edge)] ${media.length === 1 ? "" : "aspect-[16/10]"}`}>
                  {media.slice(0, 4).map((u, i) => (
                    <div key={u + i} className={`relative bg-black/10 dark:bg-white/10 overflow-hidden ${media.length === 3 && i === 0 ? "row-span-2" : ""}`}>
                      {isVideoUrl(u) ? (
                        <>
                          <video src={`${u}#t=0.1`} preload="metadata" muted playsInline className={`w-full ${media.length === 1 ? "max-h-[70dvh] object-cover" : "h-full object-cover"}`} />
                          <span className="absolute inset-0 flex items-center justify-center"><span className="w-14 h-14 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center"><svg className="w-7 h-7 text-white ml-0.5" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></span></span>
                        </>
                      ) : (
                        <CachedImage src={u} alt="" draggable={false} className={`w-full ${media.length === 1 ? "max-h-[70dvh] object-cover" : "h-full object-cover"}`} />
                      )}
                      {media.length > 4 && i === 3 && <span className="absolute inset-0 bg-black/55 flex items-center justify-center text-white text-2xl font-bold">+{media.length - 4}</span>}
                    </div>
                  ))}
                </div>
              )}

              {product ? (
                <div className="mt-3 rounded-2xl border border-[var(--card-edge)] overflow-hidden">
                  <div className="flex items-center gap-3 p-2.5 pr-4">
                    <span className="w-14 h-14 rounded-xl overflow-hidden bg-black/10 dark:bg-white/10 shrink-0">{product.image && <img src={product.image} alt="" className="w-full h-full object-cover" />}</span>
                    <span className="min-w-0 flex-1"><span className="block text-[12px] font-bold text-[var(--accent)]">Shop this post</span><span className="block text-[15px] font-semibold break-words leading-tight">{product.title}</span></span>
                    <span className="font-extrabold text-[15px] shrink-0">{formatPrice(product.price)}</span>
                  </div>
                  <div className="flex border-t border-[var(--card-edge)] divide-x divide-[var(--card-edge)]">
                    <button onClick={openPicker} className="flex-1 h-11 text-[13.5px] font-bold text-[var(--accent)] press">Change product</button>
                    <button onClick={() => { haptics.select(); setProduct(null); }} className="flex-1 h-11 text-[13.5px] font-bold text-red-500 press">Remove</button>
                  </div>
                </div>
              ) : storeId ? (
                <button onClick={openPicker} className="mt-3 w-full flex items-center gap-3 p-2.5 pr-4 rounded-2xl border border-[var(--card-edge)] text-left active:bg-black/5 dark:active:bg-white/5">
                  <span className="w-14 h-14 rounded-xl bg-black/10 dark:bg-white/10 shrink-0" />
                  <span className="min-w-0 flex-1"><span className="block text-[12px] font-bold text-[var(--accent)]">Shop this post</span><span className="block text-[15px] font-semibold">Attach a product</span></span>
                  <Chevron />
                </button>
              ) : (
                <p className="mt-3 text-[13.5px] text-gray-500">Open a store to attach products to your posts.</p>
              )}

              {error && <p role="alert" className="mt-3 text-sm text-red-500">{error}</p>}
              <p className="mt-3 text-[14px] text-gray-500">Photos and videos stay as they are.</p>
            </article>
          )}
        </div>
      </main>

      {picker && (
        <div className="fixed inset-0 z-[400] flex items-end md:items-center justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" onClick={() => setPicker(false)}>
          <div className="absolute inset-0 scrim anim-fade" />
          <div onClick={(e) => e.stopPropagation()} className="relative w-full md:max-w-[440px] max-h-[72dvh] overflow-y-auto overscroll-contain no-scrollbar glass-pop rounded-[28px] p-3 anim-sheet-calm md:anim-pop">
            <p className="text-center font-bold py-2">Choose a product</p>
            {catalog === null ? <p className="text-center text-sm text-gray-500 py-6">Loading...</p> : catalog.length === 0 ? <p className="text-center text-sm text-gray-500 py-6">No published products in your store yet.</p> : catalog.map((p) => (
              <button key={p.id} onClick={() => { haptics.select(); setProduct(p); setPicker(false); }} className="w-full flex items-center gap-3 px-2 py-2 rounded-2xl text-left active:bg-black/5 dark:active:bg-white/10">
                <span className="w-12 h-12 rounded-xl overflow-hidden bg-black/10 shrink-0">{p.image && <img src={p.image} alt="" className="w-full h-full object-cover" />}</span>
                <span className="min-w-0 flex-1"><span className="block font-semibold truncate">{p.title}</span><span className="block text-sm text-gray-500">{formatPrice(p.price)}</span></span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
