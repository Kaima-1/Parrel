"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { loginUrl } from "@/lib/auth";
import { uploadMedia, isVideoUrl } from "@/lib/social";
import { timeAgo } from "@/lib/time";
import Avatar from "@/components/ui/Avatar";
import Stars from "@/components/ui/Stars";
import BottomSheet from "@/components/ui/BottomSheet";
import ReviewReply from "@/features/shop/ReviewReply";
import AttachmentViewer from "@/features/chat/media/AttachmentViewer";
import type { Attachment } from "@/features/chat/media/types";
import { STAR_D, PLAY_D } from "@/components/ui/icons";

import CachedImage from "@/components/ui/CachedImage";
// Ratings and reviews laid out like the App Store: a big average with a bar for each star count, a row of "Most Helpful"
// review cards you swipe through, See All, and a Write a Review sheet where buyers can add photos and videos.
type SortKey = "helpful" | "recent" | "high" | "low";
const SORTS: { key: SortKey; label: string }[] = [{ key: "helpful", label: "Most helpful" }, { key: "recent", label: "Most recent" }, { key: "high", label: "Highest" }, { key: "low", label: "Lowest" }];
const MAX_MEDIA = 4;

const mediaItems = (urls: string[]): Attachment[] => urls.map((url) => ({ url, kind: isVideoUrl(url) ? "video" : "image" }));

interface Props { productId: string; me: any; isOwner: boolean; variantNames: string[] }

