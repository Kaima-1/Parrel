import { describe, expect, it } from "vitest";
import {
  attKey,
  canDeleteSingleAttachment,
  filterHiddenAttachments,
  pruneConfirmedHiddenAtts,
  stripAttachment,
} from "./chatAttachments";

describe("chatAttachments", () => {
  it("strips a single attachment and preserves remaining items", () => {
    const items = [{ url: "https://cdn/1.jpg" }, { url: "https://cdn/2.jpg" }];
    const res = stripAttachment(items, "", "https://cdn/1.jpg");
    expect(res.attachments).toEqual([{ url: "https://cdn/2.jpg" }]);
    expect(res.deleteMessage).toBe(false);
  });

  it("marks message for deletion when last attachment is removed and text is empty", () => {
    const res = stripAttachment([{ url: "https://cdn/1.jpg" }], "   ", "https://cdn/1.jpg");
    expect(res.attachments).toEqual([]);
    expect(res.deleteMessage).toBe(true);
  });

  it("keeps message when last attachment is removed but caption text exists", () => {
    const res = stripAttachment([{ url: "https://cdn/1.jpg" }], "Look at this", "https://cdn/1.jpg");
    expect(res.attachments).toEqual([]);
    expect(res.deleteMessage).toBe(false);
  });

  it("determines single-item deletion eligibility for multi-item and captioned messages", () => {
    const hidden = new Set<string>();
    expect(canDeleteSingleAttachment([{ url: "a" }, { url: "b" }], "", "m1", hidden)).toBe(true);
    expect(canDeleteSingleAttachment([{ url: "a" }], "caption", "m1", hidden)).toBe(true);
    expect(canDeleteSingleAttachment([{ url: "a" }], "", "m1", hidden)).toBe(false);

    hidden.add(attKey("m1", "a"));
    expect(canDeleteSingleAttachment([{ url: "a" }, { url: "b" }], "", "m1", hidden)).toBe(false);
  });

  it("filters hidden attachments without mutating input", () => {
    const hidden = new Set([attKey("m1", "a")]);
    expect(filterHiddenAttachments("m1", [{ url: "a" }, { url: "b" }], hidden)).toEqual([{ url: "b" }]);
  });

  it("prunes only keys whose attachment is already gone from the loaded message", () => {
    const k1 = attKey("m1", "https://cdn/gone.jpg");
    const k2 = attKey("m1", "https://cdn/still-there.jpg");
    const k3 = attKey("m2", "https://cdn/not-loaded.jpg");
    const res = pruneConfirmedHiddenAtts(
      [k1, k2, k3],
      [{ id: "m1", attachments: [{ url: "https://cdn/still-there.jpg" }] }],
      new Set(),
    );
    expect(res).toEqual([k2, k3]);
  });
});
