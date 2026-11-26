// A small registry of the posts currently drawn on the page, so the full screen viewer can
// move on to the next video post without having to know which page opened it.
import { hydratePosts, isVideoUrl } from "@/lib/social";

export interface FeedPost {
  id: string;
  urls: string[];
  author: { username?: string; avatar_url?: string | null };
  content?: string | null;
  likes: number;
  comments: number;
  reposts: number;
  views: number;
  userId?: string;
  createdAt?: string;
  /** The full post row with its likes, saves and reposts, so the viewer can show who liked and saved without asking again */
  raw?: any;
}

const posts = new Map<string, FeedPost>();

export const registerPost = (p: FeedPost) => { posts.set(p.id, p); };
export const getFeedPost = (id: string) => posts.get(id);

/** Post ids in the order they appear on the page */
export const feedOrder = (): string[] => {
  if (typeof document === "undefined") return [];
  const seen = new Set<string>();
  document.querySelectorAll<HTMLElement>("[data-media-post]").forEach((el) => { if (el.dataset.mediaPost) seen.add(el.dataset.mediaPost); });
  return Array.from(seen);
};

export const formatCount = (n: number) => {
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, "")}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, "")}K`;
  return String(n);
};

const first = (v: any) => (Array.isArray(v) ? v[0] : v);

/** Turns a database post (already hydrated with likes, comments, saves and reposts) into a registry entry */
export function toFeedPost(post: any): FeedPost {
  const urls: string[] = post.image_urls?.length ? post.image_urls : post.image_url ? [post.image_url] : [];
  const profile = first(post.profiles) || {};
  return {
    id: post.id,
    urls,
    author: { username: profile.username, avatar_url: profile.avatar_url },
    content: post.content,
    likes: post.likes?.length || 0,
    comments: post.comments?.length || 0,
    reposts: post.reposts?.length || 0,
    views: post.views_count || 0,
    userId: post.user_id,
    createdAt: post.created_at,
    raw: post,
  };
}

/**
 * Endless video scrolling: loads the next page of video posts older than the cursor.
 * Returns the new post ids (already registered) and the cursor to continue from, or an empty list when there is nothing older.
 */
export async function loadMoreVideoPosts(supabase: any, cursor: string | null, skip: Set<string>): Promise<{ ids: string[]; cursor: string | null }> {
  let at = cursor;
  const found: string[] = [];
  for (let round = 0; round < 3 && found.length < 6; round++) {
    let q = supabase.from("posts").select("*, profiles ( display_name, username, avatar_url )").order("created_at", { ascending: false }).limit(40);
    if (at) q = q.lt("created_at", at);
    const { data } = await q;
    if (!data || data.length === 0) return { ids: found, cursor: null };
    at = data[data.length - 1].created_at;
    const videos = data.filter((p: any) => (p.image_urls?.length ? p.image_urls : p.image_url ? [p.image_url] : []).some(isVideoUrl) && !skip.has(p.id));
    if (videos.length) {
      const hydrated = await hydratePosts(supabase, videos);
      hydrated.forEach((p: any) => { registerPost(toFeedPost(p)); found.push(p.id); });
    }
    if (data.length < 40) { return { ids: found, cursor: null }; }
  }
  return { ids: found, cursor: at };
}

const viewed = new Set<string>();
const SEEN_KEY = "seen_posts_v2";
const seenBefore = (who: string, postId: string) => {
  try { return !!(JSON.parse(localStorage.getItem(`${SEEN_KEY}:${who}`) || "{}") as Record<string, 1>)[postId]; } catch { return false; }
};
const markSeen = (who: string, postId: string) => {
  try {
    const k = `${SEEN_KEY}:${who}`;
    const all = JSON.parse(localStorage.getItem(k) || "{}") as Record<string, 1>;
    all[postId] = 1;
    const ids = Object.keys(all);
    // Keep the list small: the oldest ids are dropped first
    if (ids.length > 3000) ids.slice(0, ids.length - 3000).forEach((id) => delete all[id]);
    localStorage.setItem(k, JSON.stringify(all));
  } catch { /* storage blocked */ }
};

/**
 * Counts a view. A post counts once for each person, ever: it is remembered in memory (this page load), on the device
 * (so scrolling past it again tomorrow sends nothing) and the server keeps one row per person and post.
 * Signed in people are always counted by account, so a person is never counted once as a guest and again as themselves.
 */
export async function recordView(supabase: any, postId: string, me: string | null) {
  if (!postId || viewed.has(postId)) return;
  viewed.add(postId);
  try {
    // Ask who is looking and wait for the answer. Never fall back to a guest key while a session is still loading.
    let who = me;
    if (!who) {
      const { data: sess } = await supabase.auth.getSession();
      who = sess?.session?.user?.id || null;
    }
    if (!who) {
      let key = localStorage.getItem("viewer_key");
      if (!key) { key = crypto.randomUUID(); localStorage.setItem("viewer_key", key); }
      who = key;
    }
    if (seenBefore(who, postId)) return;
    const { error } = await supabase.rpc("record_post_view", { p_post_id: postId, p_viewer: who });
    if (!error) markSeen(who, postId);
  } catch { /* a missed view is not worth an error */ }
}
