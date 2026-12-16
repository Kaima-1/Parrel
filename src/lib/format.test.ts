import { afterEach, describe, expect, it, vi } from "vitest";
import { formatPrice, productImages, productCardSlides } from "./format";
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

describe("productCardSlides", () => {
  it("leads with the product cover, then ordered variation photos", () => {
    const slides = productCardSlides({
      image_urls: ["cover.jpg", "extra.jpg"],
      product_variants: [
        { id: "v2", image_url: "b.jpg", sort_order: 1 },
        { id: "v1", image_url: "a.jpg", sort_order: 0 },
      ],
    });
    expect(slides.map((s) => [s.url, s.variant?.id])).toEqual([["cover.jpg", undefined], ["a.jpg", "v1"], ["b.jpg", "v2"]]);
  });
  it("skips a variation that repeats the cover", () => {
    const slides = productCardSlides({ image_urls: ["cover.jpg"], product_variants: [{ id: "v1", image_url: "cover.jpg", sort_order: 0 }] });
    expect(slides.map((s) => s.url)).toEqual(["cover.jpg"]);
  });
  it("lets the first variation lead when there is no cover", () => {
    const slides = productCardSlides({ image_urls: [], product_variants: [{ id: "v1", image_url: "a.jpg", sort_order: 0 }] });
    expect(slides.map((s) => [s.url, s.variant?.id])).toEqual([["a.jpg", "v1"]]);
  });
  it("returns nothing without any photo", () => {
    expect(productCardSlides({ image_urls: [], product_variants: [] })).toEqual([]);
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
