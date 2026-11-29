import { describe, it, expect } from "vitest";
import { checkAnswer, checkOrderNote, checkQuestion, cleanText, countLinks, friendlyQaError, MAX_QUESTION } from "./qa";

describe("cleanText", () => {
  it("collapses spaces and trims", () => expect(cleanText("  hello    world  ")).toBe("hello world"));
  it("keeps one blank line at most", () => expect(cleanText("a\n\n\n\nb")).toBe("a\n\nb"));
  it("handles null", () => expect(cleanText(null)).toBe(""));
  it("turns windows line breaks into plain ones", () => expect(cleanText("a\r\nb")).toBe("a\nb"));
});

describe("countLinks", () => {
  it("counts http and www", () => expect(countLinks("see http://a.com and www.b.com")).toBe(2));
  it("is zero without links", () => expect(countLinks("is it waterproof?")).toBe(0));
});

describe("checkQuestion", () => {
  it("accepts a normal question", () => expect(checkQuestion("Is this available in size 42?").ok).toBe(true));
  it("refuses very short text", () => expect(checkQuestion("hi").ok).toBe(false));
  it("refuses very long text", () => expect(checkQuestion("a".repeat(MAX_QUESTION + 1)).ok).toBe(false));
  it("refuses link spam", () => expect(checkQuestion("buy at http://a.com http://b.com http://c.com").ok).toBe(false));
  it("flattens line breaks", () => expect(checkQuestion("is it\nwaterproof").value).toBe("is it waterproof"));
});

describe("checkAnswer", () => {
  it("allows empty so an answer can be cleared", () => expect(checkAnswer("   ").ok).toBe(true));
  it("refuses over the limit", () => expect(checkAnswer("x".repeat(1001)).ok).toBe(false));
  it("respects a custom limit", () => expect(checkAnswer("x".repeat(11), 10).ok).toBe(false));
});

describe("checkOrderNote", () => {
  it("accepts a short note", () => expect(checkOrderNote("Call before delivery").ok).toBe(true));
  it("refuses a very long note", () => expect(checkOrderNote("n".repeat(501)).ok).toBe(false));
});

describe("friendlyQaError", () => {
  it("explains a missing function", () => expect(friendlyQaError("Could not find the function public.ask_product_question")).toContain("latest SQL"));
  it("explains a network failure", () => expect(friendlyQaError("Failed to fetch")).toContain("connection"));
  it("passes the database's sentence through", () => expect(friendlyQaError("You cannot ask a question on your own product.")).toBe("You cannot ask a question on your own product."));
  it("has a fallback", () => expect(friendlyQaError("")).toContain("try again"));
});
