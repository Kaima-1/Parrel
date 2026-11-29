import type { Metadata } from "next";
import { clip, pageMeta, publicClient } from "@/lib/server/seo";

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const username = decodeURIComponent((await params).username).toLowerCase();
  if (!/^[a-z0-9_.]{1,40}$/.test(username)) return {};
  const { data: p } = await publicClient().from("profiles").select("*").eq("username", username).maybeSingle();
  if (!p) return {};
  return pageMeta({
    title: `${p.display_name || p.username} (@${p.username}) | Parrel`,
    description: clip(p.bio, 180) || `Follow @${p.username} on Parrel.`,
    image: p.avatar_url || null,
    path: `/user/${p.username}`,
  });
}

export default function UserLayout({ children }: { children: React.ReactNode }) {
  return children;
}
