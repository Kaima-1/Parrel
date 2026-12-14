import { describe, expect, it } from "vitest";
import { cacheableMessage, isSensitiveKey, stripPrivate } from "./cache";

describe("cache keys", () => {
  it("never stores money or private lists", () => {
    ["orders", "paystack-cards", "auth-session", "checkout", "profile:phone"]
      .forEach((key) => expect(isSensitiveKey(key), key).toBe(true));
  });

  it("stores the ordinary lists", () => {
    ["feed", "explore2", "chats", "msgs:abc", "profile:123", "shop:adverts"]
      .forEach((key) => expect(isSensitiveKey(key), key).toBe(false));
  });
});

describe("stripPrivate", () => {
  const row = {
    id: "p1",
    content: "hello",
    avatar_url: "https://cdn/avatar.png",
    image_urls: ["https://cdn/post.png"],
    phone: "+100",
    contact_phone: "+200",
    email: "a@b.c",
    access_token: "secret",
    home: { address: "12 Road", city: "Lagos" },
  };
  const clean = stripPrivate(row) as any;

  it("drops private fields at every depth", () => {
    expect(clean.phone).toBeUndefined();
    expect(clean.contact_phone).toBeUndefined();
    expect(clean.email).toBeUndefined();
    expect(clean.access_token).toBeUndefined();
    expect(clean.home.address).toBeUndefined();
  });

  it("keeps what a screen draws", () => {
    expect(clean.content).toBe("hello");
    expect(clean.avatar_url).toBe("https://cdn/avatar.png");
    expect(clean.image_urls).toEqual(["https://cdn/post.png"]);
    expect(clean.home.city).toBe("Lagos");
  });

  it("never throws on a value JSON cannot clone", () => {
    const cyclic: any = { content: "x" };
    cyclic.self = cyclic;
    expect(() => stripPrivate(cyclic)).not.toThrow();
  });
});

describe("cacheableMessage", () => {
  const base = {
    id: "m1",
    conversation_id: "c1",
    sender_id: "s1",
    content: " hi ",
    created_at: "2026-01-01T00:00:00.000Z",
    reply_to_id: null,
    is_read: true,
    attachments: [],
    view_mode: "keep",
    image_url: "https://cdn/photo.png",
    timer_seconds: null,
  };

  it("keeps exactly the plain text fields", () => {
    expect(cacheableMessage(base)).toEqual({
      id: "m1",
      conversation_id: "c1",
      sender_id: "s1",
      content: " hi ",
      created_at: "2026-01-01T00:00:00.000Z",
      reply_to_id: null,
      is_read: true,
    });
  });

  it("refuses anything that disappears or carries media", () => {
    expect(cacheableMessage({ ...base, attachments: [{ kind: "image" }] })).toBeNull();
    expect(cacheableMessage({ ...base, view_mode: "once" })).toBeNull();
    expect(cacheableMessage({ ...base, timer_seconds: 5 })).toBeNull();
    expect(cacheableMessage({ ...base, content: "   " })).toBeNull();
    expect(cacheableMessage({ ...base, id: "temp-123" })).toBeNull();
  });
});
