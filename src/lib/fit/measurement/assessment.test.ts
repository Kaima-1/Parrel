import { describe, expect, it } from "vitest";
import {
  assessGarmentSizes,
  FIT_DISCLAIMER,
  FIT_ENGINE_VERSION,
  MEASUREMENT_DEFINITIONS_VERSION,
  type FitRuleSet,
  type FitSizeInput,
} from "./index";

const body = { measurements: { waist: { cm: 76 }, hip: { cm: 100 } } };
const sizes: FitSizeInput[] = [
  { id: "s", label: "S", measurements: { waist: { cm: 82 }, hip: { cm: 106 }, length: { cm: 70 } } },
  { id: "m", label: "M", measurements: { waist: { cm: 92 }, hip: { cm: 122 }, length: { cm: 72 } } },
];

const rules: FitRuleSet = {
  version: "test-1",
  category: "skirts",
  intendedFit: "regular",
  preference: "regular",
  validation: "pilot_validated",
  points: {
    waist: { minCm: 0, maxCm: 14, targetCm: 6, critical: true },
    hip: { minCm: 0, maxCm: 16, targetCm: 8, critical: true },
    length: { minCm: 60, maxCm: 85, targetCm: 70 },
  },
};

const run = (overrides: Partial<Parameters<typeof assessGarmentSizes>[0]> = {}) =>
  assessGarmentSizes({
    category: "skirts",
    intendedFit: "regular",
    preference: "regular",
    body,
    sizes,
    rules,
    ...overrides,
  });

describe("assessment without calibrated rules", () => {
  it("does not invent fit thresholds or recommend a size", () => {
    const result = run({ rules: null });
    expect(result.status).toBe("needs_calibration");
    expect(result.recommendedSize).toBeNull();
    expect(result.fitAssessment).toEqual([]);
    expect(result.rulesVersion).toBeNull();
    expect(result.calibration).toBe("uncalibrated");
    expect(result.sizes[0].status).toBe("not_assessable");
    expect(result.sizes[0].areas.every((a) => a.status === "not_calibrated")).toBe(true);
    expect(result.sizes[0].areas.map((a) => a.point)).toEqual(["waist", "hip", "length"]);
    expect(result.missingInformation.calibration.missingPoints).toEqual(["waist", "hip", "length"]);
    expect(result.confidence.level).toBe("none");
    expect(result.algorithmVersion).toBe(FIT_ENGINE_VERSION);
    expect(result.definitionsVersion).toBe(MEASUREMENT_DEFINITIONS_VERSION);
    expect(result.disclaimer).toBe(FIT_DISCLAIMER);
  });

  it("still reports the measured differences in cm for the shopper and seller to see", () => {
    const result = run({ rules: null });
    const waist = result.sizes[0].areas.find((a) => a.point === "waist");
    expect(waist).toMatchObject({ bodyCm: 76, garmentCm: 82, differenceCm: 6, status: "not_calibrated", mode: "ease" });
    const length = result.sizes[0].areas.find((a) => a.point === "length");
    expect(length).toMatchObject({ bodyCm: null, garmentCm: 70, differenceCm: null, mode: "absolute" });
  });

  it("treats draft rules as unusable for a recommendation", () => {
    const result = run({ rules: { ...rules, version: "working-draft", validation: "draft" } });
    expect(result.status).toBe("needs_calibration");
    expect(result.recommendedSize).toBeNull();
    expect(result.calibration).toBe("uncalibrated");
    expect(result.missingInformation.calibration).toMatchObject({
      ruleSetMatched: true,
      ruleSetUsable: false,
      ruleSetVersion: "working-draft",
      validation: "draft",
    });
  });

  it("needs calibration when the rule set has no rule for one required point", () => {
    const partial: FitRuleSet = { ...rules, points: { waist: rules.points.waist, hip: rules.points.hip } };
    const result = run({ rules: partial });
    expect(result.status).toBe("needs_calibration");
    expect(result.missingInformation.calibration.missingPoints).toEqual(["length"]);
    expect(result.sizes.every((size) => size.status === "not_assessable")).toBe(true);
    expect(result.sizes[0].uncalibratedPoints).toEqual(["length"]);
  });

  it("ignores malformed rules instead of trusting them", () => {
    const bad: FitRuleSet = {
      ...rules,
      points: {
        waist: { minCm: 10, maxCm: 2, targetCm: 6, critical: true },
        hip: { minCm: 0, maxCm: 16, targetCm: 8, weight: 0 },
        length: { minCm: 60, maxCm: 85, targetCm: 70 },
      },
    };
    const result = run({ rules: bad });
    expect(result.status).toBe("needs_calibration");
    expect(result.missingInformation.calibration.missingPoints).toEqual(["waist", "hip"]);
  });
});

