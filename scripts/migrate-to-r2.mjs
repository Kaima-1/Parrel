// One time copy of every file in the Supabase bucket post_media into the R2 bucket, keeping the same file names.
// Run: node --env-file=.env.local scripts/migrate-to-r2.mjs   (safe to run again, files already copied are skipped)
import { createClient } from "@supabase/supabase-js";
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
if (!url || !key || !R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) {
  console.error("Missing values in .env.local. Needed: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET");
  process.exit(1);
}

const SOURCE_BUCKET = "post_media";
const sb = createClient(url, key);
const r2 = new S3Client({
  region: "auto",
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});

let offset = 0, copied = 0, skipped = 0, failed = 0, folders = 0;
for (;;) {
  const { data, error } = await sb.storage.from(SOURCE_BUCKET).list("", { limit: 100, offset, sortBy: { column: "name", order: "asc" } });
  if (error) { console.error("Could not list files:", error.message); process.exit(1); }
  if (!data || data.length === 0) break;
  for (const f of data) {
    if (!f.id) { folders++; continue; }
    try {
      const exists = await r2.send(new HeadObjectCommand({ Bucket: R2_BUCKET, Key: f.name })).then(() => true, () => false);
      if (exists) { skipped++; continue; }
      const res = await fetch(`${url}/storage/v1/object/public/${SOURCE_BUCKET}/${encodeURIComponent(f.name)}`);
      if (!res.ok) throw new Error(`download failed (${res.status})`);
      const body = Buffer.from(await res.arrayBuffer());
      await r2.send(new PutObjectCommand({
        Bucket: R2_BUCKET,
        Key: f.name,
        Body: body,
        ContentType: f.metadata?.mimetype || res.headers.get("content-type") || "application/octet-stream",
        CacheControl: "public, max-age=31536000, immutable",
      }));
      copied++;
      console.log("copied", f.name);
    } catch (e) {
      failed++;
      console.error("FAILED", f.name, e.message);
    }
  }
  offset += data.length;
}
console.log(`Done. Copied ${copied}, already there ${skipped}, failed ${failed}, folders skipped ${folders}.`);
