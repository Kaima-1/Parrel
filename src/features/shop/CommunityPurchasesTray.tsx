"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import BottomSheet from "@/components/ui/BottomSheet";
import Stars from "@/components/ui/Stars";
import { createClient } from "@/lib/supabase/client";
import type { FriendBuyer } from "@/lib/friendsBought";

interface ProductReview {
  user_id: string;
  rating: number;
  title: string | null;
  body: string | null;
}

interface Props {
  productId: string;
  buyers: FriendBuyer[];
  onClose: () => void;
}

export default function CommunityPurchasesTray({ productId, buyers, onClose }: Props) {
  const [reviews, setReviews] = useState<Map<string, ProductReview>>(new Map());
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const buyerIds = buyers.map((buyer) => buyer.id);
  const buyerKey = buyerIds.join("|");

  useEffect(() => {
    let cancelled = false;
    if (!buyerIds.length) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setFailed(false);
    void (async () => {
      try {
        const { data, error } = await createClient()
          .from("product_reviews")
          .select("user_id, rating, title, body")
          .eq("product_id", productId)
          .in("user_id", buyerIds);
        if (cancelled) return;
        if (error) setFailed(true);
        else setReviews(new Map((data || []).map((review) => [review.user_id, review as ProductReview])));
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // buyerKey is the stable dependency for the buyer id list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, buyerKey, attempt]);

  return (
    <BottomSheet
      onClose={onClose}
      blurBackdrop
      className="h-[72dvh] max-h-[calc(100dvh-1rem)]"
      desktopClass="md:left-1/2 md:top-1/2 md:bottom-auto md:-translate-x-1/2 md:-translate-y-1/2 md:w-[min(440px,calc(100vw-2rem))] md:h-[min(560px,80dvh)] md:max-h-[calc(100dvh-2rem)]"
      z={250}
    >
      <div className="shrink-0 px-4 pb-3 md:pt-4 border-b border-gray-200 dark:border-gray-800 flex items-center gap-2">
        <h2 className="flex-1 text-center font-bold">Community purchases</h2>
        <button onClick={onClose} aria-label="Close community purchases" className="w-9 h-9 rounded-full text-gray-500 hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>
      <div data-sheet-scroll className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 no-scrollbar pb-[max(1rem,env(safe-area-inset-bottom))]">
        {buyers.length === 0 ? (
          <p className="py-10 text-center text-sm text-gray-500">No friends have purchased this product yet.</p>
        ) : (
          <div>
            {([ ["friend", "Friends"], ["other", "Others"] ] as const).map(([group, heading]) => {
              const sectionBuyers = buyers.filter((buyer) => buyer.group === group);
              if (!sectionBuyers.length) return null;
              return <section key={group} className="divide-y divide-gray-200 dark:divide-gray-800">
                <h3 className="sticky top-0 z-10 bg-[var(--app-bg)] py-3 text-xs font-semibold uppercase tracking-wide text-gray-500">{heading}{group === "other" && <span className="ml-1 normal-case tracking-normal">· friends of your friends</span>}</h3>
                {sectionBuyers.map((buyer) => {
              const review = reviews.get(buyer.id);
              const name = buyer.display_name || buyer.username;
              return (
                <article key={buyer.id} className="flex gap-3 py-4">
                  <Avatar url={buyer.avatar_url} name={name} size={42} userId={buyer.id} username={buyer.username} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/user/${buyer.username}`} onClick={onClose} className="font-bold text-sm hover:underline">{name}</Link>
                    {review ? (
                      <>
                        <div className="mt-1 flex items-center gap-1.5"><Stars value={Number(review.rating)} size={13} /><span className="text-xs text-gray-500">{Number(review.rating).toFixed(1)}</span></div>
                        {review.title && <p className="mt-1 text-sm font-semibold break-words">{review.title}</p>}
                        {review.body && <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap break-words">{review.body}</p>}
                        {!review.title && !review.body && <p className="mt-1 text-xs text-gray-500">Purchased this product</p>}
                      </>
                    ) : (
                      <p className="mt-1 text-sm text-gray-500">Purchased this product{loading ? " · loading review" : ""}</p>
                    )}
                  </div>
                </article>
              );
                })}
              </section>;
            })}
          </div>
        )}
        {failed && (
          <div className="pb-4 text-center">
            <p className="text-xs text-gray-500">Reviews couldn’t load.</p>
            <button onClick={() => setAttempt((n) => n + 1)} className="mt-1 text-sm font-semibold text-[var(--accent)]">Retry</button>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
