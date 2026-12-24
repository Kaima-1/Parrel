/* Parrel alerts. Loaded by sw.js with importScripts('/push-handler.js'). */
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Parrel";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag || undefined,
      renotify: !!data.tag && data.tag !== undefined,
      data: { url: data.url || "/" },
    })
  );
});

/* Tap: remember where to go, bring the app forward and tell it to open that page.
   iPhones often ignore the address given to openWindow or navigate, so the page itself does the navigation (see ChatAlerts.tsx). */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open("parrel-open");
        await cache.put("/__open", new Response(JSON.stringify({ url, at: Date.now() })));
      } catch (e) { /* the message below still works when the app is open */ }
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const target = windows.find((w) => w.visibilityState === "visible") || windows[0];
      if (target) {
        try { await target.focus(); } catch (e) { /* ignore */ }
        target.postMessage({ type: "parrel:open", url });
        return;
      }
      await self.clients.openWindow(url);
    })()
  );
});
