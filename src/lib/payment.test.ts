import { describe, expect, it } from "vitest";
import { addressLabel, cardLabel, detectBrand, formatCardNumber, formatExpiry, isValidCardNumber, onlyDigits, parseExpiry } from "./payment";

describe("card helpers", () => {
  it("keeps only digits", () => {
    expect(onlyDigits("4242 4242-4242 abcd 4242")).toBe("4242424242424242");
  });
  it("spaces a card number in groups of four", () => {
    expect(formatCardNumber("4242424242424242")).toBe("4242 4242 4242 4242");
    expect(formatCardNumber("4242 42")).toBe("4242 42");
  });
  it("adds the slash in an expiry date", () => {
    expect(formatExpiry("1228")).toBe("12/28");
    expect(formatExpiry("12")).toBe("12");
    expect(formatExpiry("1")).toBe("1");
  });
  it("recognises the card brand", () => {
    expect(detectBrand("4242 4242 4242 4242")).toBe("Visa");
    expect(detectBrand("5555 5555 5555 4444")).toBe("Mastercard");
    expect(detectBrand("5061 0000 0000 0000")).toBe("Verve");
    expect(detectBrand("3782 822463 10005")).toBe("Amex");
    expect(detectBrand("9999")).toBe("Card");
  });
  it("catches typing mistakes with the Luhn check", () => {
    expect(isValidCardNumber("4242 4242 4242 4242")).toBe(true);
    expect(isValidCardNumber("4242 4242 4242 4243")).toBe(false);
    expect(isValidCardNumber("1234")).toBe(false);
    expect(isValidCardNumber("")).toBe(false);
  });
  it("reads an expiry and refuses one in the past", () => {
    const year = (new Date().getFullYear() + 2) % 100;
    expect(parseExpiry(`06/${String(year).padStart(2, "0")}`)).toEqual({ month: 6, year: 2000 + year });
    expect(parseExpiry("13/40")).toBeNull();
    expect(parseExpiry("00/40")).toBeNull();
    expect(parseExpiry("01/20")).toBeNull();
    expect(parseExpiry("1/30")).toBeNull();
    expect(parseExpiry("abcd")).toBeNull();
  });
  it("makes readable labels", () => {
    expect(cardLabel({ brand: "Visa", last4: "4242", exp_month: 6, exp_year: 2030 })).toBe("Visa •••• 4242 · 06/30");
    expect(cardLabel({ brand: "Visa", last4: "4242" })).toBe("Visa •••• 4242");
    expect(addressLabel({ label: "Home", address: "12 Allen Ave", city: "Ikeja", state: "Lagos" })).toBe("Home: 12 Allen Ave, Ikeja, Lagos");
    expect(addressLabel({ address: "12 Allen Ave", city: null })).toBe("12 Allen Ave");
  });
});
