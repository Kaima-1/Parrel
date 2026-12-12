import { describe, expect, it } from "vitest";
import { isVideoUrl } from "./mediaType";

describe("isVideoUrl", () => {
  it("spots video files, with or without a query", () => {
    expect(isVideoUrl("https://cdn.test/a.mp4")).toBe(true);
    expect(isVideoUrl("https://cdn.test/a.WEBM?x=1")).toBe(true);
    expect(isVideoUrl("https://cdn.test/a.mov")).toBe(true);
    expect(isVideoUrl("clip.m4v")).toBe(true);
  });

  it("does not mistake pictures or empty values", () => {
    expect(isVideoUrl("https://cdn.test/a.webp")).toBe(false);
    expect(isVideoUrl("https://cdn.test/mp4/a.jpg")).toBe(false);
    expect(isVideoUrl(null)).toBe(false);
    expect(isVideoUrl("")).toBe(false);
  });
});
