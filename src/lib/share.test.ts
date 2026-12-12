import { afterEach, describe, expect, it, vi } from "vitest";
import { canShareNative, shareNative } from "./share";

afterEach(() => vi.unstubAllGlobals());

describe("shareNative", () => {
  it("reports unsupported when the browser has no share sheet", async () => {
    vi.stubGlobal("navigator", {});
    expect(canShareNative()).toBe(false);
    expect(await shareNative({ url: "https://parrel.test" })).toBe("unsupported");
  });

  it("reports a completed share", async () => {
    vi.stubGlobal("navigator", { share: vi.fn().mockResolvedValue(undefined) });
    expect(await shareNative({ url: "https://parrel.test" })).toBe("shared");
  });

  it("tells a cancelled share from a failed one", async () => {
    const abort = Object.assign(new Error("cancelled"), { name: "AbortError" });
    vi.stubGlobal("navigator", { share: vi.fn().mockRejectedValue(abort) });
    expect(await shareNative({ url: "https://parrel.test" })).toBe("cancelled");

    vi.stubGlobal("navigator", { share: vi.fn().mockRejectedValue(new Error("boom")) });
    expect(await shareNative({ url: "https://parrel.test" })).toBe("failed");
  });
});
