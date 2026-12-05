/* Track Trainer service worker. Generated into dist/sw.js at build time:
 * the placeholders below are replaced by pwa-plugin.ts (file list + build hash). */
const VERSION = "__VERSION__";
const CACHE = "track-trainer-" + VERSION;
const PRECACHE = __PRECACHE__;
const PREFIX = "track-trainer-";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    // Network first so a new deploy shows up; the cached shell is the offline fallback.
    event.respondWith(
      fetch(request).catch(() =>
        caches
          .match(new URL("./", self.registration.scope).href, { ignoreSearch: true })
          .then((hit) => hit || caches.match(new URL("index.html", self.registration.scope).href)),
      ),
    );
    return;
  }

  event.respondWith(caches.match(request).then((hit) => hit || fetch(request)));
});
