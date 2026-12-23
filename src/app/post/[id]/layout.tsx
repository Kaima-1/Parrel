import type { Metadata } from "next";
import { clip, firstImage, pageMeta, publicClient } from "@/lib/server/seo";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return {};
  const db = publicClient();
  const { data: post } = await db.from("posts").select("*").eq("id", id).maybeSingle();
  if (!post) return {};
  const { data: author } = await db.from("profiles").select("username, display_name").eq("id", post.user_id).maybeSingle();
  const who = author?.display_name || author?.username || "Someone";
  return pageMeta({
    title: `${who} on Parrel`,
    description: clip(post.content, 180) || `See this post by ${who} on Parrel.`,
    image: firstImage(post.image_urls),
    path: `/post/${id}`,
  });
}

export default async function PostLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  // Reading the param on the server lets the client page use useParams without bailing out during prerender.
  await params;
  return children;
}
