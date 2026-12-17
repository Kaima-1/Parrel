import { cache, Suspense } from "react";
import type { Metadata } from "next";
import { abs, clip, firstImage, jsonLd, pageMeta, publicClient } from "@/lib/server/seo";
import { formatPrice } from "@/lib/format";

const getProduct = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await publicClient().from("products").select("*").eq("id", id).eq("published", true).maybeSingle();
  if (!data) return null;
  const { data: store } = await publicClient().from("stores").select("name, handle").eq("id", data.store_id).maybeSingle();
  return { ...data, store_name: store?.name || "", store_handle: store?.handle || "" };
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = await getProduct((await params).id);
  if (!p) return {};
  return pageMeta({
    title: `${p.title} | Parrel`,
    description: `${formatPrice(p.price)}${p.store_name ? ` from ${p.store_name}` : ""}. ${clip(p.description, 140)}`,
    image: firstImage(p.image_urls),
    path: `/product/${p.id}`,
  });
}

// The structured data for search engines loads in its own boundary, so the page and its loading screen never wait for the database
async function ProductJsonLd({ params }: { params: Promise<{ id: string }> }) {
  const p = await getProduct((await params).id);
  return (
    <>
      {p && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLd({
              "@context": "https://schema.org",
              "@type": "Product",
              name: p.title,
              description: clip(p.description, 300) || undefined,
              image: (p.image_urls || []).filter(Boolean).slice(0, 4),
              ...(p.sku ? { sku: p.sku } : {}),
              offers: { "@type": "Offer", priceCurrency: "NGN", price: (p.price / 100).toFixed(2), availability: (p.stock ?? 0) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
            }),
          }}
        />
      )}
      {p && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLd({
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Parrel", item: abs("/") },
                ...(p.store_handle ? [{ "@type": "ListItem", position: 2, name: p.store_name, item: abs(`/store/${p.store_handle}`) }] : []),
                { "@type": "ListItem", position: p.store_handle ? 3 : 2, name: p.title },
              ],
            }),
          }}
        />
      )}
    </>
  );
}

export default async function ProductLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  // Reading the param on the server lets the client page use useParams without bailing out during prerender.
  await params;
  return (
    <>
      <Suspense fallback={null}><ProductJsonLd params={params} /></Suspense>
      {children}
    </>
  );
}
