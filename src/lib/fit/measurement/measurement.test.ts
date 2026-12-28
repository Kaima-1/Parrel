import { describe, expect, it } from "vitest";
import {
  CM_PER_INCH, MEASUREMENT_DEFINITIONS_VERSION, BODY_POINTS, GARMENT_POINTS, BODY_POINT_IDS, GARMENT_POINT_IDS,
  parseMeasurement, toCm, fromCm, roundCm,
  normalizeBodyMeasurement, normalizeGarmentMeasurement, normalizeBodyProfile, normalizeGarmentSize,
  bodyPointsFor, garmentPointsFor, missingBodyPoints, missingGarmentPoints, FIT_CATEGORIES, CATEGORY_SPECS,
} from "./index";

describe("units", () => {
  it("uses 2.54 cm per inch", () => {
    expect(CM_PER_INCH).toBe(2.54);
    expect(toCm(10, "in")).toBeCloseTo(25.4, 10);
    expect(toCm(10, "cm")).toBe(10);
    expect(fromCm(25.4, "in")).toBeCloseTo(10, 10);
  });
  it("rounds to one decimal in cm", () => {
    expect(roundCm(81.28)).toBe(81.3);
    expect(roundCm(76.2)).toBe(76.2);
  });
});

describe("parseMeasurement", () => {
  it("reads plain and decimal numbers", () => {
    expect(parseMeasurement("32")).toEqual({ value: 32, unit: null });
    expect(parseMeasurement(" 32.5 ")).toEqual({ value: 32.5, unit: null });
    expect(parseMeasurement("32,5")).toEqual({ value: 32.5, unit: null });
  });
  it("reads tailor-style fractions", () => {
    expect(parseMeasurement("32 1/2")).toEqual({ value: 32.5, unit: null });
    expect(parseMeasurement("32\u00bd")).toEqual({ value: 32.5, unit: null });
    expect(parseMeasurement("1/2")).toEqual({ value: 0.5, unit: null });
  });
  it("reads trailing units", () => {
    expect(parseMeasurement("81 cm")).toEqual({ value: 81, unit: "cm" });
    expect(parseMeasurement("32in")).toEqual({ value: 32, unit: "in" });
    expect(parseMeasurement('32"')).toEqual({ value: 32, unit: "in" });
    expect(parseMeasurement("32 1/2 inches")).toEqual({ value: 32.5, unit: "in" });
  });
  it("rejects anything ambiguous or broken", () => {
    for (const bad of ["", "abc", "32 1/0", "32 3/2", "1,2,3", "32.5 1/2", "-5", "32 cm 4"]) {
      expect(parseMeasurement(bad)).toBeNull();
    }
  });
});

describe("definitions", () => {
  it("has a definition for every id, keyed by its own id", () => {
    for (const id of BODY_POINT_IDS) expect(BODY_POINTS[id].id).toBe(id);
    for (const id of GARMENT_POINT_IDS) expect(GARMENT_POINTS[id].id).toBe(id);
  });
  it("has sane ranges and is flagged as draft", () => {
    for (const def of [...Object.values(BODY_POINTS), ...Object.values(GARMENT_POINTS)]) {
      expect(def.plausibleCm[0]).toBeGreaterThan(0);
      expect(def.plausibleCm[1]).toBeGreaterThan(def.plausibleCm[0]);
    }
    expect(MEASUREMENT_DEFINITIONS_VERSION).toMatch(/draft/);
  });
});

