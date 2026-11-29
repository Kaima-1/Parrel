import { describe, expect, it } from "vitest";
import { retry } from "./retry";

describe("retry", () => {
  it("returns at once when the job works", async () => {
    let calls = 0;
    expect(await retry(async () => { calls++; return "ok"; }, 3, 1)).toBe("ok");
    expect(calls).toBe(1);
  });
  it("tries again after a failure and then succeeds", async () => {
    let calls = 0;
    const result = await retry(async () => { calls++; if (calls < 3) throw new Error("network"); return "done"; }, 3, 1);
    expect(result).toBe("done");
    expect(calls).toBe(3);
  });
  it("gives up after the last try and throws the last error", async () => {
    let calls = 0;
    await expect(retry(async () => { calls++; throw new Error(`fail ${calls}`); }, 3, 1)).rejects.toThrow("fail 3");
    expect(calls).toBe(3);
  });
});
