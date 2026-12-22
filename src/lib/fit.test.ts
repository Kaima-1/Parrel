import { describe, expect, it } from "vitest";
import { cleanRefs, parseMeasurements, recommendSize, refKey } from "./fit";

const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";
const V1 = "33333333-3333-4333-8333-333333333333";

describe("recommendSize", () => {
  const guide = "S: chest 82-86 cm, waist 62-66 cm | M: chest 87-91 cm, waist 67-71 cm | L: chest 92-96 cm, waist 72-76 cm";

  it("picks the size whose ranges contain the measurements", () => {
    const result = recommendSize(guide, { bust: 89, waist: 69 }, "regular");
    expect(result?.size).toBe("M");
    expect(result?.confidence).toBe("good");
  });

  it("returns null when the chart has no usable measurements", () => {
    expect(recommendSize("S | M | L", { bust: 89 }, "regular")).toBeNull();
    expect(recommendSize("", { bust: 89 }, "regular")).toBeNull();
  });
});

describe("parseMeasurements", () => {
  it("keeps valid values and drops invalid ones", () => {
    expect(parseMeasurements({ height: 170, weight: "bad", waist: 74, hips: 999 })).toEqual({ height: 170, waist: 74 });
    expect(parseMeasurements(null)).toEqual({});
  });

  it("keeps professional tailoring fields within range", () => {
    expect(parseMeasurements({ neck: 38, shoulder: 46, sleeve: 62, inseam: 80, thigh: 58, calf: 36, foot: 25.5 })).toEqual({
      neck: 38, shoulder: 46, sleeve: 62, inseam: 80, thigh: 58, calf: 36, foot: 25.5,
    });
    expect(parseMeasurements({ shoulder: 999, neck: "bad" })).toEqual({});
  });
});

describe("cleanRefs", () => {
  it("dedupes refs and rejects malformed ids", () => {
    const refs = cleanRefs([
      { productId: P1, variantId: V1 },
      { productId: P1, variantId: V1 },
      { productId: P2, variantId: null },
      { productId: "not-a-uuid", variantId: null },
    ]);
    expect(refs).toEqual([
      { productId: P1, variantId: V1 },
      { productId: P2, variantId: null },
    ]);
    expect(refKey(P2, null)).toBe(`${P2}:base`);
  });
});
