import { describe, expect, it } from "vitest";
import { embedViewerUrl, googleViewerUrl, isMobileViewer, officeViewerUrl, previewKind } from "./preview";

describe("previewKind", () => {
  it("maps documents, text and images to their preview mode", () => {
    expect(previewKind("contract.PDF")).toBe("pdf");
    expect(previewKind("deck.pptx")).toBe("office");
    expect(previewKind("plan.docx")).toBe("office");
    expect(previewKind("sheet.xlsx")).toBe("office");
    expect(previewKind("notes.txt")).toBe("text");
    expect(previewKind("rows.csv")).toBe("text");
    expect(previewKind("data.json")).toBe("text");
    expect(previewKind("photo.webp")).toBe("image");
  });

  it("falls back to other and respects mime types", () => {
    expect(previewKind("archive.zip")).toBe("other");
    expect(previewKind("", "application/pdf")).toBe("pdf");
    expect(previewKind("", "text/plain")).toBe("text");
    expect(previewKind("", "image/png")).toBe("image");
  });
});

describe("officeViewerUrl", () => {
  it("encodes the file URL into the Office embed link", () => {
    expect(officeViewerUrl("https://cdn.test/a deck.pptx?x=1")).toBe(
      "https://view.officeapps.live.com/op/embed.aspx?src=https%3A%2F%2Fcdn.test%2Fa%20deck.pptx%3Fx%3D1",
    );
  });
});

describe("mobile document previews", () => {
  it("detects phones, Android, iPads and touch Macs", () => {
    expect(isMobileViewer("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe(true);
    expect(isMobileViewer("Mozilla/5.0 (Linux; Android 14)")).toBe(true);
    expect(isMobileViewer("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)")).toBe(true);
    expect(isMobileViewer("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 5)).toBe(true);
    expect(isMobileViewer("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 0)).toBe(false);
    expect(isMobileViewer("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe(false);
  });

  it("uses Google's viewer on mobile and the native embeds on desktop", () => {
    const url = "https://cdn.test/a deck.pptx?x=1";
    expect(googleViewerUrl(url)).toBe("https://docs.google.com/viewer?embedded=true&url=https%3A%2F%2Fcdn.test%2Fa%20deck.pptx%3Fx%3D1");
    expect(embedViewerUrl("pdf", url, true)).toBe(googleViewerUrl(url));
    expect(embedViewerUrl("office", url, true)).toBe(googleViewerUrl(url));
    expect(embedViewerUrl("pdf", url, false)).toBe(url);
    expect(embedViewerUrl("office", url, false)).toBe(officeViewerUrl(url));
  });
});