describe("size ranking with calibrated rules", () => {
  it("recommends the size inside every range and rejects a critical violation", () => {
    const result = run();
    expect(result.status).toBe("recommended");
    expect(result.rulesVersion).toBe("test-1");
    expect(result.calibration).toBe("pilot_validated");
    expect(result.recommendedSize).toEqual({ id: "s", label: "S", warnings: [] });
    expect(result.sizes.find((s) => s.sizeId === "s")?.status).toBe("acceptable");
    expect(result.sizes.find((s) => s.sizeId === "s")?.score).toBe(0);
    expect(result.sizes.find((s) => s.sizeId === "m")?.status).toBe("not_recommended");
    expect(result.sizes.find((s) => s.sizeId === "m")?.failedCriticalPoints.sort()).toEqual(["hip", "waist"]);
    expect(result.fitAssessment.map((a) => a.point)).toEqual(["waist", "hip", "length"]);
  });

  it("does not let a good average hide a critical area failure", () => {
    const strict: FitRuleSet = {
      ...rules,
      points: { ...rules.points, hip: { minCm: 0, maxCm: 4, targetCm: 2, critical: true } },
    };
    const result = run({ rules: strict });
    expect(result.sizes.find((s) => s.sizeId === "s")?.status).toBe("not_recommended");
    expect(result.sizes.find((s) => s.sizeId === "s")?.failedCriticalPoints).toEqual(["hip"]);
    expect(result.recommendedSize).toBeNull();
    expect(result.status).toBe("no_acceptable_size");
  });

  it("keeps non-critical violations as warnings with a penalty instead of rejecting the size", () => {
    const soft: FitRuleSet = {
      ...rules,
      points: {
        waist: { minCm: 0, maxCm: 10, targetCm: 5, critical: false },
        hip: { minCm: 0, maxCm: 16, targetCm: 8, critical: false },
        length: { minCm: 60, maxCm: 85, targetCm: 70 },
      },
    };
    const result = run({ rules: soft });
    expect(result.status).toBe("recommended");
    expect(result.recommendedSize?.id).toBe("s");
    // M is 6 cm too loose on the waist and 6 cm too loose on the hip; length is within range:
    // (6 + 6 + 0) / 3 assessed points = 4
    const m = result.sizes.find((s) => s.sizeId === "m");
    expect(m?.status).toBe("acceptable_with_warning");
    expect(m?.score).toBe(4);
    expect(m?.warnings).toHaveLength(2);
    expect(result.alternatives).toHaveLength(1);
    expect(result.alternatives[0]).toMatchObject({ id: "m", label: "M", score: 4, status: "acceptable_with_warning" });
    expect(result.alternatives[0].tradeOff).toMatch(/More room/);
  });

  it("applies asymmetric tight and loose penalties so a slightly roomy size can beat a much tighter one", () => {
    const asymmetric: FitRuleSet = {
      ...rules,
      points: {
        waist: { minCm: 0, maxCm: 10, targetCm: 5, critical: false, tightPenaltyPerCm: 3, loosePenaltyPerCm: 1 },
        hip: { minCm: 0, maxCm: 20, targetCm: 8, critical: false },
        length: { minCm: 60, maxCm: 85, targetCm: 70 },
      },
    };
    const tightAndRoomy: FitSizeInput[] = [
      { id: "tight", label: "Tight", measurements: { waist: { cm: 72 }, hip: { cm: 106 }, length: { cm: 70 } } },
      { id: "roomy", label: "Roomy", measurements: { waist: { cm: 90 }, hip: { cm: 106 }, length: { cm: 70 } } },
    ];
    const result = run({ rules: asymmetric, sizes: tightAndRoomy });
    // tight: 4 cm below the waist interval * 3 = 12; roomy: 4 cm above * 1 = 4.
    // Both are divided by the 3 assessed points (waist, hip, length).
    expect(result.sizes.find((s) => s.sizeId === "tight")?.score).toBe(4);
    expect(result.sizes.find((s) => s.sizeId === "roomy")?.score).toBe(1.33);
    expect(result.recommendedSize?.id).toBe("roomy");
    expect(result.alternatives.map((a) => a.id)).toEqual(["tight"]);
    expect(result.alternatives[0].tradeOff).toMatch(/Closer fit/);
  });

  it("weights fit points in the score", () => {
    const weighted: FitRuleSet = {
      ...rules,
      points: {
        waist: { minCm: 0, maxCm: 10, targetCm: 5, critical: false, weight: 3 },
        hip: { minCm: 0, maxCm: 16, targetCm: 8, critical: false, weight: 1 },
        length: { minCm: 60, maxCm: 85, targetCm: 70 },
      },
    };
    const result = run({ rules: weighted });
    // M: waist 6 over * weight 3 = 18, hip 6 over * weight 1 = 6, length 0 * weight 1.
    // Total penalty 24 / total weight 5 = 4.8
    expect(result.sizes.find((s) => s.sizeId === "m")?.score).toBe(4.8);
  });

  it("ranks every size independently and exposes the alternative's trade-off", () => {
    const soft: FitRuleSet = {
      ...rules,
      points: {
        waist: { minCm: 0, maxCm: 10, targetCm: 5, critical: false },
        hip: { minCm: 0, maxCm: 16, targetCm: 8, critical: false },
        length: { minCm: 60, maxCm: 85, targetCm: 70 },
      },
    };
    const onlyMedium = [sizes[1]];
    const result = run({ rules: soft, sizes: onlyMedium });
    expect(result.status).toBe("recommended");
    expect(result.recommendedSize?.id).toBe("m");
    expect(result.recommendedSize?.warnings).toHaveLength(2);
    expect(result.fitAssessment).toHaveLength(3);
  });
});

