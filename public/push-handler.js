/* Parrel alerts. Loaded by sw.js with importScripts('/push-handler.js').
   When the app is open on screen, the alert is shown as an in-app banner (see PushBanner.tsx) and the system
   notification is removed right away. When the app is closed or in the background, the system notification stays. */
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Parrel";
  const body = data.body || "";
  const url = data.url || "/";

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const visible = windows.filter((w) => w.visibilityState === "visible");
      visible.forEach((w) => w.postMessage({ type: "parrel:push", title, body, url, tag: data.tag || "" }));

      // Browsers require every push to show a notification, so it is always shown and then cleared when the app is open.
      await self.registration.showNotification(title, {
        body,
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        tag: data.tag || undefined,
        renotify: !!data.tag,
        data: { url },
      });
      if (visible.length > 0) {
        const shown = await self.registration.getNotifications({ tag: data.tag || undefined });
        shown.forEach((n) => n.close());
      }
    })()
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of windows) {
        if ("focus" in w) {
          await w.focus();
          if ("navigate" in w) {
            try { await w.navigate(url); } catch (e) { /* the window stays where it is */ }
          }
          return;
        }
      }
      await self.clients.openWindow(url);
    })()
  );
});
