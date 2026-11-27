"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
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
import VideoEditor from "@/features/media/VideoEditor";
import { haptics } from "@/lib/haptics";

const MAX_VARIATIONS = 8;

type Pick = { id: string; title: string; price: number; image: string | null };

const I = {
  photo: "M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z",
  tag: "M7 7h.01M7 3h5a1.99 1.99 0 011.414.586l7 7a2 2 0 010 2.828l-5 5a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z",
  plus: "M12 4v16m8-8H4",
  store: "M3 9l1-5h16l1 5M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0M5 21V12m14 9V12M9 21v-5h6v5",
  edit: "M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z",
  smile: "M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  close: "M6 18L18 6M6 6l12 12",
  left: "M15 19l-7-7 7-7",
  right: "M9 5l7 7-7 7",
};
const Ico = ({ d, className = "w-5 h-5", w = 1.9 }: { d: string; className?: string; w?: number }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={w} d={d} /></svg>
);

/**
 * The post page: one big preview of your media (swipe through it), a strip of small pictures to jump around, edit on every photo and video,
 * then the caption and what to add. Business accounts can attach a product or create one with simple variations (just photos).
 */
export default function CreatePage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [me, setMe] = useState<any>(null);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<{ url: string; video: boolean }[]>([]);
  const [active, setActive] = useState(0);
  const [posting, setPosting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [sheet, setSheet] = useState<null | "pick" | "new">(null);
  const [catalog, setCatalog] = useState<Pick[] | null>(null);
  const [product, setProduct] = useState<Pick | null>(null);
  const [draft, setDraft] = useState({ title: "", price: "", stock: "10", category: "" });
  const [variations, setVariations] = useState<File[]>([]);
  const [variationUrls, setVariationUrls] = useState<string[]>([]);
  const [fresh, setFresh] = useState(false); // the attached product is the new one from the form
  const fileRef = useRef<HTMLInputElement>(null);
  const varRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const slides = useRef<HTMLDivElement>(null);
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
    const list = variations.map((f) => URL.createObjectURL(f));
    setVariationUrls(list);
    return () => list.forEach((u) => URL.revokeObjectURL(u));
  }, [variations]);
  useEffect(() => { if (active > Math.max(0, files.length - 1)) setActive(Math.max(0, files.length - 1)); }, [files.length, active]);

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
    if (dirty && !(await confirmAsk({ title: "Discard this post?", body: "Your changes will be lost.", confirmLabel: "Discard", confirmHint: "Your photos, videos and words will be removed", danger: true }))) return;
    router.back();
  };

  const move = (i: number, dir: -1 | 1) => setFiles((f) => { const j = i + dir; if (j < 0 || j >= f.length) return f; const c = [...f]; [c[i], c[j]] = [c[j], c[i]]; haptics.select(); return c; });
  const goTo = (i: number) => { setActive(i); const el = slides.current; if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" }); };
  const addFiles = (list: FileList) => {
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"));
    if (picked.length === 0) return setError("Please choose photos or videos.");
    setError("");
    setFiles((prev) => [...prev, ...picked].slice(0, MAX_POST_FILES));
  };
  const addVariations = (list: FileList) => {
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/"));
    setVariations((v) => [...v, ...picked].slice(0, MAX_VARIATIONS));
  };

  const share = async () => {
    if (!me?.id || posting || !dirty) return;
    if (fresh && !files.some((f) => f.type.startsWith("image/"))) return setError("Add a photo first. It becomes the picture of your new product.");
    setPosting(true);
    setProgress(0.02);
    setError("");
    try {
      await createPost(supabase, me.id, text, files, fresh && storeId
        ? { newProduct: { storeId, title: draft.title, price: parseFloat(draft.price), category: draft.category, stock: parseInt(draft.stock) || 0, variations }, onProgress: setProgress }
        : { productId: product?.id || null, onProgress: setProgress });
      window.dispatchEvent(new Event("parrel:post-created"));
      router.replace("/profile");
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Could not share your post. Please try again.");
      setPosting(false);
    }
  };

  const left = MAX_CAPTION - text.length;
  const card = "rounded-2xl bg-black/[0.03] dark:bg-[#0A084B]/60";
  const row = "w-full flex items-center gap-3 px-4 min-h-[60px] text-left active:bg-black/5 dark:active:bg-white/5 rounded-2xl";
  const chev = <Ico d={I.right} className="w-5 h-5 text-gray-400 shrink-0" w={2} />;
  const iconBubble = "w-10 h-10 rounded-full bg-black/[0.05] dark:bg-white/10 flex items-center justify-center shrink-0";
  const cur = previews[active];

  return (
    <div className="flex flex-col md:flex-row min-h-[100dvh] bg-white md:bg-gray-100 dark:bg-[#000017]">
      <div className="max-md:hidden contents"><Navbar hideBottom /></div>
      <main className="flex-1 min-w-0 flex md:items-start md:justify-center md:py-10 md:px-6">
        <div className="w-full md:max-w-[640px] flex flex-col min-h-[100dvh] md:min-h-[560px] bg-[var(--app-bg)] md:rounded-3xl md:border border-gray-200 dark:border-[#0A084B] md:shadow-sm">
          {/* Top: Cancel on the left, the Post pill on the right (the X composer) */}
          <div className="sticky top-0 z-30 flex items-center justify-between px-4 h-14 pt-[env(safe-area-inset-top,0px)] box-content glass-bar md:rounded-t-3xl">
            <button onClick={cancel} className="h-10 text-[17px] font-semibold active:opacity-50">Cancel</button>
            <button onClick={share} disabled={posting || !dirty} className="relative h-10 min-w-[84px] px-5 rounded-full bg-[var(--accent)] text-white text-[16px] font-extrabold disabled:opacity-45 press overflow-hidden">
              {posting && <span aria-hidden className="absolute inset-y-0 left-0 bg-white/25 transition-[width] duration-300" style={{ width: `${Math.round(progress * 100)}%` }} />}
              <span className="relative">{posting ? `${Math.round(progress * 100)}%` : "Post"}</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 pt-3 pb-6">
            {/* Avatar and the caption */}
            <div className="flex gap-3">
              <Avatar url={me?.avatar_url} name={me?.username} size={44} />
              <textarea
                ref={areaRef}
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, MAX_CAPTION))}
                rows={2}
                autoFocus={files.length === 0}
                placeholder="What's on your mind?"
                style={{ outline: "none", border: "none", boxShadow: "none" }}
                className="flex-1 min-w-0 bg-transparent resize-none text-[21px] leading-snug font-medium placeholder:text-gray-400 placeholder:font-semibold pt-2 min-h-[56px]"
              />
            </div>

            {/* Media under the caption, each with a close button on top and the pencil at the bottom */}
            {files.length > 0 && (
              <div ref={slides} onScroll={(e) => { const el = e.currentTarget; const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth * 0.8)); if (i !== active) setActive(Math.min(i, previews.length - 1)); }} className="mt-3 ml-[56px] flex gap-2.5 overflow-x-auto snap-x snap-mandatory no-scrollbar">
                {previews.map((p, i) => (
                  <div key={p.url} className={`relative shrink-0 snap-start rounded-[22px] overflow-hidden bg-black ${previews.length > 1 ? "w-[78%]" : "w-full"} aspect-[4/5] max-h-[52dvh]`}>
                    {p.video ? <video src={p.url} muted loop playsInline autoPlay className="absolute inset-0 w-full h-full object-cover" /> : <img src={p.url} alt="" className="absolute inset-0 w-full h-full object-cover" />}
                    <button onClick={() => { haptics.select(); setFiles((f) => f.filter((_, idx) => idx !== i)); setActive(0); }} aria-label="Remove" className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/70 text-white flex items-center justify-center press"><Ico d={I.close} className="w-[18px] h-[18px]" w={2.8} /></button>
                    <button onClick={() => { haptics.tap(); setEditing(i); }} aria-label={p.video ? "Edit video" : "Edit photo"} className="absolute bottom-3 left-1/2 -translate-x-1/2 w-12 h-12 rounded-full bg-black/70 text-white flex items-center justify-center press"><Ico d={I.edit} className="w-[22px] h-[22px]" w={2} /></button>
                    {p.video && <span className="absolute bottom-3.5 left-3 text-[11px] font-bold bg-black/70 text-white rounded-full px-2.5 py-1">VIDEO</span>}
                  </div>
                ))}
              </div>
            )}

            {/* Product: one link under the media, like Tag people. Creating a new product is inside it. */}
            <div className="mt-3 ml-[56px]">
              {business && product ? (
                <div className="flex items-center gap-3 rounded-2xl border border-[var(--glass-line)] p-2.5">
                  <span className="w-12 h-12 rounded-xl overflow-hidden bg-gray-100 dark:bg-white/10 shrink-0">{product.image && <img src={product.image} alt="" className="w-full h-full object-cover" />}</span>
                  <span className="flex-1 min-w-0"><span className="block font-bold truncate">{product.title}</span><span className="block text-[13px] text-gray-500">{formatPrice(product.price)}{fresh ? `, new${variations.length ? `, ${variations.length} photo${variations.length === 1 ? "" : "s"}` : ""}` : ""}</span></span>
                  <button onClick={() => { haptics.select(); setProduct(null); setFresh(false); }} aria-label="Remove product" className="w-9 h-9 rounded-full bg-black/10 dark:bg-white/10 flex items-center justify-center press"><Ico d={I.close} className="w-4 h-4" w={2.6} /></button>
                </div>
              ) : business ? (
                <button onClick={openPicker} className="h-11 flex items-center gap-3 text-[var(--accent)] font-bold text-[17px] active:opacity-60"><Ico d={I.store} className="w-6 h-6" w={1.8} />Attach a product</button>
              ) : (
                <Link href="/settings/account" className="h-11 flex items-center gap-3 text-[var(--accent)] font-bold text-[17px] active:opacity-60"><Ico d={I.store} className="w-6 h-6" w={1.8} />Attach a product</Link>
              )}
            </div>
            {error && <p className="mt-3 ml-[56px] text-sm text-red-500">{error}</p>}
          </div>

          {/* Bottom: who can see it, then the toolbar with the counter ring */}
          <div className="shrink-0 pb-[max(0rem,env(safe-area-inset-bottom))] md:rounded-b-3xl">
            <div className="px-4 h-11 flex items-center gap-2 text-[var(--accent)] text-[15px] font-bold"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M12 21a9 9 0 100-18 9 9 0 000 18zM3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 010 18M12 3a14 14 0 000 18" /></svg>Everyone can see this</div>
            <div className="h-14 px-4 border-t border-[var(--glass-line)] flex items-center gap-1">
              <button onClick={() => { haptics.tap(); fileRef.current?.click(); }} disabled={files.length >= MAX_POST_FILES} aria-label="Add photos or videos" className="w-11 h-11 flex items-center justify-center text-[var(--accent)] active:opacity-50 disabled:opacity-35"><Ico d={I.photo} className="w-[26px] h-[26px]" w={1.8} /></button>
              <button onClick={() => { haptics.tap(); (document.getElementById("cam-input") as HTMLInputElement | null)?.click(); }} disabled={files.length >= MAX_POST_FILES} aria-label="Take a photo or video" className="w-11 h-11 flex items-center justify-center text-[var(--accent)] active:opacity-50 disabled:opacity-35"><svg className="w-[26px] h-[26px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9zM15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg></button>
              <span className="flex-1 text-[13px] font-semibold text-gray-400">{files.length > 0 ? `${files.length}/${MAX_POST_FILES}` : ""}</span>
              <span aria-label={`${left} characters left`} className="relative w-7 h-7 flex items-center justify-center">
                <svg className="w-7 h-7 -rotate-90" viewBox="0 0 28 28"><circle cx="14" cy="14" r="10" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-gray-300 dark:text-white/15" /><circle cx="14" cy="14" r="10" fill="none" strokeWidth="2.5" strokeLinecap="round" stroke={left < 20 ? "#ef4444" : "var(--accent)"} strokeDasharray={`${(text.length / MAX_CAPTION) * 62.83} 62.83`} /></svg>
                {left < 20 && <span className="absolute text-[10px] font-bold tabular-nums">{left}</span>}
              </span>
            </div>
          </div>
          <input id="cam-input" type="file" accept="image/*,video/*" capture="environment" className="hidden" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
        </div>
      </main>

      {sheet === "pick" && (
        <div className="fixed inset-0 z-[400] flex items-end md:items-center justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" data-popover="composer-sheet" onClick={() => setSheet(null)}>
          <div className="absolute inset-0 scrim anim-fade" />
          <div onClick={(e) => e.stopPropagation()} className="relative w-full md:max-w-[440px] max-h-[78dvh] overflow-y-auto overscroll-contain no-scrollbar glass-pop rounded-[28px] p-4 anim-sheet-calm md:anim-pop">
            {sheet === "pick" ? (
              <>
                <p className="text-center font-bold mb-3">Attach a product</p>
                <button onClick={() => { haptics.tap(); setSheet("new"); }} className="w-full flex items-center gap-3 py-2 mb-1 text-left active:opacity-60">
                  <span className="w-12 h-12 rounded-xl bg-[var(--accent)]/15 text-[var(--accent)] flex items-center justify-center shrink-0"><Ico d={I.tag} className="w-6 h-6" /></span>
                  <span className="flex-1 font-semibold text-[var(--accent)]">Create a new product</span>
                </button>
                {catalog === null ? <p className="text-center text-sm text-gray-500 py-6">Loading...</p> : catalog.length === 0 ? <p className="text-center text-sm text-gray-500 py-6">No products in your store yet.</p> : catalog.map((p) => (
                  <button key={p.id} onClick={() => { setProduct(p); setFresh(false); setSheet(null); }} className="w-full flex items-center gap-3 py-2 text-left active:opacity-60">
                    <span className="w-12 h-12 rounded-xl overflow-hidden bg-gray-100 dark:bg-white/10 shrink-0">{p.image && <img src={p.image} alt="" className="w-full h-full object-cover" />}</span>
                    <span className="min-w-0 flex-1"><span className="block font-semibold truncate">{p.title}</span><span className="block text-sm text-gray-500">{formatPrice(p.price)}</span></span>
                  </button>
                ))}
              </>
            ) : null}
          </div>
        </div>
      )}
      {/* New product: its own page, like the product details screen (photos, title, price) */}
      {sheet === "new" && (
        <div className="fixed inset-0 z-[400] bg-[var(--app-bg)] text-[var(--app-text)] flex flex-col anim-fade" role="dialog" aria-modal="true" aria-label="Product details">
          <div className="shrink-0 grid grid-cols-[1fr_auto_1fr] items-center px-4 h-14 pt-[env(safe-area-inset-top,0px)] box-content glass-bar">
            <button onClick={() => setSheet(null)} className="justify-self-start h-10 text-[17px] font-semibold text-[var(--accent)] active:opacity-50">Cancel</button>
            <p className="text-[17px] font-extrabold">Product details</p>
            <button onClick={useDraft} disabled={!draft.title.trim() || !draft.price.trim()} className="justify-self-end h-10 text-[17px] font-extrabold text-[var(--accent)] disabled:opacity-35 active:opacity-50">Done</button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 pt-6 pb-10 max-w-xl w-full mx-auto">
            <h2 className="text-center text-[26px] font-extrabold tracking-tight">Get orders from posts</h2>
            <p className="text-center text-[15px] text-gray-500 mt-2">This adds a button to your post that lets customers place orders.</p>

            <p className="mt-8 text-[17px] font-extrabold">Photos</p>
            <div className="mt-3 flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {variationUrls.map((u, i) => (
                <div key={u} className="relative shrink-0 w-24 h-24 rounded-2xl overflow-hidden">
                  <img src={u} alt="" className="w-full h-full object-cover" />
                  <button onClick={() => setVariations((v) => v.filter((_, idx) => idx !== i))} aria-label="Remove photo" className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center"><Ico d={I.close} className="w-3.5 h-3.5" w={3} /></button>
                </div>
              ))}
              {variations.length < MAX_VARIATIONS && <button onClick={() => varRef.current?.click()} aria-label="Add photos" className="shrink-0 w-24 h-24 rounded-2xl border border-gray-400/60 flex items-center justify-center active:opacity-60"><Ico d={I.plus} className="w-9 h-9" w={1.4} /></button>}
            </div>
            <p className="mt-2 text-[14px] text-gray-500">Add photos – {variations.length}/{MAX_VARIATIONS}</p>

            <p className="mt-8 text-[17px] font-extrabold">Title</p>
            <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Add a title for your product" style={{ outline: "none", boxShadow: "none" }} className="mt-2 w-full h-12 bg-transparent text-[18px] border-0 border-b border-gray-500/40 rounded-none" />

            <p className="mt-8 text-[17px] font-extrabold">Price</p>
            <input value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} inputMode="decimal" placeholder="₦0.00" style={{ outline: "none", boxShadow: "none" }} className="mt-2 w-full h-12 bg-transparent text-[18px] border-0 border-b border-gray-500/40 rounded-none" />

            <div className="grid grid-cols-2 gap-5 mt-8">
              <div><p className="text-[17px] font-extrabold">In stock</p><input value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} inputMode="numeric" placeholder="1" style={{ outline: "none", boxShadow: "none" }} className="mt-2 w-full h-12 bg-transparent text-[18px] border-0 border-b border-gray-500/40 rounded-none" /></div>
              <div><p className="text-[17px] font-extrabold">Category</p>
                <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className="mt-2 w-full h-12 bg-transparent text-[18px] border-0 border-b border-gray-500/40 rounded-none">
                  <option value="">Choose</option>
                  {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                </select>
              </div>
            </div>
            <p className="mt-6 text-[13px] text-gray-500">The first photo of your post is the product picture. Names, prices and stock for each photo can be set later in your store dashboard.</p>
            {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
          </div>
        </div>
      )}
      {editing !== null && files[editing] && (files[editing].type.startsWith("video/")
        ? <VideoEditor file={files[editing]} fileName={files[editing].name} onCancel={() => setEditing(null)} onDone={(f) => { setFiles((all) => all.map((x, i) => (i === editing ? f : x))); setEditing(null); }} />
        : <PostMediaEditor file={files[editing]} onCancel={() => setEditing(null)} onDone={(f) => { setFiles((all) => all.map((x, i) => (i === editing ? f : x))); setEditing(null); }} />)}
      <input ref={fileRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
      <input ref={varRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { if (e.target.files) addVariations(e.target.files); e.target.value = ""; }} />
    </div>
  );
}
