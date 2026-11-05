import { notify, uploadMedia } from "@/lib/social";

export const MAX_POST_FILES = 10;
export const MAX_CAPTION = 2200;

/** Uploads media, creates the post, then tags and notifies anyone mentioned with @username. */
export async function createPost(supabase: any, userId: string, content: string, files: File[]): Promise<{ id: string }> {
  const urls: string[] = [];
  for (const file of files) urls.push(await uploadMedia(supabase, userId, file, "post"));

  const { data: created, error } = await supabase
    .from("posts")
    .insert({ user_id: userId, content: content.trim(), image_urls: urls })
    .select("id")
    .single();
  if (error) throw error;

  const names: string[] = Array.from(new Set<string>((content.match(/@([a-z0-9_.]+)/gi) || []).map((m) => m.slice(1).toLowerCase())));
  if (names.length > 0) {
    const { data: tagged } = await supabase.from("profiles").select("id, username").in("username", names);
    for (const person of tagged || []) {
      if (person.id === userId) continue;
      const { error: tagError } = await supabase.from("post_tags").insert({ post_id: created.id, tagged_user_id: person.id, tagger_id: userId });
      if (!tagError) await notify(supabase, person.id, userId, "mention", created.id);
    }
  }
  return created;
}
