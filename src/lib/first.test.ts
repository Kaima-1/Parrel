import { describe, expect, it } from "vitest";
import { first } from "./first";

describe("first", () => {
  it("takes the row out of a one item join", () => {
    expect(first([{ id: "a" }])).toEqual({ id: "a" });
  });
  it("passes a plain row through", () => {
    expect(first({ id: "a" })).toEqual({ id: "a" });
  });
  it("turns nothing into undefined", () => {
    expect(first(null)).toBeUndefined();
    expect(first(undefined)).toBeUndefined();
    expect(first([])).toBeUndefined();
  });
});
