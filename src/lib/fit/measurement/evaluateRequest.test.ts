import { describe, expect, it } from "vitest";
import {
  assessGarmentSizes,
  bodyPointsFor,
  CATEGORY_FIT_POINTS,
  evaluateMaterialEvidence,
  findRuleSet,
  FIT_CATEGORIES,
  FIT_RULE_SETS,
  FIT_STYLE_OPTIONS,
  garmentPointsFor,
  isFitPreference,
  isUsableRuleSet,
  normalizeMaterial,
  parseConstruction,
  parseEvaluateRequest,
  type FitRuleSet,
} from "./index";

const validRequest = {
  category: "skirts",
  construction: { style: "a_line" },
  intendedFit: "regular",
  preference: "relaxed",
  material: { composition: "100% cotton", stretch: "none", stretchDirection: "unknown", recovery: "unknown", lining: "unlined" },
  body: {
    measurements: {
      waist: { value: "29 1/2", unit: "in" },
      hip: { cm: 100, source: "tailor_measured" },
    },
  },
  variants: [
    {
      id: "m",
      label: "M",
      measurements: {
        waist: { value: "80", unit: "cm", basis: "circumference" },
        hip: { value: "51", unit: "cm", basis: "flat" },
        length: { value: "70", unit: "cm" },
      },
    },
  ],
};

