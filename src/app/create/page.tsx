"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { confirmAsk } from "@/lib/confirm";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import Avatar from "@/components/ui/Avatar";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { createPost, MAX_CAPTION, MAX_POST_FILES } from "@/lib/posts";
import { CATEGORIES } from "@/lib/categories";
import { formatPrice } from "@/lib/format";
import PostMediaEditor from "@/features/feed/components/PostMediaEditor";
import { haptics } from "@/lib/haptics";

const EMOJIS = ["😀", "😂", "😍", "🥰", "😎", "🔥", "🎉", "👏", "🙏", "❤️", "💯", "✨"];
type Pick = { id: string; title: string; price: number; image: string | null };

// One composer for everything. Personal accounts write and share media. Business accounts can also attach a product:
// pick one from the store catalog, or create a new one right here.
export default function CreatePage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [me, setMe] = useState<any>(null);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<{ url: string; video: boolean }[]>([]);
  const [showEmoji, setShowEmoji] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [sheet, setSheet] = useState<null | "pick" | "new">(null);
  const [catalog, setCatalog] = useState<Pick[] | null>(null);
  const [product, setProduct] = useState<Pick | null>(null);
  const [draft, setDraft] = useState({ title: "", price: "", stock: "10", category: "" });
  const [fresh, setFresh] = useState(false); // the attached product is the new one from the form
  const fileRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const business = me?.account_type === "business" && !!storeId;

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.replace("/login");
      const [{ data: prof }, { data: st }] = await Promise.all([
        supabase.from("profiles").select("id, username, display_name, avatar_url, account_type").eq("id", user.id).maybeSingle(),
        supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle(),
      ]);
      setMe(prof || { id: user.id });
      setStoreId(st?.id || null);
    })();
  }, [supabase, router]);

  useEffect(() => {
    const list = files.map((f) => ({ url: URL.createObjectURL(f), video: f.type.startsWith("video/") }));
    setPreviews(list);
    return () => list.forEach((p) => URL.revokeObjectURL(p.url));
  }, [files]);

  useEffect(() => {
    const el = areaRef.current;
    if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; }
  }, [text]);

  const openPicker = async () => {
    haptics.tap();
    setSheet("pick");
    if (catalog || !storeId) return;
    const { data } = await supabase.from("products").select("id, title, price, image_urls").eq("store_id", storeId).eq("published", true).order("created_at", { ascending: false }).limit(60);
    setCatalog((data || []).map((p: any) => ({ id: p.id, title: p.title, price: p.price, image: p.image_urls?.[0] || null })));
  };

  const useDraft = () => {
    const price = parseFloat(draft.price);
    if (!draft.title.trim() || !(price > 0) || !draft.category) return setError("Give the product a name, a price and a category.");
    setError("");
    setProduct({ id: "new", title: draft.title.trim(), price: Math.round(price * 100), image: previews.find((p) => !p.video)?.url || null });
    setFresh(true);
    setSheet(null);
  };

  const dirty = text.trim().length > 0 || files.length > 0;
  const cancel = async () => {
    if (posting) return;
    if (dirty && !(await confirmAsk({ title: "Discard this post?", body: "Your changes will be lost.", confirmLabel: "Discard", danger: true }))) return;
    router.back();
  };

  const move = (i: number, dir: -1 | 1) => setFiles((f) => { const j = i + dir; if (j < 0 || j >= f.length) return f; const c = [...f]; [c[i], c[j]] = [c[j], c[i]]; haptics.select(); return c; });
  const addFiles = (list: FileList) => {
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"));
    if (picked.length === 0) return setError("Please choose photos or videos.");
    setError("");
    setFiles((prev) => [...prev, ...picked].slice(0, MAX_POST_FILES));
  };

  const share = async () => {
    if (!me?.id || posting || !dirty) return;
    if (fresh && !files.some((f) => f.type.startsWith("image/"))) return setError("Add a photo first. It becomes the picture of your new product.");
    setPosting(true);
    setError("");
    try {
      await createPost(supabase, me.id, text, files, fresh && storeId
        ? { newProduct: { storeId, title: draft.title, price: parseFloat(draft.price), category: draft.category, stock: parseInt(draft.stock) || 0 } }
        : { productId: product?.id || null });
      window.dispatchEvent(new Event("parrel:post-created"));
      router.replace("/profile");
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Could not share your post. Please try again.");
      setPosting(false);
    }
  };

  const left = MAX_CAPTION - text.length;
  const row = "w-full flex items-center gap-3 px-4 h-14 border-t border-gray-100 dark:border-gray-800 text-left active:bg-black/5 dark:active:bg-white/5";
  const chev = <svg className="w-5 h-5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>;

  return (
    <div className="flex flex-col md:flex-row min-h-[100dvh] bg-white md:bg-gray-100 dark:bg-black">
      <div className="max-md:hidden contents"><Navbar /></div>
      <main className="flex-1 min-w-0 flex md:items-start md:justify-center md:py-10 md:px-6">
        <div className="w-full md:max-w-[640px] flex flex-col min-h-[100dvh] md:min-h-[560px] bg-white dark:bg-black md:dark:bg-[#0B0B33] md:rounded-3xl md:border border-gray-200 dark:border-gray-800 md:shadow-sm">
          <div className="sticky top-0 z-20 grid grid-cols-[1fr_auto_1fr] items-center px-3 h-12 pt-[env(safe-area-inset-top,0px)] box-content glass md:rounded-t-2xl">
            <button onClick={cancel} aria-label="Back" className="w-10 h-10 -ml-1 flex items-center justify-center active:opacity-50">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" /></svg>
            </button>
            <h1 className="text-[16px] font-bold">New post</h1>
            <span />
          </div>

          {/* Media strip, first thing like Instagram: add, reorder, edit, remove */}
          <div className="px-4 pt-3">
            {previews.length > 0 && (
              <div className="flex gap-2.5 overflow-x-auto pb-2 -mx-4 px-4 snap-x" style={{ scrollbarWidth: "none" }}>
                {previews.map((p, i) => (
                  <div key={p.url} className="relative shrink-0 snap-start w-[46%] max-w-[220px] aspect-[4/5] rounded-2xl overflow-hidden bg-black/5 dark:bg-white/5">
                    {p.video ? <video src={p.url} muted playsInline className="absolute inset-0 w-full h-full object-cover" /> : <img src={p.url} alt="" className="absolute inset-0 w-full h-full object-cover" />}
                    <button onClick={() => setFiles((f) => f.filter((_, idx) => idx !== i))} aria-label="Remove" className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/65 text-white flex items-center justify-center press">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                    <div className="absolute bottom-2 inset-x-2 flex items-center justify-between">
                      <div className="flex gap-1">
                        {i > 0 && <button onClick={() => move(i, -1)} aria-label="Move earlier" className="w-7 h-7 rounded-full bg-black/60 text-white text-xs press">‹</button>}
                        {i < previews.length - 1 && <button onClick={() => move(i, 1)} aria-label="Move later" className="w-7 h-7 rounded-full bg-black/60 text-white text-xs press">›</button>}
                      </div>
                      {!p.video && <button onClick={() => { haptics.tap(); setEditing(i); }} className="h-7 px-3 rounded-full bg-black/60 text-white text-xs font-bold press">Edit</button>}
                    </div>
                  </div>
                ))}
                {files.length < MAX_POST_FILES && (
                  <button onClick={() => fileRef.current?.click()} aria-label="Add more" className="shrink-0 w-[30%] max-w-[120px] aspect-[4/5] rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-700 text-gray-400 text-3xl flex items-center justify-center press">+</button>
                )}
              </div>
            )}
          </div>

          <div className="flex gap-3 px-4 pt-2 pb-3">
            <Avatar url={me?.avatar_url} name={me?.username} size={40} />
            <textarea
              ref={areaRef}
              autoFocus={files.length === 0}
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, MAX_CAPTION))}
              rows={3}
              placeholder={files.length ? "Write a caption..." : "What's on your mind?"}
              style={{ outline: "none", border: "none", boxShadow: "none" }}
              className="flex-1 min-w-0 bg-transparent resize-none text-[17px] leading-snug placeholder:text-gray-400 pt-2 min-h-[96px]"
            />
          </div>
          {error && <p className="px-4 pb-2 text-sm text-red-500">{error}</p>}

          {/* Options */}
          <div className="mt-auto">
            <button onClick={() => fileRef.current?.click()} disabled={files.length >= MAX_POST_FILES} className={`${row} disabled:opacity-40`}>
              <span className="font-semibold flex-1">Add photos or videos</span><span className="text-sm text-gray-400">{files.length}/{MAX_POST_FILES}</span>{chev}
            </button>
            {business ? (
              product ? (
                <div className={row}>
                  <span className="w-9 h-9 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800 shrink-0">{product.image && <img src={product.image} alt="" className="w-full h-full object-cover" />}</span>
                  <span className="flex-1 min-w-0"><span className="block font-semibold truncate">{product.title}</span><span className="block text-xs text-gray-500">{formatPrice(product.price)}{fresh ? " · new product" : ""}</span></span>
                  <button onClick={() => { setProduct(null); setFresh(false); }} className="text-sm font-semibold text-red-500 px-2 py-2">Remove</button>
                </div>
              ) : (
                <>
                  <button onClick={openPicker} className={row}><span className="font-semibold flex-1">Attach a product from your store</span>{chev}</button>
                  <button onClick={() => { haptics.tap(); setSheet("new"); }} className={row}><span className="font-semibold flex-1">Create a new product for this post</span>{chev}</button>
                </>
              )
            ) : (
              <Link href="/settings/account" className={row}><span className="flex-1"><span className="block font-semibold">Selling something?</span><span className="block text-xs text-gray-500">Switch to a business account to attach products to posts</span></span>{chev}</Link>
            )}
            <div className="flex items-center justify-between px-4 h-12 border-t border-gray-100 dark:border-gray-800">
              <button onClick={() => setShowEmoji((v) => !v)} className="text-[15px] font-semibold text-[var(--accent)]">{showEmoji ? "Hide emoji" : "Emoji"}</button>
              <span className={`text-sm font-semibold ${left < 20 ? "text-red-500" : "text-gray-400"}`}>{left}</span>
            </div>
            {showEmoji && <div className="flex flex-wrap gap-1 px-3 pb-2">{EMOJIS.map((e) => <button key={e} onClick={() => setText((t) => (t + e).slice(0, MAX_CAPTION))} className="text-2xl w-10 h-10 rounded-lg active:bg-gray-100 dark:active:bg-gray-800">{e}</button>)}</div>}
            <div className="px-4 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <button onClick={share} disabled={posting || !dirty} className="w-full h-12 rounded-full bg-[var(--accent)] text-white text-[16px] font-bold disabled:opacity-40 press">{posting ? "Sharing..." : "Share"}</button>
            </div>
          </div>
        </div>
      </main>

      {sheet && (
        <div className="fixed inset-0 z-[400] flex items-end md:items-center justify-center" data-popover="composer-sheet">
          <div onClick={() => setSheet(null)} className="absolute inset-0 scrim anim-fade" />
          <div className="relative w-full md:max-w-[440px] max-h-[75dvh] overflow-y-auto overscroll-contain bg-[var(--app-bg)] rounded-t-[24px] md:rounded-3xl border border-[var(--glass-line)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] anim-sheet-calm md:anim-pop">
            {sheet === "pick" ? (
              <>
                <p className="text-center font-bold mb-3">Choose a product</p>
                {catalog === null ? <p className="text-center text-sm text-gray-500 py-6">Loading...</p> : catalog.length === 0 ? <p className="text-center text-sm text-gray-500 py-6">No products in your store yet. Create one for this post instead.</p> : catalog.map((p) => (
                  <button key={p.id} onClick={() => { setProduct(p); setFresh(false); setSheet(null); }} className="w-full flex items-center gap-3 py-2 text-left active:opacity-60">
                    <span className="w-12 h-12 rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-800 shrink-0">{p.image && <img src={p.image} alt="" className="w-full h-full object-cover" />}</span>
                    <span className="min-w-0 flex-1"><span className="block font-semibold truncate">{p.title}</span><span className="block text-sm text-gray-500">{formatPrice(p.price)}</span></span>
                  </button>
                ))}
              </>
            ) : (
              <>
                <p className="text-center font-bold mb-3">New product</p>
                <div className="space-y-2.5">
                  <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Product name" className="w-full h-11 px-4 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent text-[16px]" />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} inputMode="decimal" placeholder="Price (₦)" className="h-11 px-4 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent text-[16px]" />
                    <input value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} inputMode="numeric" placeholder="In stock" className="h-11 px-4 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent text-[16px]" />
                  </div>
                  <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent text-[16px]">
                    <option value="">Category</option>
                    {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                  </select>
                  <p className="text-xs text-gray-500">The first photo of this post becomes the product picture. You can add sizes and more details later in your dashboard.</p>
                  {error && <p className="text-sm text-red-500">{error}</p>}
                  <button onClick={useDraft} className="w-full h-12 rounded-full bg-[var(--accent)] text-white font-bold press">Attach to post</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {editing !== null && files[editing] && <PostMediaEditor file={files[editing]} onCancel={() => setEditing(null)} onDone={(f) => { setFiles((all) => all.map((x, i) => (i === editing ? f : x))); setEditing(null); }} />}
      <input ref={fileRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
    </div>
  );
}
