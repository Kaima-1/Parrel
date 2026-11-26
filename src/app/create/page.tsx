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
          <div className="sticky top-0 z-30 flex items-center justify-between px-3 h-12 pt-[env(safe-area-inset-top,0px)] box-content glass-bar md:rounded-t-3xl">
            <button onClick={cancel} aria-label="Close" className="w-10 h-10 rounded-full flex items-center justify-center active:opacity-50"><Ico d={I.close} className="w-6 h-6" w={2.2} /></button>
            <h1 className="text-[16px] font-extrabold tracking-tight">New post</h1>
            <span className="w-10" aria-hidden />
          </div>

          <div className="flex-1 px-4 pt-2 pb-6 space-y-4">
            {/* Stage: your media first, big, like a finished post */}
            {files.length === 0 ? (
              <div className="relative overflow-hidden rounded-[32px] min-h-[320px] flex flex-col items-center justify-center text-center px-6 py-10 text-white" style={{ background: "linear-gradient(150deg, #5A001C 0%, #2A0A4F 55%, #0A084B 100%)" }}>
                <span aria-hidden className="absolute -top-16 -right-10 w-56 h-56 rounded-full bg-white/10 blur-3xl" />
                <span aria-hidden className="absolute -bottom-20 -left-10 w-64 h-64 rounded-full bg-[var(--accent)]/30 blur-3xl" />
                <span className="relative w-16 h-16 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center"><Ico d={I.photo} className="w-8 h-8" w={1.6} /></span>
                <p className="relative mt-4 text-[22px] font-extrabold tracking-tight">Share something new</p>
                <p className="relative mt-1 text-[14px] text-white/75 max-w-[260px]">Add up to {MAX_POST_FILES} photos or videos, then edit each one before it goes out.</p>
                <button onClick={() => { haptics.tap(); fileRef.current?.click(); }} className="relative mt-6 h-12 px-7 rounded-full bg-white text-[#5A001C] text-[15px] font-extrabold press shadow-lg">Choose photos or videos</button>
                <p className="relative mt-3 text-[12.5px] text-white/60">or just write something below</p>
              </div>
            ) : (
              <div>
                <div className="relative">
                  <div ref={slides} onScroll={(e) => { const el = e.currentTarget; const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth)); if (i !== active) setActive(i); }} className="flex overflow-x-auto snap-x snap-mandatory rounded-[32px] no-scrollbar bg-black">
                    {previews.map((p) => (
                      <div key={p.url} className="relative shrink-0 w-full snap-center aspect-[4/5] max-h-[56dvh]">
                        {p.video ? <video src={p.url} muted loop playsInline autoPlay className="absolute inset-0 w-full h-full object-contain" /> : <img src={p.url} alt="" className="absolute inset-0 w-full h-full object-contain" />}
                      </div>
                    ))}
                  </div>
                  <span className="absolute top-3.5 left-3.5 h-8 px-3 rounded-full bg-black/45 backdrop-blur-md text-white text-[12.5px] font-bold flex items-center">{active + 1} / {previews.length}</span>
                  <button onClick={() => { setFiles((f) => f.filter((_, idx) => idx !== active)); haptics.select(); }} aria-label="Remove this one" className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/45 backdrop-blur-md text-white flex items-center justify-center press"><Ico d={I.close} className="w-4 h-4" w={2.6} /></button>
                  {/* Tools, glass, on the picture */}
                  <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
                    <button onClick={() => { haptics.tap(); setEditing(active); }} className="h-10 px-4 rounded-full bg-black/45 backdrop-blur-xl border border-white/15 text-white text-[14px] font-bold flex items-center gap-2 press"><Ico d={I.edit} className="w-[18px] h-[18px]" w={2.1} />{cur?.video ? "Edit video" : "Edit photo"}</button>
                    <div className="flex items-center gap-1.5">
                      {active > 0 && <button onClick={() => { move(active, -1); goTo(active - 1); }} aria-label="Move earlier" className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-xl border border-white/15 text-white flex items-center justify-center press"><Ico d={I.left} className="w-4 h-4" w={2.6} /></button>}
                      {active < previews.length - 1 && <button onClick={() => { move(active, 1); goTo(active + 1); }} aria-label="Move later" className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-xl border border-white/15 text-white flex items-center justify-center press"><Ico d={I.right} className="w-4 h-4" w={2.6} /></button>}
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
                  {previews.map((p, i) => (
                    <button key={p.url} onClick={() => goTo(i)} aria-label={`Show item ${i + 1}`} className={`relative shrink-0 w-14 h-14 rounded-2xl overflow-hidden transition-all ${i === active ? "ring-2 ring-[var(--accent)] scale-100" : "opacity-55 scale-95"}`}>
                      {p.video ? <video src={p.url} muted playsInline className="w-full h-full object-cover" /> : <img src={p.url} alt="" className="w-full h-full object-cover" />}
                      {p.video && <span className="absolute bottom-0.5 right-0.5 text-[9px] font-bold bg-black/70 text-white rounded px-1">VIDEO</span>}
                    </button>
                  ))}
                  {files.length < MAX_POST_FILES && (
                    <button onClick={() => fileRef.current?.click()} aria-label="Add more" className="shrink-0 w-14 h-14 rounded-2xl bg-black/[0.05] dark:bg-[#0A084B] text-[var(--accent)] flex items-center justify-center press"><Ico d={I.plus} className="w-6 h-6" w={2.2} /></button>
                  )}
                  <span className="ml-auto pl-2 shrink-0 text-[12.5px] font-semibold text-gray-400">{files.length}/{MAX_POST_FILES}</span>
                </div>
              </div>
            )}

            {/* Caption */}
            <div className="rounded-[28px] bg-black/[0.04] dark:bg-[#0A084B] p-4">
              <div className="flex gap-3">
                <Avatar url={me?.avatar_url} name={me?.username} size={40} />
                <textarea
                  ref={areaRef}
                  value={text}
                  onChange={(e) => setText(e.target.value.slice(0, MAX_CAPTION))}
                  rows={2}
                  placeholder={files.length ? "Write a caption..." : "What's on your mind?"}
                  style={{ outline: "none", border: "none", boxShadow: "none" }}
                  className="flex-1 min-w-0 bg-transparent resize-none text-[17px] leading-snug placeholder:text-gray-400 pt-2 min-h-[64px]"
                />
              </div>
              <p className={`text-right text-[13px] font-semibold ${left < 20 ? "text-red-500" : "text-gray-400"}`}>{left}</p>
            </div>

            {/* Product: one button. Creating a new product lives inside it. */}
            <div className="rounded-[28px] bg-black/[0.04] dark:bg-[#0A084B] overflow-hidden">
              {business ? (
                product ? (
                  <div className="flex items-center gap-3 px-4 min-h-[68px]">
                    <span className="w-12 h-12 rounded-2xl overflow-hidden bg-gray-100 dark:bg-white/10 shrink-0">{product.image && <img src={product.image} alt="" className="w-full h-full object-cover" />}</span>
                    <span className="flex-1 min-w-0"><span className="block font-semibold truncate">{product.title}</span><span className="block text-[12.5px] text-gray-500">{formatPrice(product.price)}{fresh ? `, new product${variations.length ? `, ${variations.length} variation${variations.length === 1 ? "" : "s"}` : ""}` : ""}</span></span>
                    <button onClick={() => { haptics.select(); setProduct(null); setFresh(false); }} className="h-9 px-3 rounded-full text-[14px] font-bold text-red-500 press">Remove</button>
                  </div>
                ) : (
                  <button onClick={openPicker} className="w-full flex items-center gap-3 px-4 min-h-[64px] text-left active:bg-black/5 dark:active:bg-white/5">
                    <span className="w-10 h-10 rounded-full bg-[var(--accent)]/15 text-[var(--accent)] flex items-center justify-center shrink-0"><Ico d={I.store} /></span>
                    <span className="flex-1 font-semibold">Attach a product</span>{chev}
                  </button>
                )
              ) : (
                <Link href="/settings/account" className="w-full flex items-center gap-3 px-4 min-h-[64px] text-left active:bg-black/5 dark:active:bg-white/5">
                  <span className="w-10 h-10 rounded-full bg-[var(--accent)]/15 text-[var(--accent)] flex items-center justify-center shrink-0"><Ico d={I.store} /></span>
                  <span className="flex-1 font-semibold">Attach a product</span>{chev}
                </Link>
              )}
            </div>
            {error && <p className="px-1 text-sm text-red-500">{error}</p>}
          </div>

          <div className="mt-auto sticky bottom-0 z-20 glass-bar px-4 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] md:rounded-b-3xl">
            <button onClick={share} disabled={posting || !dirty} className="relative w-full h-[52px] rounded-full bg-[var(--accent)] text-white text-[16px] font-extrabold disabled:opacity-40 press overflow-hidden shadow-[0_10px_30px_-10px_var(--accent)]">
              {posting && <span aria-hidden className="absolute inset-y-0 left-0 bg-white/25 transition-[width] duration-300" style={{ width: `${Math.round(progress * 100)}%` }} />}
              <span className="relative">{posting ? `Sharing ${Math.round(progress * 100)}%` : "Share"}</span>
            </button>
          </div>
        </div>
      </main>

      {sheet && (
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
            ) : (
              <>
                <p className="text-center font-bold mb-3">New product</p>
                <div className="space-y-2.5">
                  <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Product name" className="w-full h-11 px-4 rounded-xl border border-gray-300 dark:border-[#0A084B] bg-transparent text-[16px]" />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} inputMode="decimal" placeholder="Price (₦)" className="h-11 px-4 rounded-xl border border-gray-300 dark:border-[#0A084B] bg-transparent text-[16px]" />
                    <input value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} inputMode="numeric" placeholder="In stock" className="h-11 px-4 rounded-xl border border-gray-300 dark:border-[#0A084B] bg-transparent text-[16px]" />
                  </div>
                  <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-gray-300 dark:border-[#0A084B] bg-transparent text-[16px]">
                    <option value="">Category</option>
                    {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                  </select>

                  {/* Variations: just a photo for each. Names, prices and stock per variation are set later in store management. */}
                  <div>
                    <p className="text-sm font-semibold">Variations <span className="font-normal text-gray-500">(optional)</span></p>
                    <p className="text-xs text-gray-500 mb-2">Add a photo for each colour or style. You can name them and set details later in your dashboard.</p>
                    <div className="flex gap-2 flex-wrap">
                      {variationUrls.map((u, i) => (
                        <div key={u} className="relative w-16 h-16 rounded-xl overflow-hidden">
                          <img src={u} alt="" className="w-full h-full object-cover" />
                          <button onClick={() => setVariations((v) => v.filter((_, idx) => idx !== i))} aria-label="Remove variation" className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"><Ico d={I.close} className="w-3 h-3" w={3} /></button>
                        </div>
                      ))}
                      {variations.length < MAX_VARIATIONS && <button onClick={() => varRef.current?.click()} aria-label="Add a variation photo" className="w-16 h-16 rounded-xl border-2 border-dashed border-gray-300 dark:border-[#0A084B] text-gray-400 flex items-center justify-center"><Ico d={I.plus} className="w-6 h-6" w={2} /></button>}
                    </div>
                  </div>
                  <p className="text-xs text-gray-500">The first photo of this post becomes the product picture.</p>
                  {error && <p className="text-sm text-red-500">{error}</p>}
                  <button onClick={useDraft} className="w-full h-12 rounded-full bg-[var(--accent)] text-white font-bold press">Attach to post</button>
                </div>
              </>
            )}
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