describe("parseEvaluateRequest", () => {
  it("normalizes body and garment measurements into canonical centimetres", () => {
    const parsed = parseEvaluateRequest(validRequest);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const body = parsed.value.body.measurements;
    expect(body.waist).toEqual({ cm: 74.9, source: "self_reported" });
    expect(body.hip).toEqual({ cm: 100, source: "tailor_measured" });
    const garment = parsed.value.variants[0].measurements;
    expect(garment.waist).toEqual({ cm: 80, source: "seller_reported" });
    expect(garment.hip).toEqual({ cm: 102, source: "seller_reported" });
    expect(garment.length).toEqual({ cm: 70, source: "seller_reported" });
    expect(parsed.value.construction).toEqual({ style: "a_line" });
    expect(parsed.value.intendedFit).toBe("regular");
    expect(parsed.value.preference).toBe("relaxed");
    expect(parsed.value.material.stretch).toBe("none");
  });

  it("defaults fit fields when omitted and drops invalid style values", () => {
    const parsed = parseEvaluateRequest({
      ...validRequest,
      construction: { style: "bodycon", sleeves: "banana" },
      intendedFit: undefined,
      preference: undefined,
      material: undefined,
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.intendedFit).toBe("regular");
    expect(parsed.value.preference).toBe("regular");
    expect(parsed.value.construction).toEqual({});
    expect(parsed.value.material.stretch).toBe("unknown");
  });

  it("uses a top-level default unit only when raw values do not carry one", () => {
    const parsed = parseEvaluateRequest({
      ...validRequest,
      unit: "in",
      body: { measurements: { waist: { value: "30" } } },
      variants: [{ id: "m", measurements: { waist: { value: "31", basis: "circumference" }, length: { value: "28" } } }],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.body.measurements.waist?.cm).toBe(76.2);
    expect(parsed.value.variants[0].measurements.waist?.cm).toBe(78.7);
    expect(parsed.value.variants[0].measurements.length?.cm).toBe(71.1);
  });

  it("accepts canonical cm as full circumference for circumference points and linear cm for lengths", () => {
    const parsed = parseEvaluateRequest({
      ...validRequest,
      variants: [{ id: "m", measurements: { waist: { cm: 80 }, shoulder_width: { cm: 40 } } }],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.variants[0].measurements.waist?.cm).toBe(80);
    expect(parsed.value.variants[0].measurements.shoulder_width?.cm).toBe(40);
  });

  it("rejects unsupported categories, bad fit values and bad sources", () => {
    const badCategory = parseEvaluateRequest({ ...validRequest, category: "shoes" });
    expect(!badCategory.ok && badCategory.issues[0].code).toBe("invalid_category");

    const badFit = parseEvaluateRequest({ ...validRequest, preference: "tight" });
    expect(!badFit.ok && badFit.issues.some((i) => i.code === "invalid_fit" && i.point === "preference")).toBe(true);

    const badBodySource = parseEvaluateRequest({
      ...validRequest,
      body: { measurements: { waist: { cm: 74, source: "guess" } } },
    });
    expect(!badBodySource.ok && badBodySource.issues.some((i) => i.code === "invalid_source")).toBe(true);

    const badGarmentSource = parseEvaluateRequest({
      ...validRequest,
      variants: [{ id: "m", measurements: { waist: { cm: 80, source: "guessed" } } }],
    });
    expect(!badGarmentSource.ok && badGarmentSource.issues.some((i) => i.code === "invalid_source")).toBe(true);
  });

  it("rejects unknown points, duplicate ids and missing garment basis", () => {
    const unknown = parseEvaluateRequest({
      ...validRequest,
      body: { measurements: { wingspan: { cm: 100 } } },
      variants: [{ id: "m", measurements: { lapel: { cm: 30 } } }],
    });
    expect(!unknown.ok && unknown.issues.map((i) => i.code).sort()).toEqual(["unknown_point", "unknown_point"]);

    const dup = parseEvaluateRequest({ ...validRequest, variants: [validRequest.variants[0], validRequest.variants[0]] });
    expect(!dup.ok && dup.issues.some((i) => i.code === "duplicate_variant")).toBe(true);

    const noBasis = parseEvaluateRequest({
      ...validRequest,
      variants: [{ id: "m", measurements: { waist: { value: 40, unit: "cm" } } }],
    });
    expect(!noBasis.ok && noBasis.issues.some((i) => i.code === "basis_missing")).toBe(true);

    // Canonical cm is full circumference; a flat basis with cm must not silently double.
    const mixedBasis = parseEvaluateRequest({
      ...validRequest,
      variants: [{ id: "m", measurements: { waist: { cm: 40, basis: "flat" } } }],
    });
    expect(!mixedBasis.ok && mixedBasis.issues.some((i) => i.code === "basis_invalid")).toBe(true);
  });

  it("rejects prototype keys and over-limit payloads", () => {
    const proto = parseEvaluateRequest({
      ...validRequest,
      variants: [{ id: "m", measurements: { constructor: { cm: 1 } } }],
    });
    expect(!proto.ok && proto.issues.some((i) => i.code === "unknown_point")).toBe(true);

    const many = parseEvaluateRequest({
      ...validRequest,
      variants: Array.from({ length: 101 }, (_, i) => ({ id: `s${i}`, measurements: {} })),
    });
    expect(!many.ok && many.issues.some((i) => i.code === "too_many_variants")).toBe(true);

    const noVariants = parseEvaluateRequest({ ...validRequest, variants: [] });
    expect(!noVariants.ok && noVariants.issues.some((i) => i.code === "missing_variants")).toBe(true);
  });

  it("feeds the assessment directly and reports needs_calibration while rules are empty", () => {
    const parsed = parseEvaluateRequest(validRequest);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const request = parsed.value;
    const rules = findRuleSet(FIT_RULE_SETS, {
      category: request.category,
      intendedFit: request.intendedFit,
      preference: request.preference,
      style: request.construction.style,
    });
    const assessment = assessGarmentSizes({ ...request, sizes: request.variants, rules });
    expect(assessment.status).toBe("needs_calibration");
    expect(assessment.preference).toBe("relaxed");
    expect(assessment.intendedFit).toBe("regular");
    expect(assessment.sizes[0].areas.map((a) => a.point)).toEqual(["waist", "hip", "length"]);
    expect(assessment.sizes[0].missingBodyPoints).toEqual([]);
    expect(assessment.sizes[0].missingGarmentPoints).toEqual([]);
  });
});

describe("rule registry", () => {
  const base: FitRuleSet = {
    version: "base",
    category: "tops",
    intendedFit: "regular",
    preference: "regular",
    validation: "tailor_reviewed",
    points: {},
  };
  const query = { category: "tops" as const, intendedFit: "regular" as const, preference: "regular" as const };

  it("ships no calibrated rules by default", () => {
    expect(FIT_RULE_SETS).toEqual([]);
    expect(findRuleSet(FIT_RULE_SETS, query)).toBeNull();
  });

  it("prefers the most validated matching rule set", () => {
    const pilot = { ...base, version: "pilot", validation: "pilot_validated" as const };
    const draft = { ...base, version: "draft", validation: "draft" as const };
    expect(findRuleSet([draft, pilot, base], query)?.version).toBe("pilot");
    expect(findRuleSet([draft, base], query)?.version).toBe("base");
    expect(findRuleSet([draft], query)?.version).toBe("draft");
  });

  it("does not mix intended fit, shopper preference or unrelated styles", () => {
    expect(findRuleSet([base], { ...query, preference: "oversized" })).toBeNull();
    expect(findRuleSet([base], { ...query, intendedFit: "relaxed" })).toBeNull();
    const styled = { ...base, version: "a-line", style: "a_line" as const, category: "skirts" as const };
    const skirtQuery = { category: "skirts" as const, intendedFit: "regular" as const, preference: "regular" as const };
    expect(findRuleSet([styled], skirtQuery)).toBeNull();
    expect(findRuleSet([styled], { ...skirtQuery, style: "a_line" })?.version).toBe("a-line");
  });

  it("prefers a style-specific set over a category-wide set at the same validation level", () => {
    const styled = { ...base, version: "styled", style: "boxy" as const };
    expect(findRuleSet([base, styled], { ...query, style: "boxy" })?.version).toBe("styled");
    expect(findRuleSet([base, styled], query)?.version).toBe("base");
  });

  it("marks draft rules as unusable and wrong-query rules as unusable", () => {
    const draft = { ...base, validation: "draft" as const };
    expect(isUsableRuleSet(draft, query)).toBe(false);
    expect(isUsableRuleSet(base, query)).toBe(true);
    expect(isUsableRuleSet(base, { ...query, intendedFit: "fitted" })).toBe(false);
    expect(isUsableRuleSet(null, query)).toBe(false);
  });

  it("recognizes only supported fit preferences", () => {
    expect(["fitted", "regular", "relaxed", "oversized"].every(isFitPreference)).toBe(true);
    expect(isFitPreference("slim")).toBe(false);
    expect(isFitPreference(1)).toBe(false);
  });
});

describe("material evidence", () => {
  it("normalizes untrusted material data and drops invalid values", () => {
    const normalized = normalizeMaterial({
      composition: `  ${"cotton ".repeat(40)}`,
      stretch: "extremely",
      stretchDirection: "diagonal",
      recovery: "good",
      lining: 42,
    });
    expect(normalized.composition.length).toBe(160);
    expect(normalized.stretch).toBe("unknown");
    expect(normalized.stretchDirection).toBe("unknown");
    expect(normalized.recovery).toBe("good");
    expect(normalized.lining).toBe("unknown");
  });

  it("is level 1 when stretch is unknown and never eligible for stretch adjustments", () => {
    const evidence = evaluateMaterialEvidence(normalizeMaterial({ composition: "" }));
    expect(evidence.level).toBe(1);
    expect(evidence.sellerReportedOnly).toBe(true);
    expect(evidence.eligibleForStretchAdjustment).toBe(false);
    expect(evidence.notes.join(" ")).toMatch(/Stretch behaviour is unknown/);
  });

  it("is level 2 only with a stretch category and a direction, or a clear no-stretch claim", () => {
    const noStretch = evaluateMaterialEvidence(normalizeMaterial({ stretch: "none", stretchDirection: "unknown" }));
    expect(noStretch.level).toBe(2);
    expect(noStretch.eligibleForStretchAdjustment).toBe(false);

    const directionless = evaluateMaterialEvidence(normalizeMaterial({ stretch: "high", stretchDirection: "unknown" }));
    expect(directionless.level).toBe(1);
    expect(directionless.notes.join(" ")).toMatch(/direction is unknown/i);

    const reported = evaluateMaterialEvidence(normalizeMaterial({
      composition: "95% cotton, 5% elastane", stretch: "slight", stretchDirection: "horizontal", recovery: "unknown", lining: "unlined",
    }));
    expect(reported.level).toBe(2);
    expect(reported.notes.join(" ")).toMatch(/Recovery/i);
  });
});

describe("fit point mapping and construction", () => {
  it("keeps every category's fit points unique and grounded in its possible required/optional points", () => {
    for (const category of FIT_CATEGORIES) {
      const points = CATEGORY_FIT_POINTS[category];
      expect(new Set(points.map((p) => p.id)).size).toBe(points.length);
      // With construction unspecified every possible point is required or optional.
      const body = bodyPointsFor(category);
      const garment = garmentPointsFor(category);
      const bodyAll = new Set<string>([...body.required, ...body.optional]);
      const garmentAll = new Set<string>([...garment.required, ...garment.optional]);
      for (const binding of points) {
        expect(garmentAll.has(binding.garmentPoint)).toBe(true);
        if (binding.mode === "absolute") {
          expect(binding.bodyPoint).toBeUndefined();
        } else {
          expect(binding.bodyPoint).toBeDefined();
          if (binding.bodyPoint) expect(bodyAll.has(binding.bodyPoint)).toBe(true);
        }
      }
      // Every default required point has a comparison binding so it cannot be silently ignored.
      const pointIds = new Set<string>(points.map((p) => p.id));
      for (const required of body.required) expect(pointIds.has(required)).toBe(true);
      for (const required of garment.required) {
        expect(points.some((p) => p.garmentPoint === required && (p.mode === "absolute" || p.id === required))).toBe(true);
      }
    }
  });

  it("validates style values against the category", () => {
    expect(parseConstruction("skirts", { style: "a_line" }).style).toBe("a_line");
    expect(parseConstruction("skirts", { style: "bodycon" }).style).toBeUndefined();
    expect(parseConstruction("shirts_blouses", { sleeves: "long", hasCollar: true, style: "oversized" }))
      .toEqual({ sleeves: "long", hasCollar: true, style: "oversized" });
    for (const category of FIT_CATEGORIES) expect(FIT_STYLE_OPTIONS[category].length).toBeGreaterThan(1);
  });
});
