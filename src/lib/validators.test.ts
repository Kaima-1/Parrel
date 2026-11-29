import { describe, expect, it } from "vitest";
import { checkPassword, checkUsername, friendlyAuthError, isValidEmail, normalizeNgPhone } from "./validators";

describe("isValidEmail", () => {
  it("accepts normal addresses and rejects broken ones", () => {
    expect(isValidEmail("tola@example.com")).toBe(true);
    expect(isValidEmail("  tola.ade+shop@mail.co.ng ")).toBe(true);
    expect(isValidEmail("tola@example")).toBe(false);
    expect(isValidEmail("tola example.com")).toBe(false);
    expect(isValidEmail("")).toBe(false);
  });
});

describe("checkPassword", () => {
  it("refuses short and common passwords", () => {
    expect(checkPassword("abc").ok).toBe(false);
    expect(checkPassword("password123").ok).toBe(false);
    expect(checkPassword("Qwerty123").ok).toBe(false);
  });
  it("scores better passwords higher", () => {
    const weak = checkPassword("lagoslagos").score;
    const good = checkPassword("Lagos2026Shop").score;
    const strong = checkPassword("Lagos-2026-Shop!x").score;
    expect(good).toBeGreaterThan(weak);
    expect(strong).toBeGreaterThanOrEqual(good);
    expect(checkPassword("Lagos-2026-Shop!x").ok).toBe(true);
  });
  it("gives tips", () => {
    expect(checkPassword("abcdefgh").tips.length).toBeGreaterThan(0);
    expect(checkPassword("").label).toBe("");
  });
});

describe("checkUsername", () => {
  it("accepts good names", () => {
    expect(checkUsername("tola.ng").ok).toBe(true);
    expect(checkUsername("Ada_Styles").ok).toBe(true);
  });
  it("rejects bad names with a reason", () => {
    expect(checkUsername("ab").ok).toBe(false);
    expect(checkUsername("a".repeat(31)).ok).toBe(false);
    expect(checkUsername("has space").ok).toBe(false);
    expect(checkUsername(".start").ok).toBe(false);
    expect(checkUsername("two__under").ok).toBe(false);
    expect(checkUsername("Admin").message).toMatch(/Parrel team/);
  });
});

describe("normalizeNgPhone", () => {
  it("accepts the usual ways of writing a Nigerian number", () => {
    expect(normalizeNgPhone("0803 123 4567")).toBe("+2348031234567");
    expect(normalizeNgPhone("+234 803 123 4567")).toBe("+2348031234567");
    expect(normalizeNgPhone("2348031234567")).toBe("+2348031234567");
    expect(normalizeNgPhone("07012345678")).toBe("+2347012345678");
  });
  it("rejects numbers that are not Nigerian mobiles", () => {
    expect(normalizeNgPhone("12345")).toBeNull();
    expect(normalizeNgPhone("0603 123 4567")).toBeNull();
    expect(normalizeNgPhone("+1 202 555 0100")).toBeNull();
    expect(normalizeNgPhone("")).toBeNull();
  });
});

describe("friendlyAuthError", () => {
  it("rewrites the common errors", () => {
    expect(friendlyAuthError("Invalid login credentials")).toMatch(/do not match/);
    expect(friendlyAuthError("Email not confirmed")).toMatch(/confirm your email/);
    expect(friendlyAuthError("User already registered")).toMatch(/already exists/);
    expect(friendlyAuthError("Failed to fetch")).toMatch(/connection/);
    expect(friendlyAuthError("email rate limit exceeded")).toMatch(/Too many/);
  });
  it("keeps unknown messages and fills an empty one", () => {
    expect(friendlyAuthError("Something odd")).toBe("Something odd");
    expect(friendlyAuthError(undefined)).toMatch(/try again/);
  });
});
