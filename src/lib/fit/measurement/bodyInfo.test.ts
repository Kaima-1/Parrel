import { describe, expect, it } from "vitest";
import {
  BODY_SEXES,
  BODY_TYPES_BY_SEX,
  bodyPointLabel,
  bodyTypesForSex,
  isBodyTypeForSex,
  normalizeBodyInfo,
  readStoredBodyInfo,
} from "./index";

describe("body sex and body types", () => {
  it("offers exactly three distinct body types per sex with stable ids", () => {
    for (const sex of BODY_SEXES) {
      const options = BODY_TYPES_BY_SEX[sex];
      expect(options).toHaveLength(3);
      expect(new Set(options.map((option) => option.id)).size).toBe(3);
      for (const option of options) {
        expect(option.label.length).toBeGreaterThan(0);
        expect(option.hint.length).toBeGreaterThan(0);
      }
    }
    const all = BODY_SEXES.flatMap((sex) => BODY_TYPES_BY_SEX[sex].map((option) => option.id));
    expect(new Set(all).size).toBe(6);
    expect(bodyTypesForSex("female").map((option) => option.id)).toEqual(["hourglass", "pear", "apple"]);
    expect(bodyTypesForSex("male").map((option) => option.id)).toEqual(["rectangle", "inverted_triangle", "oval"]);
  });

  it("returns no body types until a valid sex is chosen", () => {
    expect(bodyTypesForSex("")).toEqual([]);
    expect(bodyTypesForSex("other")).toEqual([]);
    expect(bodyTypesForSex(null)).toEqual([]);
  });

  it("accepts a body type only for its own sex and rejects legacy values", () => {
    expect(isBodyTypeForSex("female", "hourglass")).toBe(true);
    expect(isBodyTypeForSex("male", "rectangle")).toBe(true);
    expect(isBodyTypeForSex("female", "rectangle")).toBe(false);
    expect(isBodyTypeForSex("male", "apple")).toBe(false);
    expect(isBodyTypeForSex("female", "curvy")).toBe(false);
    expect(isBodyTypeForSex(null, "pear")).toBe(false);
  });

  it("labels the chest point by sex and leaves every other point unchanged", () => {
    expect(bodyPointLabel("bust", "female")).toBe("Bust");
    expect(bodyPointLabel("bust", "male")).toBe("Chest");
    expect(bodyPointLabel("bust", null)).toBe("Bust / chest");
    expect(bodyPointLabel("waist", "female")).toBe("Waist");
    expect(bodyPointLabel("inseam", "male")).toBe("Inseam");
  });
});

describe("normalizeBodyInfo", () => {
  it("keeps sex and its matching body type", () => {
    const female = normalizeBodyInfo({ sex: "female", bodyType: "hourglass" });
    expect(female.issues).toEqual([]);
    expect(female.info).toEqual({ sex: "female", bodyType: "hourglass" });

    const male = normalizeBodyInfo({ sex: "male", bodyType: "inverted_triangle" });
    expect(male.issues).toEqual([]);
    expect(male.info).toEqual({ sex: "male", bodyType: "inverted_triangle" });
  });

  it("rejects a body type that belongs to the other sex but keeps the sex", () => {
    const result = normalizeBodyInfo({ sex: "male", bodyType: "pear" });
    expect(result.info).toEqual({ sex: "male" });
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].point).toBe("bodyType");
    expect(result.issues[0].message).toBe("Choose a male body type: Rectangle, Inverted triangle, Oval.");
  });

  it("rejects a body type when no sex is given", () => {
    const result = normalizeBodyInfo({ bodyType: "hourglass" });
    expect(result.info).toEqual({});
    expect(result.issues).toEqual([{ point: "bodyType", message: "Choose Female or Male before choosing a body type." }]);
  });

  it("rejects unknown sex values and legacy body types", () => {
    const badSex = normalizeBodyInfo({ sex: "other" });
    expect(badSex.info).toEqual({});
    expect(badSex.issues).toEqual([{ point: "sex", message: "Choose Female or Male." }]);

    const legacy = normalizeBodyInfo({ sex: "female", bodyType: "curvy" });
    expect(legacy.info).toEqual({ sex: "female" });
    expect(legacy.issues[0].point).toBe("bodyType");
  });

  it("still normalizes height and weight next to sex", () => {
    const result = normalizeBodyInfo({ sex: "female", height: "170", heightUnit: "cm", weightKg: "68" });
    expect(result.issues).toEqual([]);
    expect(result.info).toEqual({ sex: "female", heightCm: 170, weightKg: 68 });
  });
});

describe("readStoredBodyInfo", () => {
  it("reads a valid sex and body type back from details.body_info", () => {
    expect(readStoredBodyInfo({
      body_info: { heightCm: 175, weightKg: 72, sex: "male", bodyType: "oval" },
    })).toEqual({ heightCm: 175, weightKg: 72, sex: "male", bodyType: "oval" });
  });

  it("drops legacy body types and body types that do not match the stored sex", () => {
    expect(readStoredBodyInfo({ body_info: { bodyType: "slim" } }))
      .toEqual({ heightCm: null, weightKg: null, sex: null, bodyType: null });
    expect(readStoredBodyInfo({ body_info: { sex: "female", bodyType: "curvy" } }))
      .toEqual({ heightCm: null, weightKg: null, sex: "female", bodyType: null });
    expect(readStoredBodyInfo({ body_info: { sex: "female", bodyType: "rectangle" } }))
      .toEqual({ heightCm: null, weightKg: null, sex: "female", bodyType: null });
  });

  it("is defensive about missing or untrusted details", () => {
    expect(readStoredBodyInfo(null)).toEqual({ heightCm: null, weightKg: null, sex: null, bodyType: null });
    expect(readStoredBodyInfo({ body_info: { heightCm: 999, weightKg: -1, sex: "other" } }))
      .toEqual({ heightCm: null, weightKg: null, sex: null, bodyType: null });
  });
});