describe("intended fit, preference and style stay separate", () => {
  it("does not use a rule set built for another preference", () => {
    const result = run({ preference: "oversized" });
    expect(result.status).toBe("needs_calibration");
    expect(result.preference).toBe("oversized");
    expect(result.intendedFit).toBe("regular");
    expect(result.missingInformation.calibration.ruleSetMatched).toBe(false);
  });

  it("does not use a rule set built for another intended fit", () => {
    const result = run({ intendedFit: "relaxed" });
    expect(result.status).toBe("needs_calibration");
    expect(result.intendedFit).toBe("relaxed");
    expect(result.preference).toBe("regular");
  });

  it("preserves both the garment's intended fit and the shopper's preference in the result", () => {
    const result = run();
    expect(result.intendedFit).toBe("regular");
    expect(result.preference).toBe("regular");
  });

  it("matches style-specific rules only when the garment style matches", () => {
    const aLine: FitRuleSet = { ...rules, version: "a-line-1", style: "a_line" };
    expect(run({ rules: aLine, construction: { style: "a_line" } }).status).toBe("recommended");
    expect(run({ rules: aLine, construction: { style: "straight" } }).status).toBe("needs_calibration");
    expect(run({ rules: aLine, construction: {} }).status).toBe("needs_calibration");
  });
});

