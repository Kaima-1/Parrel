import { describe, expect, it } from "vitest";
import { isAllowedPushEndpoint } from "./pushEndpoint";

describe("push endpoints", () => {
  it("accepts the browsers' push services", () => {
    for (const url of [
      "https://fcm.googleapis.com/fcm/send/abc",
      "https://web.push.apple.com/QG123",
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://wns2-par02p.notify.windows.com/w/?token=abc",
    ]) expect(isAllowedPushEndpoint(url)).toBe(true);
  });
  it("refuses anything else the server could be tricked into calling", () => {
    for (const url of [
      "http://fcm.googleapis.com/fcm/send/abc",
      "https://127.0.0.1/fcm",
      "https://localhost/fcm",
      "https://example.com/fcm",
      "https://fcm.googleapis.com.evil.test/fcm",
      "https://evilnotify.windows.com/fcm",
      "https://fcm.googleapis.com:8443/fcm",
      "https://user:pass@fcm.googleapis.com/fcm",
    ]) expect(isAllowedPushEndpoint(url)).toBe(false);
  });
});
