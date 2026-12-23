import { retry } from "./retry";
// Shared helpers for the social features (follows, notifications, uploads, chat).
// Every function takes the Supabase client so it stays easy to test and reuse.

export const POST_MEDIA_BUCKET = "post_media";
export const EMPTY_IDS: string[] = [];

export { isVideoUrl } from "./mediaType";

// Every photo is shrunk before upload so each view downloads far fewer bytes. The size depends on where the photo is used.
// GIFs, SVGs and documents are never touched.
type Preset = { max: number; quality: number };
function presetFor(prefix: string): Preset {
  if (/avatar|logo/.test(prefix)) return { max: 640, quality: 0.85 };
  if (/variant/.test(prefix)) return { max: 800, quality: 0.8 };
  if (/banner|promo|advert/.test(prefix)) return { max: 1600, quality: 0.8 };
  if (/^(chat|story|dispute)/.test(prefix)) return { max: 1280, quality: 0.78 };
  return { max: 1440, quality: 0.8 };
}

async function compressImage(file: File, preset: Preset): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, preset.max / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    // PNG and WebP pictures can have see through parts (logos), so they keep them
    const keepAlpha = file.type === "image/png" || file.type === "image/webp";
    if (!keepAlpha) { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    const toBlob = (type: string, q?: number): Promise<Blob | null> => new Promise((res) => canvas.toBlob(res, type, q));
    let blob: Blob | null;
    let ext = "jpg";
    if (keepAlpha) {
      blob = await toBlob("image/webp", preset.quality);
      if (blob?.type === "image/webp") ext = "webp";
      else { blob = await toBlob("image/png"); ext = "png"; }
    } else {
      blob = await toBlob("image/jpeg", preset.quality);
    }
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + "." + ext, { type: blob.type });
  } catch {
    return file;
  }
}

export const MAX_VIDEO_MB = 30;

// A PUT with progress (fetch cannot report how much has been sent)
function putWithProgress(url: string, body: Blob, headers: Record<string, string>, onProgress: (fraction: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Upload failed. Please try again.")));
    xhr.onerror = () => reject(new Error("No connection. Check your internet and try again."));
    xhr.ontimeout = () => reject(new Error("The upload took too long. Please try again."));
    xhr.send(body);
  });
}

