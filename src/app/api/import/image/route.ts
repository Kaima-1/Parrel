import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { lookup } from "dns/promises";
import { isIP } from "net";
import { randomBytes } from "crypto";

export const runtime = "nodejs";
export const maxDuration = 30;

// Copies one product picture from another website into Parrel's own storage (Cloudflare R2), for CSV imports.
// Safe by design: only https links, never private or internal addresses, only real photos (no svg), at most 8 MB.
const MAX_BYTES = 8 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };

function privateAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:");
}

async function safeUrl(raw: string): Promise<URL | null> {
  let u: URL;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return null;
  try {
    const addrs = await lookup(u.hostname, { all: true });
    if (!addrs.length || addrs.some((a) => privateAddress(a.address))) return null;
  } catch { return null; }
  return u;
}

async function fetchImage(raw: string): Promise<{ bytes: Buffer; type: string } | string> {
  let url = await safeUrl(raw);
  for (let hop = 0; hop < 4 && url; hop++) {
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15000), headers: { "User-Agent": "ParrelImport/1.0", Accept: "image/*" } });
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      url = next ? await safeUrl(new URL(next, url).toString()) : null;
      continue;
    }
    if (!res.ok) return "The picture link did not open.";
    const type = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!TYPES[type]) return "That link is not a photo Parrel accepts.";
    const declared = Number(res.headers.get("content-length") || 0);
    if (declared > MAX_BYTES) return "The picture is too large.";
    const reader = res.body?.getReader();
    if (!reader) return "The picture could not be read.";
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_BYTES) { await reader.cancel(); return "The picture is too large."; }
      chunks.push(value);
    }
    return { bytes: Buffer.concat(chunks), type };
  }
  return "That picture link is not allowed.";
}

export async function POST(req: Request) {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET || !R2_PUBLIC_URL) {
    return NextResponse.json({ error: "R2 is not configured" }, { status: 501 });
  }
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Please log in." }, { status: 401 });
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data: { user } } = await sb.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  const { url } = await req.json().catch(() => ({}));
  if (typeof url !== "string" || url.length > 2000) return NextResponse.json({ error: "Invalid link." }, { status: 400 });

  const got = await fetchImage(url);
  if (typeof got === "string") return NextResponse.json({ error: got }, { status: 422 });

  const key = `product-${user.id}-${Date.now()}-${randomBytes(4).toString("hex")}.${TYPES[got.type]}`;
  const r2 = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  try {
    await r2.send(new PutObjectCommand({ Bucket: R2_BUCKET, Key: key, Body: got.bytes, ContentType: got.type, CacheControl: "public, max-age=31536000, immutable" }));
  } catch {
    return NextResponse.json({ error: "Could not save the picture." }, { status: 502 });
  }
  return NextResponse.json({ publicUrl: `${R2_PUBLIC_URL.replace(/\/$/, "")}/${key}` });
}
