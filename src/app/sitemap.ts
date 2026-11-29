import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";

export const revalidate = 3600;

// Lists the public pages so search engines can find stores and products
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/explore`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/pricing`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/guidelines`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/help`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/showcase`, changeFrequency: "daily", priority: 0.6 },
    { url: `${base}/refund-policy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/seller-policy`, changeFrequency: "yearly", priority: 0.2 },
  ];
  try {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    const [{ data: stores }, { data: products }] = await Promise.all([
      supabase.from("stores").select("handle, created_at").limit(2000),
      supabase.from("products").select("id, created_at").eq("published", true).limit(5000),
    ]);
    (stores || []).forEach((s: any) => entries.push({ url: `${base}/store/${s.handle}`, lastModified: s.created_at, priority: 0.7 }));
    (products || []).forEach((p: any) => entries.push({ url: `${base}/product/${p.id}`, lastModified: p.created_at, priority: 0.6 }));
  } catch { /* the static pages are still listed */ }
  return entries;
}
