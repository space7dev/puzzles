// Offline support. The build (vite.config.ts) prepends two constants:
//   VERSION   - changes whenever any app file changes
//   PRECACHE  - every file the app needs (fonts included), so all games work offline
// Nothing here talks to anything but this site; puzzles, saves and stats
// never leave the device.

const CACHE = `piece-by-piece-${VERSION}`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(PRECACHE);
    })(),
  );
  // No skipWaiting(): an open app keeps the version it started with (its
  // lazily loaded games stay matched), and the update applies next launch.
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        // Includes the web-font cache that older versions kept.
        if (key.startsWith("piece-by-piece-") && key !== CACHE)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    // One page app: every page is index.html (routes live in the #hash).
    event.respondWith(
      request.mode === "navigate"
        ? fromCache(new URL("index.html", self.registration.scope).href, CACHE)
        : fromCache(request, CACHE),
    );
  }
});

/** Cache first; anything fetched is kept for next time. */
async function fromCache(request, name) {
  // ignoreVary: servers often send "Vary: Origin", and module scripts are
  // requested with an Origin header that the precache requests didn't have.
  // These files are the same for every request, so the URL alone decides.
  const cached = await caches.match(request, { ignoreVary: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(name);
    await cache.put(request, response.clone());
  }
  return response;
}
