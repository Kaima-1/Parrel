import { describe, expect, it } from "vitest";
import { groupStories } from "./social";
import { categoryLabel, CATEGORIES } from "./categories";

describe("groupStories", () => {
  it("puts each person's stories together, in the order they appear", () => {
    const groups = groupStories([
      { id: 1, user_id: "a", profiles: { id: "a", username: "ada" } },
      { id: 2, user_id: "b", profiles: { id: "b", username: "bola" } },
      { id: 3, user_id: "a", profiles: { id: "a", username: "ada" } },
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0].user.username).toBe("ada");
    expect(groups[0].stories.map((s: any) => s.id)).toEqual([1, 3]);
  });
  it("copes with a missing profile", () => {
    const groups = groupStories([{ id: 1, user_id: "z", profiles: null }]);
    expect(groups[0].user.username).toBe("user");
  });
});

describe("categories", () => {
  it("finds a label and falls back to nothing", () => {
    expect(categoryLabel("women")).toBe("Women's clothing");
    expect(categoryLabel("nope")).toBe("");
    expect(categoryLabel(null)).toBe("");
  });
  it("has unique keys", () => {
    const keys = CATEGORIES.map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
