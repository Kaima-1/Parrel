import { beforeEach, describe, expect, it } from "vitest";
import { addToLocalCart, groupByStore, readCart } from "./cart";

class MemoryStorage {
  private data: Record<string, string> = {};
  getItem(k: string) { return k in this.data ? this.data[k] : null; }
  setItem(k: string, v: string) { this.data[k] = String(v); }
  removeItem(k: string) { delete this.data[k]; }
}

beforeEach(() => { (globalThis as any).localStorage = new MemoryStorage(); });

const shirt = { id: "p1", title: "Shirt", price: 500000, image_urls: ["https://cdn.test/shirt.webp"] };

describe("cart", () => {
  it("adds a product and counts it again instead of duplicating", () => {
    addToLocalCart({ product: shirt, silent: true });
    addToLocalCart({ product: shirt, quantity: 2, silent: true });
    const cart = readCart();
    expect(cart).toHaveLength(1);
    expect(cart[0].quantity).toBe(3);
    expect(cart[0].cartItemId).toBe("p1");
  });
  it("keeps a variation as its own line and uses its price and picture", () => {
    addToLocalCart({ product: shirt, silent: true });
    addToLocalCart({ product: shirt, variant: { id: "v1", name: "Large", price: 550000, image_url: "https://cdn.test/large.webp" }, silent: true });
    const cart = readCart();
    expect(cart).toHaveLength(2);
    const large = cart.find((c) => c.cartItemId === "p1-v1")!;
    expect(large.price).toBe(550000);
    expect(large.variantName).toBe("Large");
    expect(large.image).toBe("https://cdn.test/large.webp");
  });
  it("groups lines by store", () => {
    const groups = groupByStore([
      { cartItemId: "a", id: "a", title: "A", price: 1, quantity: 1, storeId: "s1", storeName: "One" },
      { cartItemId: "b", id: "b", title: "B", price: 1, quantity: 1, storeId: "s2", storeName: "Two" },
      { cartItemId: "c", id: "c", title: "C", price: 1, quantity: 1, storeId: "s1", storeName: "One" },
    ]);
    expect(groups).toHaveLength(2);
    expect(groups.find((g) => g.storeId === "s1")!.items).toHaveLength(2);
  });
});
