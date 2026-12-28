import { describe, expect, it } from "vitest";
import { assessGarmentSizes, type FitRuleSet } from "./assessment";

const body = { measurements: { waist: { cm: 76 }, hip: { cm: 100 } } };
const sizes = [
  { id: "s", label: "S", measurements: { waist: { cm: 82 }, hip: { cm: 106 }, length: { cm: 70 } } },
  { id: "m", label: "M", measurements: { waist: { cm: 92 }, hip: { cm: 122 }, length: { cm: 72 } } },
];

const rules: FitRuleSet = {
  version: "test-1",
  category: "skirts",
  preference: "regular",
  validation: "pilot_validated",
  points: {
    waist: { minCm: 0, maxCm: 14, targetCm: 6, critical: true },
    hip: { minCm: 0, maxCm: 16, targetCm: 8, critical: true },
  },
};

describe("assessGarmentSizes", () => {
  it("does not invent fit thresholds or recommend a size without calibrated rules", () => {
    const result = assessGarmentSizes({ category: "skirts", preference: "regular", body, sizes });
    expect(result.status).toBe("needs_calibration");
    expect(result.recommendedSize).toBeNull();
    expect(result.sizes[0].areas.every((a) => a.status === "not_calibrated")).toBe(true);
  });

  it("ranks only sizes that satisfy every required area rule", () => {
    const result = assessGarmentSizes({ category: "skirts", preference: "regular", body, sizes, rules });
    expect(result.status).toBe("recommended");
    expect(result.recommendedSize?.id).toBe("s");
    expect(result.sizes.find((s) => s.sizeId === "m")?.status).toBe("rejected");
  });

  it("does not let a good average hide a critical area failure", () => {
    const strictRules: FitRuleSet = {
      ...rules,
      points: {
        waist: { minCm: 0, maxCm: 14, targetCm: 6, critical: true },
        hip: { minCm: 0, maxCm: 4, targetCm: 2, critical: true },
      },
    };
    const result = assessGarmentSizes({ category: "skirts", preference: "regular", body, sizes, rules: strictRules });
    expect(result.sizes.find((s) => s.sizeId === "s")?.status).toBe("rejected");
    expect(result.recommendedSize).toBeNull();
  });

  it("reports missing measurements progressively", () => {
    const result = assessGarmentSizes({
      category: "skirts", preference: "regular",
      body: { measurements: { waist: { cm: 76 } } },
      sizes,
      rules,
    });
    expect(result.status).toBe("needs_measurements");
    expect(result.missingBodyPoints).toContain("hip");
  });
});
