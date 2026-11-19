import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Gives a signed browser upload link for Cloudflare R2. Files go straight from the phone to R2, never through this server.
const MAX_BYTES = 50 * 1024 * 1024;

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
