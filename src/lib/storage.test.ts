import { afterEach, describe, expect, it, vi } from "vitest";
import { readJson, writeJson } from "./storage";

function fakeStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => Array.from(map.keys())[index] ?? null,
    removeItem: (key) => { map.delete(key); },
    setItem: (key, value) => { map.set(key, value); },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("browser JSON storage", () => {
  it("returns the fallback without a browser", () => {
    vi.stubGlobal("localStorage", undefined);
    vi.stubGlobal("sessionStorage", undefined);
    expect(readJson("local", "missing", [])).toEqual([]);
    expect(writeJson("local", "missing", [])).toBe(false);
  });

  it("round trips JSON in each storage area", () => {
    vi.stubGlobal("localStorage", fakeStorage());
    vi.stubGlobal("sessionStorage", fakeStorage());
    expect(writeJson("local", "cart", [{ id: "1" }])).toBe(true);
    expect(readJson("local", "cart", [])).toEqual([{ id: "1" }]);
    expect(writeJson("session", "seen", { page: 1 })).toBe(true);
    expect(readJson("session", "seen", {})).toEqual({ page: 1 });
    expect(readJson("local", "other", null)).toBeNull();
  });

  it("survives broken JSON and full storage", () => {
    const local = fakeStorage();
    local.setItem("broken", "{");
    local.setItem = () => { throw new Error("full"); };
    vi.stubGlobal("localStorage", local);
    vi.stubGlobal("sessionStorage", fakeStorage());
    expect(readJson("local", "broken", { ok: true })).toEqual({ ok: true });
    expect(writeJson("local", "anything", { ok: true })).toBe(false);
  });
});
