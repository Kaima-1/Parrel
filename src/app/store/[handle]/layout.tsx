import type { Metadata } from "next";
import { clip, pageMeta, publicClient } from "@/lib/server/seo";

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const handle = decodeURIComponent((await params).handle).toLowerCase();
  if (!/^[a-z0-9_.-]{1,40}$/.test(handle)) return {};
  const { data: s } = await publicClient().from("stores").select("*").eq("handle", handle).maybeSingle();
  if (!s) return {};
  return pageMeta({
    title: `${s.name} (@${s.handle}) | Parrel`,
    description: clip(s.description, 180) || `Shop ${s.name} on Parrel.`,
    image: s.banner_url || s.logo_url || null,
  });
}

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return children;
}
