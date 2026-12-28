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
    expect(new Set(all).size).toBe(4);
    expect(bodyTypesForSex("female").map((option) => option.label)).toEqual(["Slim", "Curvy", "Plus size"]);
    expect(bodyTypesForSex("male").map((option) => option.label)).toEqual(["Slim", "Athletic", "Plus size"]);
    expect(bodyTypesForSex("female").map((option) => option.id)).toEqual(["slim", "curvy", "plus_size"]);
    expect(bodyTypesForSex("male").map((option) => option.id)).toEqual(["slim", "athletic", "plus_size"]);
  });

  it("returns no body types until a valid sex is chosen", () => {
    expect(bodyTypesForSex("")).toEqual([]);
    expect(bodyTypesForSex("other")).toEqual([]);
    expect(bodyTypesForSex(null)).toEqual([]);
  });

  it("accepts a body type only for its own sex and rejects legacy values", () => {
    expect(isBodyTypeForSex("female", "curvy")).toBe(true);
    expect(isBodyTypeForSex("male", "athletic")).toBe(true);
    expect(isBodyTypeForSex("female", "athletic")).toBe(false);
    expect(isBodyTypeForSex("male", "curvy")).toBe(false);
    expect(isBodyTypeForSex("female", "hourglass")).toBe(false);
    expect(isBodyTypeForSex("male", "muscular")).toBe(false);
    expect(isBodyTypeForSex(null, "slim")).toBe(false);
    // Shared build terms are valid for both sexes.
    expect(isBodyTypeForSex("female", "slim")).toBe(true);
    expect(isBodyTypeForSex("male", "slim")).toBe(true);
    expect(isBodyTypeForSex("female", "plus_size")).toBe(true);
    expect(isBodyTypeForSex("male", "plus_size")).toBe(true);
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
    const female = normalizeBodyInfo({ sex: "female", bodyType: "curvy" });
    expect(female.issues).toEqual([]);
    expect(female.info).toEqual({ sex: "female", bodyType: "curvy" });

    const male = normalizeBodyInfo({ sex: "male", bodyType: "athletic" });
    expect(male.issues).toEqual([]);
    expect(male.info).toEqual({ sex: "male", bodyType: "athletic" });

    const plus = normalizeBodyInfo({ sex: "female", bodyType: "plus_size" });
    expect(plus.issues).toEqual([]);
    expect(plus.info).toEqual({ sex: "female", bodyType: "plus_size" });
  });

  it("rejects a body type that belongs to the other sex but keeps the sex", () => {
    const result = normalizeBodyInfo({ sex: "male", bodyType: "curvy" });
    expect(result.info).toEqual({ sex: "male" });
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].point).toBe("bodyType");
    expect(result.issues[0].message).toBe("Choose a male body type: Slim, Athletic, Plus size.");

    const female = normalizeBodyInfo({ sex: "female", bodyType: "athletic" });
    expect(female.info).toEqual({ sex: "female" });
    expect(female.issues[0].message).toBe("Choose a female body type: Slim, Curvy, Plus size.");
  });

  it("rejects a body type when no sex is given", () => {
    const result = normalizeBodyInfo({ bodyType: "curvy" });
    expect(result.info).toEqual({});
    expect(result.issues).toEqual([{ point: "bodyType", message: "Choose Female or Male before choosing a body type." }]);
  });

  it("rejects unknown sex values and older body type names", () => {
    const badSex = normalizeBodyInfo({ sex: "other" });
    expect(badSex.info).toEqual({});
    expect(badSex.issues).toEqual([{ point: "sex", message: "Choose Female or Male." }]);

    const legacy = normalizeBodyInfo({ sex: "female", bodyType: "hourglass" });
    expect(legacy.info).toEqual({ sex: "female" });
    expect(legacy.issues[0].point).toBe("bodyType");

    const oldMale = normalizeBodyInfo({ sex: "male", bodyType: "muscular" });
    expect(oldMale.info).toEqual({ sex: "male" });
    expect(oldMale.issues[0].point).toBe("bodyType");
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
      body_info: { heightCm: 175, weightKg: 72, sex: "male", bodyType: "athletic" },
    })).toEqual({ heightCm: 175, weightKg: 72, sex: "male", bodyType: "athletic" });
    expect(readStoredBodyInfo({ body_info: { sex: "female", bodyType: "plus_size" } }))
      .toEqual({ heightCm: null, weightKg: null, sex: "female", bodyType: "plus_size" });
  });

  it("drops older body type names and body types that do not match the stored sex", () => {
    expect(readStoredBodyInfo({ body_info: { bodyType: "muscular" } }))
      .toEqual({ heightCm: null, weightKg: null, sex: null, bodyType: null });
    expect(readStoredBodyInfo({ body_info: { sex: "female", bodyType: "hourglass" } }))
      .toEqual({ heightCm: null, weightKg: null, sex: "female", bodyType: null });
    expect(readStoredBodyInfo({ body_info: { sex: "male", bodyType: "curvy" } }))
      .toEqual({ heightCm: null, weightKg: null, sex: "male", bodyType: null });
  });

  it("is defensive about missing or untrusted details", () => {
    expect(readStoredBodyInfo(null)).toEqual({ heightCm: null, weightKg: null, sex: null, bodyType: null });
    expect(readStoredBodyInfo({ body_info: { heightCm: 999, weightKg: -1, sex: "other" } }))
      .toEqual({ heightCm: null, weightKg: null, sex: null, bodyType: null });
  });
});
