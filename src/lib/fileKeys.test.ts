import { describe, expect, it } from "vitest";
import { keyFromUrl } from "./fileKeys";

describe("keyFromUrl", () => {
  const base = "https://files.parrel.test";
  it("returns the key for one of our addresses", () => {
    expect(keyFromUrl(`${base}/post-1234-1700000000-ab12cd.webp`, base)).toBe("post-1234-1700000000-ab12cd.webp");
    expect(keyFromUrl(`${base}/post-1234-1700000000-ab12cd.webp?x=1`, `${base}/`)).toBe("post-1234-1700000000-ab12cd.webp");
  });
  it("ignores addresses that are not ours", () => {
    expect(keyFromUrl("https://other.test/post-1.webp", base)).toBeNull();
    expect(keyFromUrl(null, base)).toBeNull();
    expect(keyFromUrl(`${base}/a.webp`, undefined)).toBeNull();
  });
  it("refuses keys with folders or odd characters", () => {
    expect(keyFromUrl(`${base}/../secret.txt`, base)).toBeNull();
    expect(keyFromUrl(`${base}/folder/file.webp`, base)).toBeNull();
  });
});
