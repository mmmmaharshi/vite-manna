import { ExpirationPlugin } from "workbox-expiration";
import { cleanupOutdatedCaches, precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { CacheFirst } from "workbox-strategies";

declare let self: ServiceWorkerGlobalScope;

precacheAndRoute(self.__WB_MANIFEST);

cleanupOutdatedCaches();

// NOTE: registerType is "prompt", so the new worker must stay waiting until the
// user taps Update (SKIP_WAITING below). Auto-skipping here would activate
// immediately and the update prompt would never fire.
self.addEventListener("activate", () => {
  void self.clients.claim();
});

registerRoute(
  /bible\.json$/u,
  new CacheFirst({
    cacheName: "bible-data",
    plugins: [
      new ExpirationPlugin({
        maxAgeSeconds: 60 * 60 * 24 * 365,
        maxEntries: 1,
      }),
    ],
  })
);

// Tier0: chunks excluded from the precache (heroui-lazy, route splits) are
// cached on first use. Hashed filenames are immutable, so CacheFirst is safe.
// Precached shell files are served by precacheAndRoute first; this only
// matches the non-precached remainder.
// shortcut: subset-fonts script skipped (fonts ship from @fontsource, a
// <40-line wrapper is not worth it yet); revisit if the font payload grows.
registerRoute(
  ({ request, url }) =>
    url.origin === self.location.origin &&
    (request.destination === "script" || request.destination === "style"),
  new CacheFirst({
    cacheName: "app-chunks",
    plugins: [
      new ExpirationPlugin({
        maxAgeSeconds: 60 * 60 * 24 * 30,
        maxEntries: 60,
      }),
    ],
  })
);

self.addEventListener("message", (event: ExtendableMessageEvent) => {
  if (event.data?.type === "SKIP_WAITING") {
    void self.skipWaiting();
  }
});