describe("explicit body to garment mapping", () => {
  const shirtBody = {
    measurements: {
      bust: { cm: 100 },
      waist: { cm: 85 },
      shoulder_width: { cm: 40 },
      upper_arm: { cm: 30 },
      arm_length: { cm: 60 },
      neck: { cm: 38 },
    },
  };
  const shirtSize: FitSizeInput[] = [{
    id: "m",
    label: "M",
    measurements: {
      bust: { cm: 112 },
      waist: { cm: 96 },
      shoulder_width: { cm: 44 },
      sleeve_width: { cm: 36 },
      sleeve_length: { cm: 62 },
      collar: { cm: 40 },
    },
  }];
  const shirtRules: FitRuleSet = {
    version: "shirt-test",
    category: "shirts_blouses",
    intendedFit: "regular",
    preference: "regular",
    validation: "pilot_validated",
    points: {
      bust: { minCm: 8, maxCm: 20, targetCm: 12, critical: true },
      waist: { minCm: 8, maxCm: 20, targetCm: 12, critical: true },
      shoulder_width: { minCm: 2, maxCm: 8, targetCm: 4, critical: true },
      upper_arm: { minCm: 2, maxCm: 10, targetCm: 5, critical: true },
      arm_length: { mode: "length", minCm: 0, maxCm: 4, targetCm: 2, critical: true },
      neck: { minCm: 0, maxCm: 4, targetCm: 2, critical: true },
    },
  };
  const shirt = (overrides: Partial<Parameters<typeof assessGarmentSizes>[0]> = {}) =>
    assessGarmentSizes({
      category: "shirts_blouses",
      construction: { sleeves: "long", hasCollar: true },
      intendedFit: "regular",
      preference: "regular",
      body: shirtBody,
      sizes: shirtSize,
      rules: shirtRules,
      ...overrides,
    });

  it("compares upper arm with sleeve width, arm length with sleeve length and neck with collar", () => {
    const result = shirt();
    expect(result.status).toBe("recommended");
    const areas = result.fitAssessment;
    expect(areas.find((a) => a.point === "upper_arm")).toMatchObject({
      garmentPoint: "sleeve_width", bodyCm: 30, garmentCm: 36, differenceCm: 6, mode: "ease", status: "within_range",
    });
    expect(areas.find((a) => a.point === "arm_length")).toMatchObject({
      garmentPoint: "sleeve_length", bodyCm: 60, garmentCm: 62, differenceCm: 2, mode: "length", status: "within_range",
    });
    expect(areas.find((a) => a.point === "neck")).toMatchObject({
      garmentPoint: "collar", bodyCm: 38, garmentCm: 40, differenceCm: 2, mode: "ease", status: "within_range",
    });
    // The armhole seam is never compared with the body upper arm.
    expect(areas.some((a) => a.point === "armhole" || a.garmentPoint === "armhole")).toBe(false);
  });

  it("reports a sleeve that is too short as a length problem, not as circumference tightness", () => {
    const shortSleeve = [{ ...shirtSize[0], measurements: { ...shirtSize[0].measurements, sleeve_length: { cm: 56 } } }];
    const result = shirt({ sizes: shortSleeve });
    const sleeve = result.sizes[0].areas.find((a) => a.point === "arm_length");
    expect(sleeve).toMatchObject({ mode: "length", differenceCm: -4, status: "too_short", critical: true });
    expect(result.sizes[0].failedCriticalPoints).toContain("arm_length");
    expect(result.status).toBe("no_acceptable_size");
    expect(result.fitAssessment).toEqual([]);
  });

  it("reports a tight sleeve as too_tight on the upper-arm fit point", () => {
    const tight = [{ ...shirtSize[0], measurements: { ...shirtSize[0].measurements, sleeve_width: { cm: 28 } } }];
    const result = shirt({ sizes: tight });
    expect(result.sizes[0].areas.find((a) => a.point === "upper_arm")).toMatchObject({ differenceCm: -2, status: "too_tight" });
    expect(result.sizes[0].failedCriticalPoints).toContain("upper_arm");
  });

  it("drops sleeve rules for a sleeveless garment and does not require those measurements", () => {
    const sleevelessBody = { measurements: { bust: { cm: 100 }, waist: { cm: 85 }, shoulder_width: { cm: 40 } } };
    const sleevelessSize: FitSizeInput[] = [{ id: "m", label: "M", measurements: { bust: { cm: 112 }, waist: { cm: 96 }, shoulder_width: { cm: 44 } } }];
    const result = assessGarmentSizes({
      category: "shirts_blouses",
      construction: { sleeves: "none", hasCollar: false },
      intendedFit: "regular",
      preference: "regular",
      body: sleevelessBody,
      sizes: sleevelessSize,
      rules: shirtRules,
    });
    expect(result.status).toBe("recommended");
    expect(result.fitAssessment.map((a) => a.point)).toEqual(["bust", "waist", "shoulder_width"]);
  });

  it("supports trouser length points and garment-only dimensions", () => {
    const trouserRules: FitRuleSet = {
      version: "trouser-test",
      category: "trousers",
      intendedFit: "regular",
      preference: "regular",
      validation: "tailor_reviewed",
      points: {
        waist: { minCm: 0, maxCm: 6, targetCm: 2, critical: true },
        hip: { minCm: 2, maxCm: 14, targetCm: 6, critical: true },
        thigh: { minCm: 2, maxCm: 14, targetCm: 6, critical: true },
        inseam: { mode: "length", minCm: -4, maxCm: 4, targetCm: 0, critical: true },
        front_rise: { mode: "absolute", minCm: 26, maxCm: 31, targetCm: 28 },
      },
    };
    const result = assessGarmentSizes({
      category: "trousers",
      construction: {},
      intendedFit: "regular",
      preference: "regular",
      body: { measurements: { waist: { cm: 80 }, hip: { cm: 98 }, thigh: { cm: 58 }, inseam: { cm: 78 } } },
      sizes: [{
        id: "m",
        label: "M",
        measurements: {
          waist: { cm: 84 }, hip: { cm: 104 }, thigh: { cm: 64 },
          inseam: { cm: 76 }, front_rise: { cm: 29 }, back_rise: { cm: 38 },
        },
      }],
      rules: trouserRules,
    });
    expect(result.status).toBe("recommended");
    const inseam = result.fitAssessment.find((a) => a.point === "inseam");
    expect(inseam).toMatchObject({ mode: "length", bodyCm: 78, garmentCm: 76, differenceCm: -2, status: "within_range" });
    const rise = result.fitAssessment.find((a) => a.point === "front_rise");
    expect(rise).toMatchObject({ mode: "absolute", bodyCm: null, garmentCm: 29, differenceCm: 1, status: "within_range" });
    // Optional points without a rule (back_rise) are not scored and do not block a recommendation.
    expect(result.fitAssessment.some((a) => a.point === "back_rise")).toBe(false);
  });
});

