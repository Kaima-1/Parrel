import { cache } from "react";
import type { Metadata } from "next";
import { abs, clip, jsonLd, pageMeta, publicClient } from "@/lib/server/seo";

const getStore = cache(async (raw: string) => {
  const handle = decodeURIComponent(raw).toLowerCase();
  if (!/^[a-z0-9_.-]{1,40}$/.test(handle)) return null;
  const { data } = await publicClient().from("stores").select("*").eq("handle", handle).maybeSingle();
  return data || null;
});

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const s = await getStore((await params).handle);
  if (!s) return {};
  return pageMeta({
    title: `${s.name} (@${s.handle}) | Parrel`,
    description: clip(s.description, 180) || `Shop ${s.name} on Parrel.`,
    image: s.banner_url || s.logo_url || null,
    path: `/store/${s.handle}`,
  });
}

export default async function StoreLayout({ children, params }: { children: React.ReactNode; params: Promise<{ handle: string }> }) {
  const s = await getStore((await params).handle);
  return (
    <>
      {s && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLd({
              "@context": "https://schema.org",
              "@type": "Store",
              name: s.name,
              url: abs(`/store/${s.handle}`),
              description: clip(s.description, 300) || undefined,
              image: s.logo_url || s.banner_url || undefined,
            }),
          }}
        />
      )}
      {children}
    </>
  );
}
