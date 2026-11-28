import { describe, expect, it } from "vitest";
import { cleanImageUrls, cleanText, MAX_IMPORT_IMAGES, parseMoney, parseStock, toCsv, validateImportRow } from "./importRules";

describe("cleanText", () => {
  it("neutralises spreadsheet formulas", () => {
    expect(cleanText("=HYPERLINK(\"http://evil.test\")")).toBe("'=HYPERLINK(\"http://evil.test\")");
    expect(cleanText("+2348012345678")).toBe("'+2348012345678");
    expect(cleanText("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(cleanText("-2+3")).toBe("'-2+3");
  });
  it("leaves normal text alone", () => {
    expect(cleanText("Ankara dress")).toBe("Ankara dress");
  });
  it("removes html and control characters", () => {
    expect(cleanText("<p>Nice <b>shirt</b></p>")).toBe("Nice shirt");
    expect(cleanText("a\u0000b")).toBe("ab");
    expect(cleanText("Tom &amp; Jerry")).toBe("Tom & Jerry");
  });
  it("cuts text to the limit", () => {
    expect(cleanText("x".repeat(300), 200)).toHaveLength(200);
  });
});

describe("numbers", () => {
  it("reads prices", () => {
    expect(parseMoney("1,500.50")).toBe(1500.5);
    expect(parseMoney("₦2000")).toBe(2000);
    expect(parseMoney("")).toBeNaN();
    expect(parseMoney("free")).toBeNaN();
  });
  it("reads stock", () => {
    expect(parseStock("")).toBe(0);
    expect(parseStock("12")).toBe(12);
    expect(parseStock("12.0")).toBe(12);
    expect(parseStock("many")).toBeNaN();
  });
});

describe("cleanImageUrls", () => {
  it("keeps public web links only", () => {
    const { urls, dropped } = cleanImageUrls(["https://cdn.shop.test/a.jpg", "javascript:alert(1)", "http://localhost/a.png", "http://192.168.1.5/a.png", "not a url", ""]);
    expect(urls).toEqual(["https://cdn.shop.test/a.jpg"]);
    expect(dropped).toBe(4);
  });
  it("keeps at most the image limit", () => {
    const many = Array.from({ length: 15 }, (_, i) => `https://cdn.shop.test/${i}.jpg`);
    expect(cleanImageUrls(many).urls).toHaveLength(MAX_IMPORT_IMAGES);
  });
});

describe("validateImportRow", () => {
  const good = { title: "Ankara dress", sku: "AD-1", price: "15,000", stock: "4", description: "<p>Soft</p>", images: ["https://cdn.shop.test/a.jpg"] };
  it("accepts a clean row and converts the price to kobo", () => {
    const r = validateImportRow(good);
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.row.priceKobo).toBe(1500000); expect(r.row.description).toBe("Soft"); expect(r.row.warnings).toEqual([]); }
  });
  it("rejects a missing title, bad price and bad stock with a reason", () => {
    expect(validateImportRow({ ...good, title: " " })).toEqual({ ok: false, reason: "The title is missing." });
    expect(validateImportRow({ ...good, price: "abc" }).ok).toBe(false);
    expect(validateImportRow({ ...good, price: "0" }).ok).toBe(false);
    expect(validateImportRow({ ...good, stock: "-3" }).ok).toBe(false);
    expect(validateImportRow({ ...good, stock: "lots" }).ok).toBe(false);
  });
  it("warns, but still accepts, a row with no image", () => {
    const r = validateImportRow({ ...good, images: [] });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.row.warnings.length).toBe(1);
  });
  it("neutralises a malicious title", () => {
    const r = validateImportRow({ ...good, title: "=cmd|' /C calc'!A0" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.row.title.startsWith("'")).toBe(true);
  });
});

describe("toCsv", () => {
  it("quotes cells and neutralises formulas", () => {
    expect(toCsv(["a", "b"], [["=1+1", 'say "hi"']])).toBe('"a","b"\r\n"\'=1+1","say ""hi"""');
  });
});
