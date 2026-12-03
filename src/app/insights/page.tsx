"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { BarRow, Panel, Spark, Tile, SettingsShell, Icon } from "@/components/ui/Surface";

const DAY = 86400000;
type Post = { id: string; content: string | null; image_urls: string[] | null; image_url?: string | null; created_at: string };
const isVideo = (u: string) => /\.(mp4|webm|mov|m4v)(\?|$)/i.test(u);

function bin(times: string[], days: number): number[] {
  const out = new Array(days).fill(0);
  const start = Date.now() - days * DAY;
  for (const t of times) {
    const i = Math.floor((new Date(t).getTime() - start) / DAY);
    if (i >= 0 && i < days) out[i]++;
  }
  return out;
}
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const day = (offsetDays: number) => new Date(Date.now() - offsetDays * DAY).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** For everyone: how your posts and audience are doing. Store owners also get a shortcut to their store dashboard. */
export default function CreatorInsights() {
  const supabase = useMemo(() => createClient(), []);
  const [days, setDays] = useState<7 | 30>(30);
  const [loading, setLoading] = useState(true);
  const [hasStore, setHasStore] = useState(false);
  const [posts, setPosts] = useState<Post[]>([]);
  const [likes, setLikes] = useState<{ post_id: string; created_at: string }[]>([]);
  const [comments, setComments] = useState<{ post_id: string; created_at: string }[]>([]);
  const [follows, setFollows] = useState<string[]>([]);
  const [followers, setFollowers] = useState(0);
  const [tab, setTab] = useState<"likes" | "comments" | "followers" | "visits">("likes");
  const [visits, setVisits] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) { window.location.href = "/login"; return; }
      const since = new Date(Date.now() - 60 * DAY).toISOString();
      const [{ data: st }, { data: ps }, { data: fl, count }] = await Promise.all([
        supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle(),
        supabase.from("posts").select("id, content, image_urls, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
        supabase.from("follows").select("created_at", { count: "exact" }).eq("following_id", user.id).gte("created_at", since).limit(3000),
      ]);
      setHasStore(!!st);
      const list = (ps || []) as Post[];
      setPosts(list);
      setFollows(((fl || []) as { created_at: string }[]).map((f) => f.created_at));
      const { count: total } = await supabase.from("follows").select("id", { count: "exact", head: true }).eq("following_id", user.id);
      setFollowers(total ?? count ?? 0);
      const ids = list.map((p) => p.id);
      if (ids.length) {
        const [{ data: lk }, { data: cm }] = await Promise.all([
          supabase.from("likes").select("post_id, created_at").in("post_id", ids).limit(8000),
          supabase.from("comments").select("post_id, created_at").in("post_id", ids).limit(8000),
        ]);
        setLikes((lk || []) as any); setComments((cm || []) as any);
      }
      // Profile visits come from the visit counter (script 127); until it is installed this simply stays empty
      const { data: vs } = await supabase.rpc("my_view_stats", { p_days: 60 });
      setVisits(((vs || []) as { day: string; kind: string; n: number }[]).filter((v) => v.kind === "profile").flatMap((v) => Array(Number(v.n)).fill(`${v.day}T12:00:00`)));
      setLoading(false);
    })();
  }, [supabase]);

  const likeDays = bin(likes.map((l) => l.created_at), days === 30 ? 60 : 14).slice(days === 30 ? 30 : 7);
  const commentDays = bin(comments.map((l) => l.created_at), days === 30 ? 60 : 14).slice(days === 30 ? 30 : 7);
  const followDays = bin(follows, days === 30 ? 60 : 14).slice(days === 30 ? 30 : 7);
  const prevLikes = sum(bin(likes.map((l) => l.created_at), days === 30 ? 60 : 14).slice(0, days === 30 ? 30 : 7));
  const visitDays = bin(visits, days === 30 ? 60 : 14).slice(days === 30 ? 30 : 7);
  const series = tab === "likes" ? likeDays : tab === "comments" ? commentDays : tab === "followers" ? followDays : visitDays;
  const delta = (now: number, before: number) => (before === 0 ? (now > 0 ? "New" : "No change") : `${now >= before ? "+" : ""}${Math.round(((now - before) / before) * 100)}% vs previous ${days} days`);

  const likeCount = new Map<string, number>(); likes.forEach((l) => likeCount.set(l.post_id, (likeCount.get(l.post_id) || 0) + 1));
  const commentCount = new Map<string, number>(); comments.forEach((l) => commentCount.set(l.post_id, (commentCount.get(l.post_id) || 0) + 1));
  const top = [...posts].sort((a, b) => (likeCount.get(b.id) || 0) + (commentCount.get(b.id) || 0) * 2 - ((likeCount.get(a.id) || 0) + (commentCount.get(a.id) || 0) * 2)).slice(0, 5);
  const maxEng = Math.max(1, ...top.map((p) => (likeCount.get(p.id) || 0) + (commentCount.get(p.id) || 0)));
  const videos = posts.filter((p) => (p.image_urls || []).some(isVideo)).length;
  const photos = posts.filter((p) => (p.image_urls || []).length && !(p.image_urls || []).some(isVideo)).length;
  const textOnly = posts.length - videos - photos;
  const periodPosts = posts.filter((p) => Date.now() - new Date(p.created_at).getTime() < days * DAY).length;
  const empty = !loading && posts.length === 0;

  return (
    <SettingsShell title="Creator insights" sub="Posts and audience" back="/settings">
      <div className="px-4 md:px-0 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="ui-seg" role="tablist" aria-label="Period">
            {([7, 30] as const).map((d) => <button key={d} role="tab" aria-selected={days === d} onClick={() => setDays(d)} className={`ui-seg-item ${days === d ? "on" : "text-gray-600 dark:text-gray-300"}`}>{d} days</button>)}
          </div>
          <p className="text-[12.5px] text-gray-500 hidden sm:block">{day(days)} to {day(0)}</p>
        </div>

        {empty ? (
          <Panel title="Nothing to measure yet">
            <p className="text-[14.5px] text-gray-500">Share your first post and your likes, comments and new followers will show up here.</p>
            <Link href="/feed" className="ui-btn h-11 px-6 mt-4 text-sm">Go to the feed</Link>
          </Panel>
        ) : (
          <>
            <Panel title="Summary">
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
                <Tile label="Profile visits" value={loading ? "..." : sum(visitDays)} sub={`Last ${days} days`} on={tab === "visits"} onClick={() => setTab("visits")} />
                <Tile label="Likes" value={loading ? "..." : sum(likeDays)} sub={loading ? "" : delta(sum(likeDays), prevLikes)} on={tab === "likes"} onClick={() => setTab("likes")} />
                <Tile label="Comments" value={loading ? "..." : sum(commentDays)} on={tab === "comments"} onClick={() => setTab("comments")} />
                <Tile label="New followers" value={loading ? "..." : `+${sum(followDays)}`} on={tab === "followers"} onClick={() => setTab("followers")} />
                <Tile label="Followers" value={loading ? "..." : followers.toLocaleString()} sub={`${periodPosts} new post${periodPosts === 1 ? "" : "s"}`} />
              </div>
              <div className="mt-5">
                <Spark data={series.length ? series : [0, 0]} labels={[day(days), "Today"]} height={140} />
              </div>
            </Panel>

            <Panel title="Top posts" right={<span className="text-[12.5px] text-gray-500">By likes and comments</span>}>
              {top.length === 0 ? <p className="text-sm text-gray-500">No posts yet.</p> : top.map((p) => {
                const thumb = (p.image_urls || []).find((u) => !isVideo(u));
                const eng = (likeCount.get(p.id) || 0) + (commentCount.get(p.id) || 0);
                return (
                  <Link key={p.id} href={`/post/${p.id}`} className="flex items-center gap-3 py-2 active:opacity-70">
                    <span className="w-14 h-14 rounded-2xl overflow-hidden bg-black/10 dark:bg-white/10 shrink-0 flex items-center justify-center text-gray-500">
                      {thumb ? <img src={thumb} alt="" className="w-full h-full object-cover" /> : <Icon d="M7 8h10M7 12h6m-9 8l3-3h11a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v14z" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14.5px] font-semibold truncate">{p.content?.trim() || (isVideo((p.image_urls || [])[0] || "") ? "Video post" : "Photo post")}</span>
                      <span className="block text-[12.5px] text-gray-500">{likeCount.get(p.id) || 0} likes, {commentCount.get(p.id) || 0} comments</span>
                      <span className="ui-bar !h-2 mt-1.5 block"><i style={{ width: `${(eng / maxEng) * 100}%` }} /></span>
                    </span>
                  </Link>
                );
              })}
            </Panel>

            <Panel title="What you post">
              <BarRow label="Photos" value={photos} max={Math.max(1, posts.length)} display={photos} />
              <BarRow label="Videos" value={videos} max={Math.max(1, posts.length)} display={videos} />
              <BarRow label="Text only" value={textOnly} max={Math.max(1, posts.length)} display={textOnly} />
            </Panel>
          </>
        )}

        <Panel title="Selling on Parrel">
          {hasStore ? (
            <>
              <p className="text-[14.5px] text-gray-500">Sales, orders, customers and products have their own dashboard.</p>
              <Link href="/dashboard" className="ui-btn h-11 px-6 mt-4 text-sm">Manage store</Link>
            </>
          ) : (
            <>
              <p className="text-[14.5px] text-gray-500">Turn the people who like your posts into customers. Open a store to attach products to your posts.</p>
              <Link href="/store/create" className="ui-btn h-11 px-6 mt-4 text-sm">Open a store</Link>
            </>
          )}
        </Panel>
      </div>
    </SettingsShell>
  );
}
