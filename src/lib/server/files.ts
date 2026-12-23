import "server-only";
import { DeleteObjectsCommand, ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";
import { serviceClient } from "@/lib/server/service";
import { keyFromUrl, PERSONAL_FILE_PREFIXES } from "@/lib/fileKeys";

const env = () => process.env;
export const filesConfigured = () => !!(env().R2_ACCOUNT_ID && env().R2_ACCESS_KEY_ID && env().R2_SECRET_ACCESS_KEY && env().R2_BUCKET && env().R2_PUBLIC_URL);

function client() {
  return new S3Client({
    region: "auto",
    endpoint: `https://${env().R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: env().R2_ACCESS_KEY_ID!, secretAccessKey: env().R2_SECRET_ACCESS_KEY! },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}

async function deleteKeys(r2: S3Client, keys: string[]) {
  for (let i = 0; i < keys.length; i += 1000) {
    const chunk = keys.slice(i, i + 1000);
    const res = await r2.send(new DeleteObjectsCommand({ Bucket: env().R2_BUCKET, Delete: { Objects: chunk.map((Key) => ({ Key })), Quiet: true } }));
    if (res.Errors && res.Errors.length > 0) throw new Error(res.Errors[0].Message || "Could not delete some files");
  }
}

/** Removes the files that deleted posts and products left behind. A picture that something else still shows is kept (the database checks that). */
export async function flushFileCleanup(limit = 100): Promise<{ deleted: number }> {
  if (!filesConfigured()) return { deleted: 0 };
  const svc = serviceClient();
  const { data, error } = await svc.rpc("claim_file_cleanup", { p_limit: limit });
  if (error) throw error;
  const urls: string[] = (data || []).map((r: any) => r.url);
  const pairs = urls.map((url) => ({ url, key: keyFromUrl(url, env().R2_PUBLIC_URL) })).filter((p): p is { url: string; key: string } => !!p.key);
  if (pairs.length === 0) return { deleted: 0 };
  try {
    await deleteKeys(client(), pairs.map((p) => p.key));
    return { deleted: pairs.length };
  } catch (e) {
    await svc.rpc("requeue_file_cleanup", { p_urls: pairs.map((p) => p.url) });
    throw e;
  }
}

/** Removes a person's own uploads (photos, stories, chat files, store images) when their account is deleted. */
export async function deleteUserFiles(userId: string): Promise<number> {
  if (!filesConfigured() || !/^[0-9a-f-]{36}$/i.test(userId)) return 0;
  const r2 = client();
  let total = 0;
  for (const prefix of PERSONAL_FILE_PREFIXES) {
    let token: string | undefined;
    do {
      const page = await r2.send(new ListObjectsV2Command({ Bucket: env().R2_BUCKET, Prefix: `${prefix}-${userId}-`, ContinuationToken: token }));
      const keys = (page.Contents || []).map((o) => o.Key!).filter(Boolean);
      if (keys.length > 0) { await deleteKeys(r2, keys); total += keys.length; }
      token = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (token);
  }
  return total;
}
