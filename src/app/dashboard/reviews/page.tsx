"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import LoadingGate from "@/components/ui/LoadingGate";
import { DashboardPaneSkeleton } from "@/components/ui/PageSkeletons";
import AttachmentViewer from "@/features/chat/media/AttachmentViewer";
import type { Attachment } from "@/features/chat/media/types";
import { isVideoUrl } from "@/lib/social";
import { productImages } from "@/lib/format";
import { PLAY_ALT_D, STAR_D } from "@/components/ui/icons";

const Stars = ({ n }: { n: number }) => (
  <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${n} out of 5 stars`}>
    {Array.from({ length: 5 }, (_, i) => <svg key={i} className={`w-3.5 h-3.5 ${i < n ? "text-amber-500" : "text-gray-300 dark:text-gray-700"}`} fill="currentColor" viewBox="0 0 24 24"><path d={STAR_D} /></svg>)}
  </span>
);

export default function DashboardReviews() {
  const router = useRouter();
  const supabase = createClient();
  const [rows, setRows] = useState<any[] | null>(null);
  const [filter, setFilter] = useState<"all" | "photos" | "low">("all");
  const [viewer, setViewer] = useState<{ items: Attachment[]; start: number } | null>(null);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.push("/login");
      const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle();
      if (!store) return setRows([]);
      const { data: products } = await supabase.from("products").select("id, title, image_urls").eq("store_id", store.id);
      const byId = new Map((products || []).map((p: any) => [p.id, p]));
      if (byId.size === 0) return setRows([]);
      const { data: reviews } = await supabase.from("product_reviews").select("*, profiles ( username, display_name )").in("product_id", Array.from(byId.keys())).order("created_at", { ascending: false }).limit(150);
      setRows((reviews || []).map((r: any) => ({ ...r, product: byId.get(r.product_id), profile: Array.isArray(r.profiles) ? r.profiles[0] : r.profiles })));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shown = useMemo(() => (rows || []).filter((r) => (filter === "photos" ? r.media_urls?.length > 0 : filter === "low" ? r.rating <= 3 : true)), [rows, filter]);
  const avg = rows && rows.length ? rows.reduce((n, r) => n + r.rating, 0) / rows.length : 0;

  if (!rows) return <LoadingGate><DashboardPaneSkeleton /></LoadingGate>;
  return (
    <div className="space-y-4 max-w-3xl">
      <div>
        <h2 className="text-[22px] md:text-[26px] font-extrabold tracking-tight">Reviews</h2>
        <p className="text-sm text-gray-500">{rows.length === 0 ? "Reviews from buyers who received your products appear here." : `${rows.length} review${rows.length === 1 ? "" : "s"}, ${avg.toFixed(1)} out of 5 on average`}</p>
      </div>
      {rows.length > 0 && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {([["all", "All"], ["photos", "With photos"], ["low", "3 stars or less"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} className={`h-9 px-4 rounded-full text-sm font-semibold shrink-0 border ${filter === k ? "ui-btn border-transparent" : "border-gray-300 dark:border-gray-700"}`}>{l}</button>
          ))}
        </div>
      )}
      <div className="space-y-3">
        {shown.map((r) => (
          <article key={r.id} className="p-4 ui-card-sm">
            <div className="flex items-center gap-3">
              {r.product && productImages(r.product)[0] && <img src={productImages(r.product)[0]} alt="" className="w-11 h-11 rounded-lg object-cover shrink-0" />}
              <div className="min-w-0 flex-1">
                <Link href={`/product/${r.product_id}`} className="font-semibold text-sm break-words block">{r.product?.title || "Product"}</Link>
                <p className="text-xs text-gray-500">{r.profile?.display_name || r.profile?.username || "A buyer"} · {new Date(r.created_at).toLocaleDateString()}</p>
              </div>
              <Stars n={r.rating} />
            </div>
            {r.title && <p className="font-bold mt-3">{r.title}</p>}
            {r.body && <p className="text-sm text-gray-700 dark:text-gray-300 mt-1 whitespace-pre-wrap break-words">{r.body}</p>}
            {r.media_urls?.length > 0 && (
              <div className="flex gap-2 mt-3 overflow-x-auto no-scrollbar">
                {r.media_urls.map((u: string, i: number) => (
                  <button key={u} onClick={() => setViewer({ items: r.media_urls.map((x: string) => ({ url: x, kind: isVideoUrl(x) ? "video" : "image" })), start: i })} className="relative w-20 h-20 shrink-0 rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-800" aria-label="View photo">
                    {isVideoUrl(u) ? <video src={`${u}#t=0.1`} muted playsInline preload="metadata" className="w-full h-full object-cover" /> : <img src={u} alt="" loading="lazy" className="w-full h-full object-cover" />}
                    {isVideoUrl(u) && <span className="absolute inset-0 flex items-center justify-center"><span className="w-7 h-7 rounded-full bg-black/55 text-white flex items-center justify-center"><svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><path d={PLAY_ALT_D} /></svg></span></span>}
                  </button>
                ))}
              </div>
            )}
          </article>
        ))}
        {rows.length > 0 && shown.length === 0 && <p className="text-sm text-gray-500 text-center py-8">No reviews match this filter.</p>}
      </div>
      {viewer && <AttachmentViewer simple items={viewer.items} start={viewer.start} onClose={() => setViewer(null)} />}
    </div>
  );
}
