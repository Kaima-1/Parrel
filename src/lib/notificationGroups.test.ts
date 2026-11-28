import { describe, expect, it } from "vitest";
import { groupNotifications } from "./notificationGroups";

const n = (id: number, type: string, post_id: string | null, was_unread = false) => ({ id, type, post_id, was_unread });

describe("groupNotifications", () => {
  it("joins likes of the same post", () => {
    const g = groupNotifications([n(1, "like", "p1"), n(2, "like", "p1"), n(3, "like", "p1")]);
    expect(g).toHaveLength(1);
    expect(g[0].members.map((m) => m.id)).toEqual([1, 2, 3]);
  });
  it("keeps different posts and different kinds apart", () => {
    const g = groupNotifications([n(1, "like", "p1"), n(2, "like", "p2"), n(3, "repost", "p1")]);
    expect(g).toHaveLength(3);
  });
  it("never joins comments, follows or messages", () => {
    const g = groupNotifications([n(1, "comment", "p1"), n(2, "comment", "p1"), n(3, "follow", null), n(4, "follow", null), n(5, "system", null)]);
    expect(g).toHaveLength(5);
  });
  it("is unread when any member is unread, and keeps the newest first", () => {
    const g = groupNotifications([n(1, "like", "p1", false), n(2, "like", "p1", true)]);
    expect(g[0].id).toBe(1);
    expect(g[0].was_unread).toBe(true);
  });
});