describe("normalizeBodyMeasurement", () => {
  it("converts inches to cm", () => {
    const r = normalizeBodyMeasurement("bust", { value: 36, unit: "in" });
    expect(r.ok && r.value.cm).toBe(91.4);
    expect(r.ok && r.value.enteredUnit).toBe("in");
  });
  it("takes the unit from typed text, and the explicit unit wins over default", () => {
    const typed = normalizeBodyMeasurement("waist", { value: "28 1/2in" });
    expect(typed.ok && typed.value.cm).toBe(72.4);
    const dflt = normalizeBodyMeasurement("waist", { value: "72" }, { defaultUnit: "cm" });
    expect(dflt.ok && dflt.value.cm).toBe(72);
  });
  it("requires a unit from somewhere", () => {
    const r = normalizeBodyMeasurement("waist", { value: 30 });
    expect(!r.ok && r.issues[0].code).toBe("unit_missing");
  });
  it("rejects unknown points, zero, negatives, NaN and junk text", () => {
    expect(!normalizeBodyMeasurement("elbow", { value: 30, unit: "cm" }).ok).toBe(true);
    const zero = normalizeBodyMeasurement("bust", { value: 0, unit: "cm" });
    expect(!zero.ok && zero.issues[0].code).toBe("non_positive");
    const nan = normalizeBodyMeasurement("bust", { value: NaN, unit: "cm" });
    expect(!nan.ok && nan.issues[0].code).toBe("not_a_number");
    const junk = normalizeBodyMeasurement("bust", { value: "about 90", unit: "cm" });
    expect(!junk.ok && junk.issues[0].code).toBe("unparseable");
  });
  it("does not treat prototype keys as points", () => {
    const r = normalizeBodyMeasurement("constructor", { value: 30, unit: "cm" });
    expect(!r.ok && r.issues[0].code).toBe("unknown_point");
  });
  it("spots a likely unit mix-up in both directions", () => {
    const cmAsInches = normalizeBodyMeasurement("bust", { value: 36, unit: "cm" });
    expect(!cmAsInches.ok && cmAsInches.issues[0].code).toBe("possible_unit_mix_up");
    const inAsCm = normalizeBodyMeasurement("bust", { value: 90, unit: "in" });
    expect(!inAsCm.ok && inAsCm.issues[0].code).toBe("possible_unit_mix_up");
  });
  it("flags values outside any plausible reading", () => {
    const r = normalizeBodyMeasurement("bust", { value: 900, unit: "cm" });
    expect(!r.ok && r.issues[0].code).toBe("out_of_range");
  });
  it("stamps the definitions version", () => {
    const r = normalizeBodyMeasurement("hip", { value: 100, unit: "cm" });
    expect(r.ok && r.value.definitionsVersion).toBe(MEASUREMENT_DEFINITIONS_VERSION);
  });
});

describe("normalizeGarmentMeasurement", () => {
  it("doubles flat circumference points", () => {
    const r = normalizeGarmentMeasurement("bust", { value: 50, unit: "cm", basis: "flat" });
    expect(r.ok && r.value.cm).toBe(100);
    expect(r.ok && r.value.enteredValue).toBe(50);
    expect(r.ok && r.value.enteredBasis).toBe("flat");
  });
  it("keeps full circumference as is", () => {
    const r = normalizeGarmentMeasurement("waist", { value: 30, unit: "in", basis: "circumference" });
    expect(r.ok && r.value.cm).toBe(76.2);
  });
  it("doubles after converting units, then rounds once", () => {
    const r = normalizeGarmentMeasurement("hip", { value: 19.5, unit: "in", basis: "flat" });
    expect(r.ok && r.value.cm).toBe(99.1); // 19.5 * 2.54 * 2 = 99.06
  });
  it("makes sellers say flat or circumference for circumference points", () => {
    const r = normalizeGarmentMeasurement("bust", { value: 40, unit: "in" });
    expect(!r.ok && r.issues[0].code).toBe("basis_missing");
    const bad = normalizeGarmentMeasurement("bust", { value: 40, unit: "in", basis: "linear" });
    expect(!bad.ok && bad.issues[0].code).toBe("basis_invalid");
  });
  it("treats lengths as linear and refuses flat/circumference for them", () => {
    const ok = normalizeGarmentMeasurement("inseam", { value: 30, unit: "in" });
    expect(ok.ok && ok.value.cm).toBe(76.2);
    expect(ok.ok && ok.value.enteredBasis).toBe("linear");
    const bad = normalizeGarmentMeasurement("inseam", { value: 30, unit: "in", basis: "flat" });
    expect(!bad.ok && bad.issues[0].code).toBe("basis_invalid");
  });
  it("catches a flat width entered as a full circumference", () => {
    const r = normalizeGarmentMeasurement("bust", { value: 20, unit: "in", basis: "circumference" });
    expect(!r.ok && r.issues[0].code).toBe("possible_basis_mix_up");
  });
  it("catches a full circumference entered as flat", () => {
    const r = normalizeGarmentMeasurement("bust", { value: 150, unit: "cm", basis: "flat" }); // 300 cm after doubling: too big
    expect(!r.ok && r.issues[0].code).toBe("possible_basis_mix_up");
  });
  it("carries an optional stretch state through untouched", () => {
    const r = normalizeGarmentMeasurement("waist", { value: 34, unit: "cm", basis: "flat", state: "relaxed" });
    expect(r.ok && r.value.state).toBe("relaxed");
    expect(r.ok && r.value.cm).toBe(68);
  });
});

