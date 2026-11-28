import { createClient } from "@supabase/supabase-js";
import type { Metadata } from "next";

/** A read only client for public pages. It sees only what a signed out visitor may see. */
export function publicClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
}

export function clip(text: unknown, max: number): string {
  const s = String(text ?? "").replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

export const isVideo = (url?: string | null) => !!url && /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url);
export const firstImage = (urls?: string[] | null) => (urls || []).find((u) => u && !isVideo(u)) || null;

/** Title, description and share image for a page, in the form WhatsApp, Instagram, X and Google read. */
export function pageMeta(opts: { title: string; description: string; image?: string | null }): Metadata {
  const title = clip(opts.title, 70);
  const description = clip(opts.description, 200);
  return {
    title,
    description,
    openGraph: { title, description, siteName: "Parrel", type: "website", ...(opts.image ? { images: [{ url: opts.image }] } : {}) },
    twitter: { card: opts.image ? "summary_large_image" : "summary", title, description, ...(opts.image ? { images: [opts.image] } : {}) },
  };
}

/** Safe to put inside a script tag: a less than sign can never close the tag. */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
