import { describe, expect, it } from "vitest";
import { friendBuyers, groupFriendsBought } from "./friendsBought";

const row = (product_id: string, buyer_id: string, username: string) => ({
  product_id, buyer_id, username, display_name: null, avatar_url: null, buyer_group: "friend" as const, shared_count: 0,
});

describe("groupFriendsBought", () => {
  it("groups followed buyers per requested product and keeps only requested ids", () => {
    const out = groupFriendsBought(["p1", "p2"], [
      row("p1", "b1", "ada"),
      row("p1", "b2", "bola"),
      row("p3", "b3", "chidi"),
      row("p2", "b4", "dayo"),
    ]);
    expect(out.get("p1")?.buyers.map((b) => b.username)).toEqual(["ada", "bola"]);
    expect(out.get("p2")?.buyers).toHaveLength(1);
    expect(out.has("p3")).toBe(false);
  });

  it("skips rows without a username and duplicates of the same buyer", () => {
    const out = groupFriendsBought(["p1"], [
      row("p1", "b1", ""),
      row("p1", "b2", "ada"),
      row("p1", "b2", "ada"),
    ]);
    expect(out.get("p1")?.buyers).toHaveLength(1);
  });

  it("retains friend-of-friend group and mutual count", () => {
    const out = groupFriendsBought(["p1"], [{ ...row("p1", "b1", "ada"), buyer_group: "other", shared_count: 2 }]);
    expect(out.get("p1")?.buyers[0]).toMatchObject({ group: "other", shared_count: 2 });
  });
});

describe("friendBuyers", () => {
  it("keeps only mutual friends for the popup Community row", () => {
    const out = groupFriendsBought(["p1"], [
      row("p1", "b1", "ada"),
      { ...row("p1", "b2", "bola"), buyer_group: "other", shared_count: 2 },
    ]);
    expect(friendBuyers(out.get("p1")?.buyers).map((b) => b.username)).toEqual(["ada"]);
    expect(friendBuyers(null)).toEqual([]);
  });
});