describe("category measurement mapping", () => {
  it("compares a sleeve to the upper-arm point rather than the armhole seam", () => {
    const body = bodyPointsFor("shirts_blouses", { sleeves: "short" });
    const garment = garmentPointsFor("shirts_blouses", { sleeves: "short" });
    expect(body.required).toContain("upper_arm");
    expect(garment.required).toContain("sleeve_width");
    expect(garment.required).not.toContain("armhole");
  });
  it("requires a body neck and garment collar only for a collared shirt", () => {
    expect(bodyPointsFor("shirts_blouses", { hasCollar: true }).required).toContain("neck");
    expect(garmentPointsFor("shirts_blouses", { hasCollar: true }).required).toContain("collar");
  });
});

describe("whole-set normalization", () => {
  it("keeps valid points and reports the bad ones", () => {
    const { measurements, issues } = normalizeBodyProfile({
      bust: { value: 36, unit: "in" },
      waist: { value: 0, unit: "in" },
      hip: { value: 100, unit: "cm" },
    });
    expect(Object.keys(measurements).sort()).toEqual(["bust", "hip"]);
    expect(issues).toHaveLength(1);
    expect(issues[0].point).toBe("waist");
  });
  it("normalizes a garment size", () => {
    const { measurements, issues } = normalizeGarmentSize({
      bust: { value: 48, unit: "cm", basis: "flat" },
      length: { value: 60, unit: "cm" },
    });
    expect(issues).toEqual([]);
    expect(measurements.bust?.cm).toBe(96);
    expect(measurements.length?.cm).toBe(60);
  });
});

describe("category requirements", () => {
  it("knows all five initial categories", () => {
    expect([...FIT_CATEGORIES].sort()).toEqual(["dresses", "shirts_blouses", "skirts", "tops", "trousers"]);
    for (const c of FIT_CATEGORIES) expect(CATEGORY_SPECS[c]).toBeDefined();
  });
  it("drops sleeve points for sleeveless garments", () => {
    const g = garmentPointsFor("dresses", { sleeves: "none" });
    expect(g.required).not.toContain("sleeve_width");
    expect(g.required).not.toContain("sleeve_length");
    expect(g.optional).not.toContain("sleeve_length");
    expect(bodyPointsFor("dresses", { sleeves: "none" }).required).not.toContain("upper_arm");
  });
  it("requires sleeve length only for long sleeves", () => {
    expect(garmentPointsFor("shirts_blouses", { sleeves: "long" }).required).toContain("sleeve_length");
    const short = garmentPointsFor("shirts_blouses", { sleeves: "short" });
    expect(short.required).not.toContain("sleeve_length");
    expect(short.optional).toContain("sleeve_length");
    expect(short.required).toContain("sleeve_width");
  });
  it("keeps sleeve points optional when sleeves are unknown", () => {
    const g = garmentPointsFor("tops");
    expect(g.required).not.toContain("sleeve_width");
    expect(g.optional).toContain("sleeve_width");
    expect(g.required).not.toContain("armhole");
    expect(g.optional).not.toContain("armhole");
  });
  it("requires a collar only when the shirt has one", () => {
    expect(garmentPointsFor("shirts_blouses", { hasCollar: true }).required).toContain("collar");
    expect(garmentPointsFor("shirts_blouses", { hasCollar: false }).required).not.toContain("collar");
    expect(garmentPointsFor("shirts_blouses", { hasCollar: false }).optional).not.toContain("collar");
  });
  it("does not leak state between calls", () => {
    garmentPointsFor("shirts_blouses", { hasCollar: true, sleeves: "long" });
    expect(garmentPointsFor("shirts_blouses", { sleeves: "none", hasCollar: false }).required).toEqual(["bust", "waist", "shoulder_width"]);
    expect(CATEGORY_SPECS.shirts_blouses.garment.required).toEqual(["bust", "waist", "shoulder_width"]);
  });
  it("lists what a customer still needs to provide (progressive profile)", () => {
    expect(missingBodyPoints("skirts", [])).toEqual(["waist", "hip"]);
    expect(missingBodyPoints("skirts", ["waist"])).toEqual(["hip"]);
    expect(missingBodyPoints("trousers", ["waist", "hip", "thigh", "inseam"])).toEqual([]);
  });
  it("lists what a seller still needs to provide", () => {
    expect(missingGarmentPoints("skirts", ["waist", "hip"])).toEqual(["length"]);
    expect(missingGarmentPoints("trousers", ["waist"])).toEqual(["hip", "thigh", "inseam"]);
  });
});
