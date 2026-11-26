"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Avatar from "@/components/ui/Avatar";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { MAX_CAPTION } from "@/lib/posts";
import { formatPrice } from "@/lib/format";
import { rememberAttached } from "@/lib/postProducts";
import { confirmAsk } from "@/lib/confirm";
import { haptics } from "@/lib/haptics";

type Pick = { id: string; title: string; price: number; image: string | null };

const Chevron = () => <svg className="w-5 h-5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>;

/**
 * Edit a post you made: the caption, and the product attached to it (change it, take it off, or attach one).
 * The photos and videos of a published post stay as they are.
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
        supabase.from("profiles").select("id, username, avatar_url").eq("id", user.id).maybeSingle(),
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

  if (state === "loading") return <div className="min-h-[100dvh] bg-[var(--app-bg)] flex items-center justify-center"><div className="skeleton h-6 w-28 rounded-full" /></div>;
  if (state === "denied") return (
    <div className="min-h-[100dvh] bg-[var(--app-bg)] flex flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-gray-500">You can only edit your own posts.</p>
      <button onClick={() => router.back()} className="h-11 px-6 rounded-full bg-[var(--accent)] text-white font-bold press">Go back</button>
    </div>
  );

  const left = MAX_CAPTION - text.length;
  return (
    <div className="min-h-[100dvh] bg-[var(--app-bg)] text-[var(--app-text)] flex flex-col">
      <div className="sticky top-0 z-20 grid grid-cols-[1fr_auto_1fr] items-center px-3 h-12 pt-[env(safe-area-inset-top,0px)] box-content glass-bar">
        <button onClick={back} aria-label="Back" className="w-10 h-10 -ml-1 flex items-center justify-center active:opacity-50"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" /></svg></button>
        <h1 className="text-[16px] font-bold">Edit post</h1>
        <button onClick={save} disabled={saving || !changed} className="justify-self-end h-9 px-4 rounded-full text-[15px] font-bold text-[var(--accent)] disabled:opacity-40 press">{saving ? "Saving" : "Done"}</button>
      </div>

      <div className="w-full max-w-[640px] mx-auto px-4 pt-4 pb-10">
        {media.length > 0 && (
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-3">
            {media.map((u, i) => (
              <div key={u + i} className="relative shrink-0 w-24 h-24 rounded-2xl overflow-hidden bg-black/10">
                {/\.(mp4|mov|webm|m4v)(\?|$)/i.test(u) ? <video src={`${u}#t=0.1`} muted playsInline preload="metadata" className="w-full h-full object-cover" /> : <img src={u} alt="" className="w-full h-full object-cover" />}
              </div>
            ))}
          </div>
        )}

        <div className="rounded-3xl bg-[var(--surface-2)] p-4">
          <div className="flex gap-3">
            <Avatar url={me?.avatar_url} name={me?.username} size={40} />
            <textarea ref={area} value={text} onChange={(e) => setText(e.target.value.slice(0, MAX_CAPTION))} rows={3} placeholder="Write a caption..." className="flex-1 min-w-0 bg-transparent resize-none text-[17px] leading-snug placeholder:text-gray-400 pt-2 min-h-[84px]" />
          </div>
          <p className={`text-right text-sm font-semibold ${left < 20 ? "text-red-500" : "text-gray-400"}`}>{left}</p>
        </div>

        <div className="mt-3 rounded-3xl bg-[var(--surface-2)] overflow-hidden">
          {product ? (
            <div className="flex items-center gap-3 px-4 min-h-[68px]">
              <span className="w-11 h-11 rounded-xl overflow-hidden bg-black/10 shrink-0">{product.image && <img src={product.image} alt="" className="w-full h-full object-cover" />}</span>
              <span className="flex-1 min-w-0"><span className="block font-semibold truncate">{product.title}</span><span className="block text-sm text-gray-500">{formatPrice(product.price)}</span></span>
              <button onClick={openPicker} className="h-9 px-3 rounded-full text-sm font-bold text-[var(--accent)] press">Change</button>
              <button onClick={() => { haptics.select(); setProduct(null); }} className="h-9 px-3 rounded-full text-sm font-bold text-red-500 press">Remove</button>
            </div>
          ) : storeId ? (
            <button onClick={openPicker} className="w-full flex items-center gap-3 px-4 min-h-[60px] text-left active:bg-black/5 dark:active:bg-white/5">
              <span className="flex-1 font-semibold">Attach a product</span><Chevron />
            </button>
          ) : (
            <p className="px-4 py-4 text-sm text-gray-500">Open a store to attach products to your posts.</p>
          )}
        </div>
        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
      </div>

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
