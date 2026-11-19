// A small registry of the posts currently drawn on the page, so the full screen viewer can
// move on to the next video post without having to know which page opened it.
export interface FeedPost {
  id: string;
  urls: string[];
  author: { username?: string; avatar_url?: string | null };
  content?: string | null;
  likes: number;
  comments: number;
  reposts: number;
  views: number;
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
