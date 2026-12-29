import { ExpirationPlugin } from "workbox-expiration";
import { cleanupOutdatedCaches, precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { StaleWhileRevalidate } from "workbox-strategies";

declare let self: ServiceWorkerGlobalScope;

precacheAndRoute(self.__WB_MANIFEST);

cleanupOutdatedCaches();

self.addEventListener("activate", () => {
  void self.clients.claim();
});

registerRoute(
  /bible\.json$/u,
  new StaleWhileRevalidate({
    cacheName: "bible-data",
    plugins: [
      new ExpirationPlugin({
        maxAgeSeconds: 60 * 60 * 24 * 365,
        maxEntries: 1,
      }),
    ],
  })
);

const isPushPayload = (
  value: unknown
): value is { body?: unknown; title?: unknown } =>
  typeof value === "object" && value !== null;

self.addEventListener("push", (event: PushEvent) => {
  let title = "Manna - Telugu Bible";
  let body = "New reading reminder";

  try {
    const data: unknown = event.data?.json();

    if (isPushPayload(data)) {
      if (typeof data.title === "string" && data.title.length > 0) {
        title = data.title;
      }

      if (typeof data.body === "string" && data.body.length > 0) {
        body = data.body;
      }
    }
  } catch {
    title = "Manna - Telugu Bible";
    body = "New reading reminder";
  }

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/v2/icon-192.png",
    })
  );
});

self.addEventListener("notificationclick", (event: NotificationEvent) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({
        includeUncontrolled: true,
        type: "window",
      });
      const existing = clients[0];

      if (existing !== undefined) {
        await existing.focus();

        return;
      }

      await self.clients.openWindow("/");
    })()
  );
});

self.addEventListener("message", (event: ExtendableMessageEvent) => {
  const data: unknown = event.data;

  if (
    typeof data === "object" &&
    data !== null &&
    "type" in data &&
    data.type === "SKIP_WAITING"
  ) {
    void self.skipWaiting();
  }
});
