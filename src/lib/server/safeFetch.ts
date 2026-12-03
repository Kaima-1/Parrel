import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/** True for addresses that must never be fetched on a user's behalf (this machine, home networks, cloud metadata) */
export function isPrivateAddress(ip: string): boolean {
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return isPrivateAddress(v.slice(7));
  if (isIP(v) === 6) return v === "::" || v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe8") || v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb");
  const p = v.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = p;
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

/** Looks at the first bytes to tell what an image really is. The file name and the server's label are not trusted. */
export function sniffImage(b: Uint8Array): { ext: string; type: string } | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: "png", type: "image/png" };
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return { ext: "gif", type: "image/gif" };
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { ext: "webp", type: "image/webp" };
  if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 && b[8] === 0x61 && b[9] === 0x76 && b[10] === 0x69 && b[11] === 0x66) return { ext: "avif", type: "image/avif" };
  return null;
}

async function assertPublicHost(u: URL) {
  if (u.protocol !== "https:") throw new Error("Only https links are allowed.");
  if (u.port && u.port !== "443") throw new Error("Unusual port.");
  if (u.username || u.password) throw new Error("Links with a login are not allowed.");
  if (isIP(u.hostname)) { if (isPrivateAddress(u.hostname)) throw new Error("Private address."); return; }
  const addrs = await lookup(u.hostname, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) throw new Error("Private address.");
}

/** Downloads one picture from a public https link: follows at most 3 redirects, re-checks every hop, stops at the size limit.
 *  The host is checked just before the request. A site that changes its address in between is the one case this cannot catch. */
export async function fetchPublicImage(raw: string, maxBytes = 8 * 1024 * 1024): Promise<{ bytes: Uint8Array; ext: string; type: string }> {
  let url = new URL(raw);
  for (let hop = 0; hop < 4; hop++) {
    await assertPublicHost(url);
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8000), headers: { Accept: "image/*", "User-Agent": "ParrelImport/1.0" } });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) throw new Error("Bad redirect.");
      url = new URL(loc, url);
      continue;
    }
    if (!res.ok || !res.body) throw new Error("Could not download.");
    const declared = Number(res.headers.get("content-length") || 0);
    if (declared > maxBytes) throw new Error("Too large.");
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > maxBytes) { await reader.cancel(); throw new Error("Too large."); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) { bytes.set(c, off); off += c.length; }
    const kind = sniffImage(bytes);
    if (!kind) throw new Error("Not a supported picture.");
    return { bytes, ...kind };
  }
  throw new Error("Too many redirects.");
}
