// Shared helpers for the social features (follows, notifications, uploads, chat).
// Every function takes the Supabase client so it stays easy to test and reuse.

export const POST_MEDIA_BUCKET = "post_media";
export const EMPTY_IDS: string[] = [];

export function isVideoUrl(url?: string | null): boolean {
  return !!url && /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url);
}

export async function uploadMedia(supabase: any, userId: string, file: File, prefix: string): Promise<string> {
  const ext = (file.name.split(".").pop() || "bin").toLowerCase();
  const path = `${prefix}-${userId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(POST_MEDIA_BUCKET).upload(path, file, { cacheControl: "3600", upsert: false });
  if (error) throw error;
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

export async function setFollow(supabase: any, meId: string, targetId: string, follow: boolean) {
  if (!meId || meId === targetId) return;
  if (follow) {
    const { error } = await supabase.from("follows").insert({ follower_id: meId, following_id: targetId });
    if (error && error.code !== "23505") throw error;
    if (!error) await notify(supabase, targetId, meId, "follow");
  } else {
    const { error } = await supabase.from("follows").delete().eq("follower_id", meId).eq("following_id", targetId);
    if (error) throw error;
  }
}

export async function getFollowingIds(supabase: any, meId: string): Promise<string[]> {
  const { data } = await supabase.from("follows").select("following_id").eq("follower_id", meId);
  return (data || []).map((f: any) => f.following_id as string);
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
