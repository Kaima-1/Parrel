import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { fetchPublicImage } from "@/lib/server/safeFetch";

export const runtime = "nodejs";

// Copies product pictures from other websites into Parrel's own storage during a CSV import,
// so imported products keep their pictures even if the original shop changes or goes away.
const MAX_URLS = 8;

export async function POST(req: Request) {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET || !R2_PUBLIC_URL) {
    return NextResponse.json({ error: "File storage is not configured." }, { status: 501 });
  }
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Please log in." }, { status: 401 });
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data: { user } } = await sb.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });
  // Only people who own a store import products
  const { data: store } = await createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { global: { headers: { Authorization: `Bearer ${token}` } } })
    .from("stores").select("id").eq("owner_id", user.id).maybeSingle();
  if (!store) return NextResponse.json({ error: "Only store owners can import." }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const urls: string[] = Array.isArray(body?.urls) ? body.urls.filter((u: unknown) => typeof u === "string").slice(0, MAX_URLS) : [];
  if (!urls.length) return NextResponse.json({ results: {} });

  const own = R2_PUBLIC_URL.replace(/\/$/, "");
  const r2 = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });

  const results: Record<string, string | null> = {};
  for (const src of urls) {
    if (src.startsWith(own)) { results[src] = src; continue; }
    try {
      const img = await fetchPublicImage(src);
      const key = `import-${user.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${img.ext}`;
      await r2.send(new PutObjectCommand({ Bucket: R2_BUCKET, Key: key, Body: img.bytes, ContentType: img.type, CacheControl: "public, max-age=31536000, immutable" }));
      results[src] = `${own}/${key}`;
    } catch {
      results[src] = null; // the original link stays in place for this picture
    }
  }
  return NextResponse.json({ results });
}