export async function uploadMedia(supabase: any, userId: string, file: File, prefix: string, onProgress?: (fraction: number) => void, opts?: { hd?: boolean }): Promise<string> {
  if (file.type.startsWith("video/") && file.size > MAX_VIDEO_MB * 1024 * 1024) {
    throw new Error(`Videos must be under ${MAX_VIDEO_MB} MB. Trim or compress it and try again.`);
  }
  // HD sends the photo exactly as it is
  const upload = opts?.hd ? file : await compressImage(file, presetFor(prefix));
  const ext = (upload.name.split(".").pop() || "bin").toLowerCase();
  const path = `${prefix}-${userId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  // Files go to Cloudflare R2 (free downloads). If R2 is not set up yet, they fall back to Supabase Storage.
  const contentType = upload.type || "application/octet-stream";
  const cache = "public, max-age=31536000, immutable";
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch("/api/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
    body: JSON.stringify({ path, contentType, size: upload.size }),
  });
  if (res.ok) {
    const { uploadUrl, publicUrl } = await res.json();
    // A weak network drops some uploads, so each one is tried up to 3 times before the person sees an error
    await retry(async () => {
      if (onProgress) {
        await putWithProgress(uploadUrl, upload, { "Content-Type": contentType, "Cache-Control": cache }, onProgress);
      } else {
        const put = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": contentType, "Cache-Control": cache }, body: upload });
        if (!put.ok) throw new Error("Upload failed. Please try again.");
      }
    });
    onProgress?.(1);
    return publicUrl as string;
  }
  if (res.status !== 501) {
    const j = await res.json().catch(() => ({}));
    throw new Error(j.error || "Upload failed. Please try again.");
  }
  // File names are unique, so browsers can keep each file for a year
  const { error } = await supabase.storage.from(POST_MEDIA_BUCKET).upload(path, upload, { cacheControl: "31536000", upsert: false });
  if (error) throw error;
  onProgress?.(1);
  const { data } = supabase.storage.from(POST_MEDIA_BUCKET).getPublicUrl(path);
  return data.publicUrl as string;
}

// Creates a notification for someone else. Never blocks the main action if it fails.
export async function notify(supabase: any, recipientId: string, actorId: string, type: "like" | "comment" | "follow" | "repost" | "mention", postId?: string) {
  if (!recipientId || recipientId === actorId) return;
  try {
    await supabase.from("notifications").insert({ user_id: recipientId, actor_id: actorId, type, post_id: postId ?? null });
  } catch (err) {
    console.error("notify failed", err);
  }
}

const followListeners = new Set<() => void>();
export function onFollowChange(listener: () => void) {
  followListeners.add(listener);
  return () => { followListeners.delete(listener); };
}

export async function setFollow(supabase: any, meId: string, targetId: string, follow: boolean) {
  if (!meId || meId === targetId) return;
  if (follow) {
    const { error } = await supabase.from("follows").insert({ follower_id: meId, following_id: targetId });
    if (error && error.code !== "23505") throw error;
    if (!error) void notify(supabase, targetId, meId, "follow");
  } else {
    const { error } = await supabase.from("follows").delete().eq("follower_id", meId).eq("following_id", targetId);
    if (error) throw error;
  }
  // Keep the shared copy in step, so a screen opened right after this one already knows
  if (followingCache && followingCache.me === meId) {
    followingCache = { me: meId, ids: follow ? Array.from(new Set([...followingCache.ids, targetId])) : followingCache.ids.filter((id) => id !== targetId) };
  }
  followListeners.forEach((listener) => listener());
}

// Who the signed in person follows, kept in memory. Screens that open on top of another (the video preview) read it
// straight away, so the Follow button never flashes the wrong state while the list loads.
let followingCache: { me: string; ids: string[] } | null = null;
export const peekFollowing = () => followingCache;

export async function getFollowingIds(supabase: any, meId: string): Promise<string[]> {
  const { data } = await supabase.from("follows").select("following_id").eq("follower_id", meId);
  const ids = (data || []).map((f: any) => f.following_id as string);
  followingCache = { me: meId, ids };
  return ids;
}

export async function getOrCreateConversation(supabase: any, meId: string, otherId: string): Promise<string> {
  const { data: existing } = await supabase
    .from("conversations")
    .select("id")
    .or(`and(user1_id.eq.${meId},user2_id.eq.${otherId}),and(user1_id.eq.${otherId},user2_id.eq.${meId})`)
    .limit(1)
    .maybeSingle();
  if (existing?.id) return existing.id as string;
  const { data: created, error } = await supabase
    .from("conversations")
    .insert({ user1_id: meId, user2_id: otherId })
    .select("id")
    .single();
  if (error) throw error;
  return created.id as string;
}

// Attaches likes, comments, saves and reposts to a list of posts in 4 queries.
export async function hydratePosts(supabase: any, postsData: any[]) {
  if (!postsData || postsData.length === 0) return [];
  const ids = postsData.map((p) => p.id);
  const [likes, comments, saves, reposts] = await Promise.all([
    supabase.from("likes").select("id, user_id, post_id, created_at, profiles ( username, avatar_url )").in("post_id", ids),
    supabase.from("comments").select("id, post_id").in("post_id", ids),
    supabase.from("saves").select("id, user_id, post_id").in("post_id", ids),
    supabase.from("reposts").select("id, user_id, post_id, caption, created_at, profiles ( username, avatar_url )").in("post_id", ids).order("created_at", { ascending: false }),
  ]);
  return postsData.map((post) => ({
    ...post,
    likes: (likes.data || []).filter((l: any) => l.post_id === post.id),
    comments: (comments.data || []).filter((c: any) => c.post_id === post.id),
    saves: (saves.data || []).filter((s: any) => s.post_id === post.id),
    reposts: (reposts.data || []).filter((r: any) => r.post_id === post.id),
  }));
}

export async function getActiveStories(supabase: any) {
  const { data } = await supabase
    .from("stories")
    .select("id, user_id, media_url, created_at, expires_at, profiles ( id, username, display_name, avatar_url )")
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: true });
  return (data || []).map((s: any) => ({ ...s, profiles: Array.isArray(s.profiles) ? s.profiles[0] : s.profiles }));
}

export function groupStories(stories: any[]) {
  const map = new Map<string, { user: any; stories: any[] }>();
  for (const s of stories) {
    if (!map.has(s.user_id)) map.set(s.user_id, { user: s.profiles || { id: s.user_id, username: "user", avatar_url: null }, stories: [] });
    map.get(s.user_id)!.stories.push(s);
  }
  return Array.from(map.values());
}

export interface PostCounts { likes: number; comments: number; reposts: number }

// Engagement totals for a list of posts, in three light queries (used by profile thumbnails)
export async function getPostCounts(supabase: any, postIds: string[]): Promise<Record<string, PostCounts>> {
  const result: Record<string, PostCounts> = {};
  if (postIds.length === 0) return result;
  postIds.forEach((id) => { result[id] = { likes: 0, comments: 0, reposts: 0 }; });
  const [likes, comments, reposts] = await Promise.all([
    supabase.from("likes").select("post_id").in("post_id", postIds),
    supabase.from("comments").select("post_id").in("post_id", postIds),
    supabase.from("reposts").select("post_id").in("post_id", postIds),
  ]);
  (likes.data || []).forEach((r: any) => { if (result[r.post_id]) result[r.post_id].likes += 1; });
  (comments.data || []).forEach((r: any) => { if (result[r.post_id]) result[r.post_id].comments += 1; });
  (reposts.data || []).forEach((r: any) => { if (result[r.post_id]) result[r.post_id].reposts += 1; });
  return result;
}
