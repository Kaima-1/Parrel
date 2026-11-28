import { afterEach, describe, expect, it, vi } from "vitest";
import { formatPrice, productImages } from "./format";
import { timeAgo } from "./time";

describe("formatPrice", () => {
  it("turns kobo into naira", () => {
    expect(formatPrice(150000)).toMatch(/^₦1.?500$/);
    expect(formatPrice(150050)).toMatch(/^₦1.?500[.,]5$/);
    expect(formatPrice(0)).toBe("₦0");
    expect(formatPrice(null)).toBe("₦0");
    expect(formatPrice(undefined)).toBe("₦0");
  });
});

describe("productImages", () => {
  it("uses the list, then the single picture, then nothing", () => {
    expect(productImages({ image_urls: ["a", "b"], image_url: "c" })).toEqual(["a", "b"]);
    expect(productImages({ image_urls: [], image_url: "c" })).toEqual(["c"]);
    expect(productImages({})).toEqual([]);
    expect(productImages(null)).toEqual([]);
  });
});

describe("timeAgo", () => {
  afterEach(() => vi.useRealTimers());
  it("shows short ages", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-28T12:00:00Z"));
    expect(timeAgo("2026-11-28T12:00:00Z")).toBe("now");
    expect(timeAgo("2026-11-28T11:59:30Z")).toBe("30s");
    expect(timeAgo("2026-11-28T11:15:00Z")).toBe("45m");
    expect(timeAgo("2026-11-28T09:00:00Z")).toBe("3h");
    expect(timeAgo("2026-11-26T12:00:00Z")).toBe("2d");
    expect(timeAgo("2026-11-07T12:00:00Z")).toBe("3w");
  });
});
