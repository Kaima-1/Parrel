import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Gives a signed browser upload link for Cloudflare R2. Files go straight from the phone to R2, never through this server.
const MAX_BYTES = 50 * 1024 * 1024;

// Only ordinary photos, videos, voice notes and documents. Pages and scripts (html, svg, js, xml) are refused,
// because a file served from our own storage address could otherwise run code in someone's browser.
const ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "gif", "avif", "heic", "heif", "mp4", "m4v", "webm", "mov", "mp3", "m4a", "ogg", "oga", "wav", "aac", "weba", "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "zip", "rar"]);
const MEDIA_PREFIXES = ["image/", "video/", "audio/"];
const OTHER_TYPES = /^(application\/(pdf|zip|x-zip-compressed|x-rar-compressed|vnd\.rar|msword|octet-stream|vnd\.ms-excel|vnd\.ms-powerpoint|vnd\.openxmlformats-officedocument\.[a-z.]+)|text\/(plain|csv))$/;

function allowedFile(path: string, contentType: unknown): boolean {
  const ext = (path.split(".").pop() || "").toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) return false;
  const type = String(contentType || "application/octet-stream").split(";")[0].trim().toLowerCase();
  if (type === "image/svg+xml") return false;
  return MEDIA_PREFIXES.some((p) => type.startsWith(p)) || OTHER_TYPES.test(type);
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

  const { path, contentType, size } = await req.json().catch(() => ({}));
  if (typeof path !== "string" || !/^[a-zA-Z0-9._-]{5,200}$/.test(path) || !path.includes(user.id)) {
    return NextResponse.json({ error: "Invalid file name." }, { status: 400 });
  }
  if (!allowedFile(path, contentType)) {
    return NextResponse.json({ error: "This type of file is not allowed." }, { status: 400 });
  }
  if (typeof size !== "number" || size <= 0 || size > MAX_BYTES) {
    return NextResponse.json({ error: "File is too large." }, { status: 400 });
  }

  const r2 = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  const uploadUrl = await getSignedUrl(
    r2,
    new PutObjectCommand({ Bucket: R2_BUCKET, Key: path, ContentType: contentType || "application/octet-stream", CacheControl: "public, max-age=31536000, immutable" }),
    { expiresIn: 300 }
  );
  return NextResponse.json({ uploadUrl, publicUrl: `${R2_PUBLIC_URL.replace(/\/$/, "")}/${path}` });
}
