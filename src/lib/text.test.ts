import { describe, expect, it } from "vitest";
import { clipText } from "./text";

describe("clipText", () => {
  it("collapses whitespace and trims", () => {
    expect(clipText("  hello   world \n", 40)).toBe("hello world");
  });

  it("keeps short text unchanged", () => {
    expect(clipText("Ankara dress", 40)).toBe("Ankara dress");
  });

  it("caps the total length, including the ellipsis", () => {
    const result = clipText("a".repeat(30), 10);
    expect(result).toHaveLength(10);
    expect(result.endsWith("…")).toBe(true);
  });

  it("can cut without an ellipsis", () => {
    expect(clipText("abcdefghij", 4, "")).toBe("abcd");
    expect(clipText(null, 10)).toBe("");
  });
});
