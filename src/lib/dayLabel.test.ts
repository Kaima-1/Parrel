import { describe, expect, it } from "vitest";
import { formatSentAt } from "./dayLabel";

const now = new Date(2026, 10, 30, 15, 0, 0); // 30 Nov 2026, 15:00 local time

describe("formatSentAt", () => {
  it("names today and yesterday", () => {
    expect(formatSentAt(new Date(2026, 10, 30, 9, 5), now)).toMatch(/^Today, /);
    expect(formatSentAt(new Date(2026, 10, 29, 23, 59), now)).toMatch(/^Yesterday, /);
  });
  it("shows the real date from two days back", () => {
    const text = formatSentAt(new Date(2026, 10, 28, 2, 56), now);
    expect(text).not.toMatch(/Today|Yesterday/);
    expect(text).toMatch(/2026/);
  });
  it("treats just after midnight as the new day", () => {
    expect(formatSentAt(new Date(2026, 10, 30, 0, 1), new Date(2026, 10, 30, 0, 30))).toMatch(/^Today/);
    expect(formatSentAt(new Date(2026, 10, 29, 23, 59), new Date(2026, 10, 30, 0, 30))).toMatch(/^Yesterday/);
  });
  it("returns nothing for a broken date", () => {
    expect(formatSentAt("nonsense", now)).toBe("");
  });
});
