// One time clean up: shrinks the pictures that are already in the R2 bucket, keeping every file name the same so no link breaks.
// Run from the parrel folder.  Preview only:  node --env-file=.env.local scripts/compress-existing-media.mjs
// Really shrink them:                          node --env-file=.env.local scripts/compress-existing-media.mjs --apply
import { S3Client, ListObjectsV2Command, GetObjectCommand, PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";

const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) {
  console.error("Missing R2 settings in .env.local (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET).");
  process.exit(1);
}
const apply = process.argv.includes("--apply");
const r2 = new S3Client({
  region: "auto",
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});

// Same sizes the app now uses for new uploads (see presetFor in src/lib/social.ts)
function presetFor(key) {
  if (/^[^-]*(avatar|logo)/.test(key)) return { max: 640, quality: 85 };
  if (/^variant/.test(key)) return { max: 800, quality: 80 };
  if (/^[^-]*(banner|promo|advert)/.test(key)) return { max: 1600, quality: 80 };
  if (/^(chat|story|dispute)/.test(key)) return { max: 1280, quality: 78 };
  return { max: 1440, quality: 80 };
}

let token, seen = 0, changed = 0, saved = 0;
do {
  const page = await r2.send(new ListObjectsV2Command({ Bucket: R2_BUCKET, ContinuationToken: token }));
  for (const obj of page.Contents || []) {
    const ext = (obj.Key.split(".").pop() || "").toLowerCase();
    if (!["jpg", "jpeg", "png", "webp"].includes(ext)) continue;
    if (obj.Size < 150 * 1024) continue; // already small
    seen++;
    try {
      const head = await r2.send(new HeadObjectCommand({ Bucket: R2_BUCKET, Key: obj.Key }));
      if (head.Metadata?.compressed === "1") continue;
      const body = Buffer.from(await (await r2.send(new GetObjectCommand({ Bucket: R2_BUCKET, Key: obj.Key }))).Body.transformToByteArray());
      const { max, quality } = presetFor(obj.Key);
      let img = sharp(body).rotate().resize({ width: max, height: max, fit: "inside", withoutEnlargement: true });
      img = ext === "png" ? img.png({ palette: true, quality, compressionLevel: 9 }) : ext === "webp" ? img.webp({ quality }) : img.jpeg({ quality, mozjpeg: true });
      const out = await img.toBuffer();
      if (out.length > obj.Size * 0.9) continue; // not worth replacing
      changed++;
      saved += obj.Size - out.length;
      console.log(`${apply ? "shrunk" : "would shrink"} ${obj.Key}: ${(obj.Size / 1024).toFixed(0)} KB -> ${(out.length / 1024).toFixed(0)} KB`);
      if (apply) {
        await r2.send(new PutObjectCommand({
          Bucket: R2_BUCKET, Key: obj.Key, Body: out, ContentType: head.ContentType,
          CacheControl: "public, max-age=31536000, immutable", Metadata: { compressed: "1" },
        }));
      }
    } catch (err) {
      console.log(`skipped ${obj.Key}: ${err.message}`);
    }
  }
  token = page.IsTruncated ? page.NextContinuationToken : undefined;
} while (token);
console.log(`\nLooked at ${seen} large pictures, ${apply ? "shrunk" : "could shrink"} ${changed}, saving about ${(saved / 1024 / 1024).toFixed(1)} MB.${apply ? "" : " Run again with --apply to do it."}`);
