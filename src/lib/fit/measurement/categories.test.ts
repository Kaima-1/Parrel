import { describe, expect, it } from "vitest";
import {
  FIT_ELIGIBLE_SHOP_CATEGORIES,
  isFitEligibleShopCategory,
  parseConstruction,
  bodyPointsFor,
  garmentPointsFor,
} from "./categories";

describe("fit shop-category eligibility", () => {
  it("lists only women's and men's clothing", () => {
    expect([...FIT_ELIGIBLE_SHOP_CATEGORIES]).toEqual(["women", "men"]);
  });

  it.each(["women", "men"])("accepts %s", (category) => {
    expect(isFitEligibleShopCategory(category)).toBe(true);
  });

  it.each(["kids", "lingerie", "shoes", "bags", "jewelry", "sports", "holidays", "toys", "office", "beauty", "design", "Women", "", null, undefined, 42])(
    "rejects %p",
    (category) => {
      expect(isFitEligibleShopCategory(category)).toBe(false);
    },
  );

  it("keeps collar as a required point only for collared shirts", () => {
    const collared = parseConstruction("shirts_blouses", { hasCollar: true, sleeves: "long" });
    expect(bodyPointsFor("shirts_blouses", collared).required).toContain("neck");
    expect(garmentPointsFor("shirts_blouses", collared).required).toContain("collar");
    expect(garmentPointsFor("shirts_blouses", parseConstruction("shirts_blouses", { hasCollar: "yes" })).required).not.toContain("collar");
  });
});
