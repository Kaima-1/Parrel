"use client";
import { confirmAsk } from "@/lib/confirm";
import LoadingGate from "@/components/ui/LoadingGate";
import { ListRowsSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Avatar from "@/components/ui/Avatar";
import { getFollowingIds, setFollow } from "@/lib/social";
import FollowPill from "@/components/ui/FollowPill";
import { timeAgo } from "@/lib/time";
import { groupNotifications } from "@/lib/notificationGroups";
import { confirmUnfollow } from "@/lib/confirm";
import { useSwipeTabs, useTabSlide } from "@/lib/useSwipeTabs";

import CachedImage from "@/components/ui/CachedImage";
const TEXT: Record<string, string> = {
  like: "liked your post.",
  comment: "commented on your post.",
  repost: "reposted your post.",
  follow: "started following you.",
  mention: "tagged you in a post.",
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "follow", label: "Follows" },
  { key: "like", label: "Likes" },
  { key: "comment", label: "Comments" },
  { key: "repost", label: "Reposts" },
  { key: "mention", label: "Tags" },
  { key: "order", label: "Orders" },
];

const DAY = 86400000;
function sectionOf(n: any): string {
  if (n.was_unread) return "New";
  const age = Date.now() - new Date(n.created_at).getTime();
  if (age < 7 * DAY) return "This week";
  if (age < 30 * DAY) return "This month";
  return "Earlier";
}
const ORDER = ["New", "This week", "This month", "Earlier"];

interface Props {
  onClose: () => void;
  onOpened: () => void;
}