describe("progressive missing information", () => {
  it("asks only for the body measurements this garment needs", () => {
    const result = run({ body: { measurements: { waist: { cm: 76 } } } });
    expect(result.status).toBe("needs_measurements");
    expect(result.recommendedSize).toBeNull();
    expect(result.missingInformation.body).toEqual(["hip"]);
    expect(result.sizes[0].missingBodyPoints).toEqual(["hip"]);
  });

  it("reports missing seller measurements per size without hiding an assessable size", () => {
    const partial: FitSizeInput[] = [
      sizes[0],
      { id: "m", label: "M", measurements: { waist: { cm: 92 } } },
    ];
    const result = run({ sizes: partial });
    expect(result.status).toBe("recommended");
    expect(result.recommendedSize?.id).toBe("s");
    expect(result.missingInformation.garment).toEqual({ m: ["hip", "length"] });
    expect(result.sizes.find((s) => s.sizeId === "m")?.status).toBe("not_assessable");
  });

  it("asks for seller measurements when no size has complete garment data", () => {
    const result = run({ sizes: [{ id: "m", label: "M", measurements: { waist: { cm: 92 } } }] });
    expect(result.status).toBe("needs_measurements");
    expect(result.missingInformation.garment).toEqual({ m: ["hip", "length"] });
  });

  it("does not treat missing optional measurements as missing required information", () => {
    const topsRules: FitRuleSet = {
      version: "tops-test",
      category: "tops",
      intendedFit: "regular",
      preference: "regular",
      validation: "pilot_validated",
      points: {
        bust: { minCm: 6, maxCm: 20, targetCm: 12, critical: true },
        shoulder_width: { minCm: 0, maxCm: 8, targetCm: 3, critical: true },
      },
    };
    const result = assessGarmentSizes({
      category: "tops",
      construction: {},
      intendedFit: "regular",
      preference: "regular",
      body: { measurements: { bust: { cm: 100 }, shoulder_width: { cm: 40 } } },
      sizes: [{ id: "m", label: "M", measurements: { bust: { cm: 112 }, shoulder_width: { cm: 44 } } }],
      rules: topsRules,
    });
    expect(result.status).toBe("recommended");
    expect(result.missingInformation.body).toEqual([]);
  });
});

describe("confidence reflects evidence, not a claimed probability", () => {
  it("is moderate for pilot-validated rules with self-reported body and seller-reported garment data", () => {
    const result = run();
    expect(result.confidence.level).toBe("moderate");
    expect(result.confidence.reasons.join(" ")).toMatch(/self-reported/i);
    expect(result.confidence.reasons.join(" ")).toMatch(/seller-reported/i);
  });

  it("is high only when rules are pilot validated and both sides were independently measured", () => {
    const measuredBody = {
      measurements: { waist: { cm: 76, source: "tailor_measured" as const }, hip: { cm: 100, source: "tailor_measured" as const } },
    };
    const measuredSize: FitSizeInput[] = [{
      id: "s", label: "S",
      measurements: {
        waist: { cm: 82, source: "independently_measured" },
        hip: { cm: 106, source: "independently_measured" },
        length: { cm: 70, source: "independently_measured" },
      },
    }];
    const result = run({ body: measuredBody, sizes: measuredSize });
    expect(result.confidence.level).toBe("high");
  });

  it("is low when rules are only tailor reviewed and data is self/seller reported", () => {
    const result = run({ rules: { ...rules, validation: "tailor_reviewed" } });
    expect(result.confidence.level).toBe("low");
    expect(result.confidence.reasons.join(" ")).toMatch(/not yet been validated/i);
  });

  it("drops one level when the recommended size has warnings", () => {
    const soft: FitRuleSet = {
      ...rules,
      points: {
        waist: { minCm: 0, maxCm: 10, targetCm: 5, critical: false },
        hip: { minCm: 0, maxCm: 16, targetCm: 8, critical: false },
        length: { minCm: 60, maxCm: 85, targetCm: 70 },
      },
    };
    const result = run({ rules: soft, sizes: [sizes[1]] });
    expect(result.recommendedSize?.warnings.length).toBeGreaterThan(0);
    expect(result.confidence.level).toBe("low");
  });
});
