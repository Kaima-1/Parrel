import { describe, expect, it } from "vitest";
import { groupFriendsBought, type FriendsBoughtRow } from "./friendsBought";

const row = (product_id: string, buyer_id: string, username: string, bought_count = 2) => ({
  product_id, buyer_id, username, display_name: null, avatar_url: null, bought_count,
});

describe("groupFriendsBought", () => {
  it("groups followed buyers per requested product and keeps the total count", () => {
    const out = groupFriendsBought(["p1", "p2"], [
      row("p1", "b1", "ada", 7),
      row("p1", "b2", "bola", 7),
      row("p3", "b3", "chidi", 4),
      row("p2", "b4", "dayo", 1),
    ]);
    expect(out.get("p1")?.buyers.map((b) => b.username)).toEqual(["ada", "bola"]);
    expect(out.get("p1")?.count).toBe(7);
    expect(out.get("p2")?.count).toBe(1);
    expect(out.has("p3")).toBe(false);
  });

  it("skips rows without a username and coerces numeric strings", () => {
    const rows: FriendsBoughtRow[] = [row("p1", "b1", "", 3), { ...row("p1", "b2", "ada"), bought_count: "5" }];
    const out = groupFriendsBought(["p1"], rows);
    expect(out.get("p1")?.buyers).toHaveLength(1);
    expect(out.get("p1")?.count).toBe(5);
  });
});