export default function Reviews({ productId, me, isOwner, variantNames }: Props) {
  const supabase = createClient();
  const router = useRouter();
  const [reviews, setReviews] = useState<any[]>([]);
  const [helpful, setHelpful] = useState<Record<string, { n: number; mine: boolean }>>({});
  const [loaded, setLoaded] = useState(false);
  const [all, setAll] = useState(false);
  const [selectedReview, setSelectedReview] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const [canReview, setCanReview] = useState(true);
  const [sort, setSort] = useState<SortKey>("helpful");
  const [viewer, setViewer] = useState<{ items: Attachment[]; start: number } | null>(null);

  const load = async () => {
    const { data } = await supabase.from("product_reviews").select("*, profiles ( id, username, display_name, avatar_url )").eq("product_id", productId).order("created_at", { ascending: false });
    const rows = (data || []).map((r: any) => ({ ...r, profiles: Array.isArray(r.profiles) ? r.profiles[0] : r.profiles }));
    setReviews(rows);
    if (rows.length) {
      const { data: h } = await supabase.from("review_helpful").select("review_id, user_id").in("review_id", rows.map((r: any) => r.id));
      const map: Record<string, { n: number; mine: boolean }> = {};
      (h || []).forEach((x: any) => { const c = map[x.review_id] || { n: 0, mine: false }; c.n += 1; if (x.user_id === me?.id) c.mine = true; map[x.review_id] = c; });
      setHelpful(map);
    }
    setLoaded(true);
  };
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [productId, me?.id]);
  useEffect(() => {
    if (!loaded) return;
    const id = new URLSearchParams(window.location.search).get("review");
    if (id && reviews.some((review) => review.id === id)) {
      setSelectedReview(id);
      setAll(true);
    }
    // Resolve the incoming link when the product reviews finish loading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, productId]);
  useEffect(() => {
    if (!all || !selectedReview) return;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(`full-review-${selectedReview}`);
      target?.scrollIntoView({ block: "start" });
      target?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [all, selectedReview]);
  const closeAll = () => {
    setAll(false);
    setSelectedReview(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has("review")) {
      url.searchParams.delete("review");
      window.history.replaceState(window.history.state, "", url);
    }
  };
  // Only buyers who received the product may review it (the database enforces this too)
  useEffect(() => {
    if (!me) return;
    supabase.rpc("can_review_product", { p_product: productId }).then(({ data, error }: any) => { if (!error) setCanReview(!!data); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, me?.id]);

  const mine = reviews.find((r) => r.user_id === me?.id);
  const stats = useMemo(() => {
    const n = reviews.length;
    const avg = n ? reviews.reduce((s, r) => s + r.rating, 0) / n : 0;
    return { n, avg, dist: [5, 4, 3, 2, 1].map((star) => ({ star, count: reviews.filter((r) => r.rating === star).length })) };
  }, [reviews]);

  const score = (r: any) => (helpful[r.id]?.n || 0) * 10 + (r.media_urls?.length || 0) * 2 + (r.body ? 1 : 0);
  const sorted = useMemo(() => {
    const list = [...reviews];
    if (sort === "recent") return list;
    if (sort === "high") return list.sort((a, b) => b.rating - a.rating);
    if (sort === "low") return list.sort((a, b) => a.rating - b.rating);
    return list.sort((a, b) => score(b) - score(a));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviews, sort, helpful]);

  const vote = async (r: any) => {
    if (!me) return router.push(loginUrl());
    if (r.user_id === me.id) return;
    const cur = helpful[r.id] || { n: 0, mine: false };
    setHelpful((h) => ({ ...h, [r.id]: { n: cur.n + (cur.mine ? -1 : 1), mine: !cur.mine } }));
    const { error } = cur.mine
      ? await supabase.from("review_helpful").delete().eq("review_id", r.id).eq("user_id", me.id)
      : await supabase.from("review_helpful").insert({ review_id: r.id, user_id: me.id });
    if (error) { console.error(error); setHelpful((h) => ({ ...h, [r.id]: cur })); }
  };

  const card = (r: any, wide = false) => (
    <article key={r.id} id={wide ? `full-review-${r.id}` : undefined} tabIndex={wide ? -1 : undefined} className={`${wide ? "w-full" : "w-[84%] sm:w-[360px] shrink-0 snap-start"} bg-white dark:bg-[#16146A] rounded-3xl p-4 border border-gray-200 dark:border-gray-800 flex flex-col gap-2 min-w-0`}>
      <div className="flex items-start justify-between gap-3">
        <h4 className="font-bold line-clamp-1">{r.title || (r.user_id === me?.id ? "My review" : "Review")}</h4>
        <span className="text-xs text-gray-500 shrink-0 pt-0.5">{timeAgo(r.created_at)}</span>
      </div>
      <div className="flex items-center gap-2 min-w-0">
        <Stars value={r.rating} size={14} />
        <span className="text-xs text-gray-500 truncate">{r.profiles?.username}{r.variant_name ? ` · ${r.variant_name}` : ""}</span>
        {r.verified_purchase && <span className="text-[10px] font-bold uppercase tracking-wider text-green-600 shrink-0">Verified purchase</span>}
      </div>
      {r.body && <p className={`text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words ${wide ? "" : "line-clamp-5"}`}>{r.body}</p>}
      {r.media_urls?.length > 0 && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar" data-no-swipe>
          {r.media_urls.map((u: string, i: number) => (
            <button key={u} onClick={() => setViewer({ items: mediaItems(r.media_urls), start: i })} className="relative w-20 h-20 shrink-0 rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-800">
              {isVideoUrl(u) ? <><video src={`${u}#t=0.1`} muted playsInline preload="metadata" className="w-full h-full object-cover" /><span className="absolute inset-0 flex items-center justify-center"><span className="w-7 h-7 rounded-full bg-black/55 flex items-center justify-center"><svg className="w-3.5 h-3.5 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d={PLAY_D} /></svg></span></span></> : <CachedImage src={u} alt="" loading="lazy" className="w-full h-full object-cover" />}
            </button>
          ))}
        </div>
      )}
      <ReviewReply review={r} isOwner={isOwner} onSaved={load} />
      <div className="mt-auto pt-1 flex items-center gap-2">
        <button onClick={() => vote(r)} aria-pressed={helpful[r.id]?.mine} disabled={r.user_id === me?.id} className={`h-9 px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-60 ${helpful[r.id]?.mine ? "bg-blue-500 text-white" : "bg-gray-100 dark:bg-white/10"}`}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5" /></svg>
          Helpful{helpful[r.id]?.n ? ` · ${helpful[r.id].n}` : ""}
        </button>
      </div>
    </article>
  );

  return (
    <section id="reviews" className="scroll-mt-20">
      <button onClick={() => setAll(true)} className="flex items-center gap-1 text-xl font-bold mb-3">Ratings &amp; Reviews<svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" /></svg></button>

      <div className="flex items-center gap-6">
        <div className="shrink-0">
          <p className="text-6xl font-black leading-none">{stats.n ? stats.avg.toFixed(1) : "–"}</p>
          <p className="text-sm text-gray-500 mt-1">out of 5</p>
        </div>
        <div className="flex-1 min-w-0">
          <div className="space-y-1">
            {stats.dist.map((d) => (
              <div key={d.star} className="flex items-center gap-2">
                <span className="flex w-14 justify-end gap-px">{Array.from({ length: d.star }).map((_, i) => <svg key={i} className="w-2 h-2 text-gray-400" fill="currentColor" viewBox="0 0 24 24"><path d={STAR_D} /></svg>)}</span>
                <div className="flex-1 h-1 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden"><div className="h-full bg-gray-500 dark:bg-gray-400 rounded-full" style={{ width: stats.n ? `${(d.count / stats.n) * 100}%` : "0%" }} /></div>
              </div>
            ))}
          </div>
          <p className="text-right text-sm font-semibold text-gray-500 mt-1">{stats.n} rating{stats.n === 1 ? "" : "s"}</p>
        </div>
      </div>

      {loaded && stats.n > 0 && (
        <>
          <div className="flex items-center justify-between mt-6 mb-2"><h3 className="font-bold">Most Helpful Reviews</h3><button onClick={() => setAll(true)} className="h-9 px-3 -mr-3 rounded-full text-sm font-semibold text-blue-500 active:bg-blue-500/10">See All</button></div>
          <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 pb-1 items-stretch" data-no-swipe>
            {[...reviews].sort((a, b) => score(b) - score(a)).slice(0, 8).map((r) => card(r))}
          </div>
        </>
      )}
      {loaded && stats.n === 0 && <p className="text-gray-500 mt-5">No reviews yet. Be the first to share your experience.</p>}

      {!isOwner && (!me || canReview || mine) && (
        <button onClick={() => (me ? setWriting(true) : router.push(loginUrl()))} className="mt-5 w-full sm:w-auto h-12 px-7 rounded-full bg-black dark:bg-white text-white dark:text-black font-bold text-sm active:opacity-80">{mine ? "Edit your review" : "Write a Review"}</button>
      )}
      {!isOwner && me && !canReview && !mine && <p className="mt-5 text-sm text-gray-500">Only buyers who received this product can review it.</p>}

      {all && (
        <BottomSheet onClose={closeAll} z={170} className="bg-gray-50 dark:bg-[#0A084B] text-gray-900 dark:text-white h-[88dvh] md:h-[80vh]" desktopClass="md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[520px]">
          <div className="px-5 pb-3 shrink-0">
            <div className="flex items-center justify-between"><h3 className="text-xl font-bold">Ratings &amp; Reviews</h3><button onClick={closeAll} aria-label="Close" className="w-10 h-10 -mr-2 rounded-full text-gray-500 flex items-center justify-center active:bg-gray-200 dark:active:bg-white/10"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 18L18 6M6 6l12 12" /></svg></button></div>
            <div className="flex gap-2 overflow-x-auto no-scrollbar mt-2">{SORTS.map((s) => <button key={s.key} onClick={() => setSort(s.key)} className={`h-9 px-4 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 ${sort === s.key ? "bg-black text-white dark:bg-white dark:text-black" : "bg-white dark:bg-[#16146A] border border-gray-200 dark:border-gray-800"}`}>{s.label}</button>)}</div>
          </div>
          <div data-sheet-scroll className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3 no-scrollbar">
            {sorted.length === 0 ? <p className="text-center text-gray-500 py-12">No reviews yet.</p> : sorted.map((r) => card(r, true))}
          </div>
        </BottomSheet>
      )}

      {writing && me && <WriteReview productId={productId} me={me} existing={mine} variantNames={variantNames} onClose={() => setWriting(false)} onSaved={() => { setWriting(false); load(); }} />}
      {viewer && <AttachmentViewer simple items={viewer.items} start={viewer.start} onClose={() => setViewer(null)} />}
    </section>
  );
}

function WriteReview({ productId, me, existing, variantNames, onClose, onSaved }: { productId: string; me: any; existing?: any; variantNames: string[]; onClose: () => void; onSaved: () => void }) {
  const supabase = createClient();
  const [rating, setRating] = useState<number>(existing?.rating || 0);
  const [title, setTitle] = useState<string>(existing?.title || "");
  const [body, setBody] = useState<string>(existing?.body || "");
  const [variant, setVariant] = useState<string>(existing?.variant_name || "");
  const [kept, setKept] = useState<string[]>(existing?.media_urls || []);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const previews = useMemo(() => files.map((f) => ({ url: URL.createObjectURL(f), video: f.type.startsWith("video/") })), [files]);
  const room = MAX_MEDIA - kept.length - files.length;

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files || []).filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/")).filter((f) => f.size <= 50 * 1024 * 1024);
    e.target.value = "";
    setFiles((prev) => [...prev, ...list].slice(0, MAX_MEDIA - kept.length));
  };

  const submit = async () => {
    if (rating < 1) return setError("Tap a star rating first.");
    setBusy(true); setError("");
    try {
      const urls: string[] = [];
      for (const f of files) urls.push(await uploadMedia(supabase, me.id, f, "review"));
      const payload = { product_id: productId, user_id: me.id, rating, title: title.trim() || null, body: body.trim() || null, media_urls: [...kept, ...urls], variant_name: variant || null };
      const { error: err } = existing ? await supabase.from("product_reviews").update(payload).eq("id", existing.id) : await supabase.from("product_reviews").insert(payload);
      if (err) throw err;
      onSaved();
    } catch (err: any) {
      console.error(err);
      setError(/Only buyers/.test(String(err?.message)) ? "Only buyers who received this product can review it." : /column|media_urls|title/.test(String(err?.message)) ? "Run the latest SQL (072) first, then try again." : "Could not save your review.");
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!existing) return;
    setBusy(true);
    await supabase.from("product_reviews").delete().eq("id", existing.id);
    onSaved();
  };

  return (
    <BottomSheet onClose={onClose} z={180} className="bg-white dark:bg-[#16146A] text-gray-900 dark:text-white max-h-[92dvh]" desktopClass="md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[480px]">
      <div className="px-5 pb-2 flex items-center justify-between shrink-0">
        <span className="w-12" aria-hidden />
        <h3 className="font-bold text-lg">{existing ? "Edit Review" : "Write a Review"}</h3>
        <button onClick={submit} disabled={busy || rating < 1} className="h-10 px-1 text-blue-500 font-bold disabled:opacity-40">{busy ? "Saving" : "Send"}</button>
      </div>
      <div data-sheet-scroll className="overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 no-scrollbar">
        <div className="flex justify-center gap-1.5 py-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} onClick={() => setRating(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} className="p-1 active:scale-110 transition-transform">
              <svg className={`w-10 h-10 ${n <= rating ? "text-amber-400" : "text-gray-300 dark:text-gray-600"}`} fill="currentColor" viewBox="0 0 24 24"><path d={STAR_D} /></svg>
            </button>
          ))}
        </div>
        {variantNames.length > 0 && (
          <div className="flex gap-2 overflow-x-auto no-scrollbar">{variantNames.map((v) => <button key={v} onClick={() => setVariant(variant === v ? "" : v)} className={`h-9 px-4 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 border ${variant === v ? "bg-black text-white dark:bg-white dark:text-black border-transparent" : "border-gray-200 dark:border-gray-700"}`}>{v}</button>)}</div>
        )}
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Title" className="w-full h-12 rounded-full bg-gray-100 dark:bg-[#1C1C4A] px-5 text-[16px] outline-none focus:ring-2 focus:ring-blue-500" />
        <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} maxLength={1500} placeholder="Review (optional)" className="w-full rounded-3xl bg-gray-100 dark:bg-[#1C1C4A] px-5 py-3.5 text-[16px] outline-none resize-none focus:ring-2 focus:ring-blue-500" />

        <div>
          <p className="text-sm font-semibold mb-2">Photos and videos <span className="text-gray-500 font-normal">{kept.length + files.length}/{MAX_MEDIA}</span></p>
          <div className="flex gap-2 flex-wrap">
            {kept.map((u) => <Thumb key={u} url={u} video={isVideoUrl(u)} onRemove={() => setKept((k) => k.filter((x) => x !== u))} />)}
            {previews.map((p, i) => <Thumb key={p.url} url={p.url} video={p.video} onRemove={() => setFiles((f) => f.filter((_, idx) => idx !== i))} />)}
            {room > 0 && (
              <label className="w-20 h-20 rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-600 flex flex-col items-center justify-center text-gray-500 cursor-pointer active:border-blue-500 active:text-blue-500">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                <span className="text-[11px] font-semibold">Add</span>
                <input type="file" accept="image/*,video/*" multiple onChange={pick} className="hidden" />
              </label>
            )}
          </div>
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        {existing && <button onClick={remove} disabled={busy} className="w-full h-11 rounded-full bg-red-50 dark:bg-red-900/20 text-red-500 font-semibold text-sm">Delete my review</button>}
      </div>
    </BottomSheet>
  );
}

function Thumb({ url, video, onRemove }: { url: string; video: boolean; onRemove: () => void }) {
  return (
    <div className="relative w-20 h-20 rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-800">
      {video ? <video src={`${url}#t=0.1`} muted playsInline className="w-full h-full object-cover" /> : <CachedImage src={url} alt="" className="w-full h-full object-cover" />}
      <button onClick={onRemove} aria-label="Remove" className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white text-sm flex items-center justify-center">×</button>
    </div>
  );
}
