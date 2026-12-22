import { describe, expect, it } from "vitest";
import { cleanRefs, itemSoldOut, parseMeasurements, recommendSize, resolveItem } from "./fit";

describe("fit estimates", () => {
  it("converts inches and rejects invalid measurements", () => {
    expect(parseMeasurements({ waist: "30" }, true)).toEqual({ waist: 76.2 });
    expect(() => parseMeasurements({ waist: "-1" }, false)).toThrow();
  });
  it("uses only explicit matching chart ranges", () => {
    expect(recommendSize("S: waist 68-74 cm | M: waist 75-82 cm", { waist: 78 })).toBe("M");
    expect(recommendSize("S: regular fit", { waist: 78 })).toBeNull();
    expect(recommendSize("S: waist 68-74 cm", { waist: 90 })).toBeNull();
  });
  it("discards invalid and duplicate references", () => {
    const r = { productId: "00000000-0000-0000-0000-000000000001", variantId: null };
    expect(cleanRefs([r, r, null])).toEqual([r]);
  });
  it("marks missing variants unavailable", () => {
    const item = resolveItem({ productId: "p", variantId: "v" }, [{ id: "p", stock: 5 }], new Set());
    expect(item && itemSoldOut(item)).toBe(true);
  });
});
