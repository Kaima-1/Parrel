"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import FollowPill from "@/components/ui/FollowPill";
import BottomSheet from "@/components/ui/BottomSheet";
import { STAR_D } from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { confirmUnfollow } from "@/lib/confirm";
import { getFollowingIds, setFollow } from "@/lib/social";
import type { FriendBuyer } from "@/lib/friendsBought";

interface ProductReview {
  id: string;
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
  const [meId, setMeId] = useState<string | null>(null);
  const [following, setFollowing] = useState<string[]>([]);
  const [followReady, setFollowReady] = useState(false);
  const [busyFollows, setBusyFollows] = useState<Set<string>>(new Set());
  const [followFailed, setFollowFailed] = useState(false);
  const buyerIds = buyers.map((buyer) => buyer.id);
  const buyerKey = buyerIds.join("|");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const supabase = createClient();
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) { if (!cancelled) setFollowReady(true); return; }
      const ids = await getFollowingIds(supabase, user.id);
      if (cancelled) return;
      setMeId(user.id);
      setFollowing(ids);
      setFollowReady(true);
    })();
    return () => { cancelled = true; };
  }, []);

  const toggleFollow = async (buyer: FriendBuyer) => {
    if (!meId || busyFollows.has(buyer.id)) return;
    const wasFollowing = following.includes(buyer.id);
    if (wasFollowing && !(await confirmUnfollow(buyer.username))) return;
    setBusyFollows((prev) => new Set(prev).add(buyer.id));
    setFollowing((prev) => wasFollowing ? prev.filter((id) => id !== buyer.id) : [...prev, buyer.id]);
    try {
      await setFollow(createClient(), meId, buyer.id, !wasFollowing);
    } catch (err) {
      console.error(err);
      setFollowing((prev) => wasFollowing ? [...prev, buyer.id] : prev.filter((id) => id !== buyer.id));
      setFollowFailed(true);
    } finally {
      setBusyFollows((prev) => { const next = new Set(prev); next.delete(buyer.id); return next; });
    }
  };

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
          .select("id, user_id, rating, title, body")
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
          <p className="py-10 text-center text-sm text-gray-500">No friends or mutuals have purchased this product yet.</p>
        ) : (
          <div>
            {([ ["friend", "Friends"], ["other", "Others"] ] as const).map(([group, heading]) => {
              const sectionBuyers = buyers.filter((buyer) => buyer.group === group);
              if (!sectionBuyers.length) return null;
              return <section key={group} className="pb-2">
                <h3 className="sticky top-0 z-10 bg-[var(--app-bg)] pt-4 pb-2 text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">{heading}{group === "other" && <span className="ml-1 normal-case tracking-normal">· friends of your friends</span>}</h3>
                {sectionBuyers.map((buyer) => {
                  const review = reviews.get(buyer.id);
                  const name = buyer.display_name || buyer.username;
                  const showFollow = followReady && meId !== buyer.id;
                  const followingBuyer = following.includes(buyer.id);
                  const rightInset = showFollow ? (followingBuyer ? "pr-11" : "pr-[5.5rem]") : "";
                  return (
                    <article key={buyer.id} className="py-3">
                      <div className="flex items-center gap-3">
                        <Avatar url={buyer.avatar_url} name={name} size={40} userId={buyer.id} username={buyer.username} />
                        <Link href={`/user/${buyer.username}`} onClick={onClose} className="min-w-0 flex-1 self-start font-bold text-base leading-5 truncate">{buyer.username}</Link>
                        {showFollow && <FollowPill size="sm" busy={busyFollows.has(buyer.id)} on={followingBuyer} onClick={() => void toggleFollow(buyer)} />}
                      </div>
                        {review ? (
                          <Link href={`/product/${productId}?review=${encodeURIComponent(review.id)}#reviews`} onClick={onClose} className={`-mt-4 block min-w-0 rounded-lg text-sm ${rightInset}`}>
                            <span className="flex min-w-0 items-center gap-2 pl-[calc(3.25rem-6px)]">
                              <span style={{ background: "color-mix(in srgb, var(--app-bg) 42%, transparent)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }} className="glass inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-white/25 px-[5px] py-0.5 dark:border-white/15">
                                <svg className="h-3 w-3 text-amber-400" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={STAR_D} /></svg>
                                <span className="text-xs font-bold tabular-nums">{Number(review.rating).toFixed(1)}</span>
                              </span>
                              <span className="min-w-0 truncate font-semibold text-[var(--app-text)]">
                                {review.title || (!review.body && "View review")}
                              </span>
                            </span>
                            {review.body && <span className="mt-1 block truncate pl-[3.25rem] text-gray-600 dark:text-gray-300">{review.body.replace(/\s+/g, " ")}</span>}
                          </Link>
                        ) : (
                          <p className={`-mt-2 pl-[3.25rem] text-xs text-gray-500 ${rightInset}`}>Purchased this product{loading ? " · loading review" : ""}</p>
                        )}
                    </article>
                  );
                })}
              </section>;
            })}
          </div>
        )}
        {followFailed && <p role="status" className="py-2 text-center text-xs text-red-500">Could not update follow. Try again.</p>}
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
