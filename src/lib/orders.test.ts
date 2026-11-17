import { describe, expect, it } from "vitest";
import { buyerCanCancel, buyerCanConfirmDelivery, buyerCanDispute, buyerCanReview, sellerCanPack, sellerCanShip, orderNumber } from "./orders";

describe("order rules", () => {
  it("lets a buyer cancel only before the seller packs", () => {
    expect(buyerCanCancel("paid")).toBe(true);
    expect(buyerCanCancel("pending_payment")).toBe(true);
    expect(buyerCanCancel("packed")).toBe(false);
    expect(buyerCanCancel("shipped")).toBe(false);
  });
  it("lets a buyer confirm delivery only when shipped", () => {
    expect(buyerCanConfirmDelivery("shipped")).toBe(true);
    expect(buyerCanConfirmDelivery("paid")).toBe(false);
  });
  it("limits disputes to shipped, delivered or recently completed orders", () => {
    expect(buyerCanDispute("shipped")).toBe(true);
    expect(buyerCanDispute("paid")).toBe(false);
    expect(buyerCanDispute("completed", new Date().toISOString())).toBe(true);
    expect(buyerCanDispute("completed", new Date(Date.now() - 30 * 86400000).toISOString())).toBe(false);
  });
  it("only lets received orders be reviewed", () => {
    expect(buyerCanReview("completed")).toBe(true);
    expect(buyerCanReview("shipped")).toBe(false);
  });
  it("lets sellers pack paid orders and ship paid or packed ones", () => {
    expect(sellerCanPack("paid")).toBe(true);
    expect(sellerCanPack("packed")).toBe(false);
    expect(sellerCanShip("packed")).toBe(true);
    expect(sellerCanShip("shipped")).toBe(false);
  });
  it("formats the order number", () => {
    expect(orderNumber({ reference: "ORD-ABC123", id: "x" })).toBe("#ORD-ABC123");
  });
});
