import { describe, expect, it } from "vitest";
import { isPrivateAddress, sniffImage } from "@/lib/server/safeFetch";

describe("isPrivateAddress", () => {
  it("blocks home, local and metadata addresses", () => {
    for (const ip of ["127.0.0.1", "10.0.0.5", "172.16.4.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "0.0.0.0", "100.64.0.1", "::1", "fd00::1", "::ffff:127.0.0.1", "fe80::1"]) expect(isPrivateAddress(ip)).toBe(true);
  });
  it("allows ordinary public addresses", () => {
    for (const ip of ["8.8.8.8", "172.32.0.1", "104.18.2.3", "2606:4700::1111"]) expect(isPrivateAddress(ip)).toBe(false);
  });
});

describe("sniffImage", () => {
  const pad = (a: number[]) => new Uint8Array([...a, ...new Array(16).fill(0)]);
  it("recognises real pictures by their first bytes", () => {
    expect(sniffImage(pad([0xff, 0xd8, 0xff, 0xe0]))?.ext).toBe("jpg");
    expect(sniffImage(pad([0x89, 0x50, 0x4e, 0x47]))?.ext).toBe("png");
    expect(sniffImage(pad([0x47, 0x49, 0x46, 0x38]))?.ext).toBe("gif");
    expect(sniffImage(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))?.ext).toBe("webp");
  });
  it("refuses pages, scripts and vector files", () => {
    expect(sniffImage(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>"))).toBeNull();
    expect(sniffImage(new TextEncoder().encode("<html><script>alert(1)</script></html>"))).toBeNull();
  });
});