export default function NotificationsPanel({ onClose, onOpened }: Props) {
  const supabase = createClient();
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [following, setFollowing] = useState<string[]>([]);
  // Swipe sideways to move between the filters, and the chosen filter slides to the middle of its row
  const panelRef = useRef<HTMLDivElement>(null);
  const move = (step: number) => setFilter((f) => { const i = FILTERS.findIndex((x) => x.key === f); return FILTERS[Math.min(FILTERS.length - 1, Math.max(0, i + step))].key; });
  useSwipeTabs(panelRef, () => move(-1), () => move(1));
  useTabSlide(panelRef, FILTERS.findIndex((x) => x.key === filter));

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return setLoading(false);
      setUserId(user.id);
      const [{ data, error }, followingIds] = await Promise.all([
        supabase
          .from("notifications")
          .select("id, type, post_id, message, link, order_id, is_read, created_at, actor:profiles!notifications_actor_id_fkey ( id, username, display_name, avatar_url ), post:posts!notifications_post_id_fkey ( id, image_urls, content )")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(100),
        getFollowingIds(supabase, user.id),
      ]);
      if (error) console.error(error);
      setFollowing(followingIds);
      setItems((data || []).map((n: any) => ({
        ...n,
        was_unread: !n.is_read,
        actor: Array.isArray(n.actor) ? n.actor[0] : n.actor,
        post: Array.isArray(n.post) ? n.post[0] : n.post,
      })));
      setLoading(false);
      // Opening the panel counts as reading everything
      onOpened();
      await supabase.from("notifications").update({ is_read: true }).eq("user_id", user.id).eq("is_read", false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible = useMemo(() => items.filter((n) => filter === "all" || n.type === filter || (filter === "order" && ["payout", "dispute", "system"].includes(n.type))), [items, filter]);
  const grouped = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const n of visible) (map[sectionOf(n)] = map[sectionOf(n)] || []).push(n);
    return ORDER.filter((k) => map[k]).map((k) => ({ title: k, rows: groupNotifications(map[k]) }));
  }, [visible]);

  // The panel takes its own history step off when it closes. Going to the page before that finishes made the page get undone,
  // so on a phone the page is opened only after that step is gone.
  const goAfterLayer = (target: string) => {
    if (!window.matchMedia("(max-width: 767px)").matches) { onClose(); router.push(target); return; }
    let done = false;
    const run = () => { if (done) return; done = true; window.removeEventListener("popstate", run); router.push(target); };
    window.addEventListener("popstate", run);
    setTimeout(run, 400);
    onClose();
  };
  const go = (n: any) => {
    // Order, payout and dispute notifications carry their own message and link
    if (n.link) return goAfterLayer(n.link);
    // A post you were tagged in opens on its own, without the reply box
    goAfterLayer(n.type === "follow" || !n.post_id ? `/user/${n.actor?.username}` : `/post/${n.post_id}${n.type === "mention" ? "?from=tag" : ""}`);
  };

  const toggleFollow = async (targetId: string, name?: string) => {
    if (!userId) return;
    const was = following.includes(targetId);
    if (was && !(await confirmUnfollow(name))) return;
    setFollowing((prev) => (was ? prev.filter((id) => id !== targetId) : [...prev, targetId]));
    try {
      await setFollow(supabase, userId, targetId, !was);
    } catch (err) {
      console.error(err);
      setFollowing((prev) => (was ? [...prev, targetId] : prev.filter((id) => id !== targetId)));
    }
  };

  const clearAll = async () => {
    if (!userId || !(await confirmAsk({ title: "Clear all notifications?", confirmLabel: "Clear all", danger: true }))) return;
    const { error } = await supabase.from("notifications").delete().eq("user_id", userId);
    if (error) return console.error(error);
    setItems([]);
  };

  return (
    <div
      ref={panelRef}
      data-notif-panel
      className="fixed z-[75] bg-[var(--app-bg)] md:bg-white md:dark:bg-[#0A084B] border-gray-200 dark:border-gray-800 md:border shadow-2xl flex flex-col overflow-hidden
                 inset-0 md:inset-auto md:top-3 md:bottom-3 md:left-[88px] md:w-[400px] md:rounded-2xl anim-side"
    >
      <div className="flex items-center justify-between px-5 pt-[max(1.25rem,calc(env(safe-area-inset-top,0px)+0.75rem))] md:pt-5 pb-3 shrink-0 glass md:bg-transparent">
        <div className="flex items-center gap-2">
          <button onClick={onClose} aria-label="Close notifications" className="md:hidden p-1 -ml-1">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </button>
          <h2 className="text-xl font-bold">Notifications</h2>
        </div>
        {items.length > 0 && <button onClick={clearAll} className="text-sm font-semibold text-blue-500 hover:text-blue-600">Clear all</button>}
      </div>

      <div role="tablist" aria-label="Notification types" className="flex gap-2 px-5 pb-3 overflow-x-auto no-scrollbar shrink-0">
        {FILTERS.map((f) => (
          <button key={f.key} role="tab" aria-selected={filter === f.key} onClick={() => setFilter(f.key)} className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${filter === f.key ? "bg-black text-white dark:bg-white dark:text-black" : "bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700"}`}>
            {f.label}
          </button>
        ))}
      </div>

      <div data-tab-panel className="flex-1 overflow-y-auto overflow-x-clip no-scrollbar pb-4">
        {loading ? (
          <LoadingGate delay={150}><div className="p-4"><ListRowsSkeleton rows={6} /></div></LoadingGate>
        ) : grouped.length === 0 ? (
          <p className="text-center text-gray-500 text-sm py-16">Nothing here yet.</p>
        ) : (
          grouped.map((g) => (
            <div key={g.title}>
              <h3 className="px-5 pt-4 pb-2 font-bold text-base">{g.title}</h3>
              {g.rows.map((n) => {
                const thumb = n.post?.image_urls?.[0];
                const system = !n.actor && !!n.message;
                return (
                  <div key={n.id} className={`flex items-center gap-3 px-5 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors ${n.was_unread ? "bg-blue-50/60 dark:bg-blue-950/20" : ""}`}>
                    {system ? (
                      <div className="w-11 h-11 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center shrink-0" aria-hidden>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
                      </div>
                    ) : (
                      <Avatar url={n.actor?.avatar_url} name={n.actor?.username} size={44} userId={n.actor?.id} username={n.actor?.username} />
                    )}
                    <button onClick={() => go(n)} className="flex-1 min-w-0 text-left text-sm">
                      {system ? <span>{n.message}</span> : <><span className="font-bold">{n.actor?.username || "Someone"}</span>{n.members.length > 1 && <>{n.members.length === 2 ? " and " : ", "}<span className="font-bold">{n.members[1].actor?.username || "someone"}</span>{n.members.length > 2 && ` and ${n.members.length - 2} other${n.members.length - 2 === 1 ? "" : "s"}`}</>} {TEXT[n.type] || "interacted with you."}</>}{" "}
                      <span className="text-gray-500">{timeAgo(n.created_at)}</span>
                    </button>
                    {n.type === "follow" && n.actor?.id ? (
                      <FollowPill size="sm" label="Follow back" on={following.includes(n.actor.id)} onClick={() => toggleFollow(n.actor.id, n.actor.username)} />
                    ) : thumb ? (
                      <Link href={`/post/${n.post_id}`} onClick={(e) => { e.preventDefault(); goAfterLayer(`/post/${n.post_id}${n.type === "mention" ? "?from=tag" : ""}`); }} className="shrink-0">
                        <CachedImage src={thumb} alt="" className="w-11 h-11 rounded-lg object-cover" />
                      </Link>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
