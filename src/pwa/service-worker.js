// Offline support. The build (vite.config.ts) prepends three constants:
//   VERSION   - changes whenever any app file changes
//   PRECACHE  - every file the app needs, so all games work offline
//   FONT_CSS  - the web-font stylesheets, cached with their font files
// Nothing here talks to anything but this site and the font host; puzzles,
// saves and stats never leave the device.

const CACHE = `piece-by-piece-${VERSION}`;
const FONTS = "piece-by-piece-fonts";
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(PRECACHE);
      // Fonts are a nicety: if they can't be fetched, system fonts are used.
      await cacheFonts().catch(() => {});
    })(),
  );
  // No skipWaiting(): an open app keeps the version it started with (its
  // lazily loaded games stay matched), and the update applies next launch.
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("piece-by-piece-") && key !== CACHE && key !== FONTS)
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
  } else if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(fromCache(request, FONTS));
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

async function cacheFonts() {
  const cache = await caches.open(FONTS);
  for (const href of FONT_CSS) {
    if (await cache.match(href)) continue;
    const response = await fetch(href, { mode: "cors" });
    if (!response.ok) continue;
    const css = await response.clone().text();
    const files = [...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map((m) => m[1]);
    await Promise.all(files.map((file) => cache.add(new Request(file, { mode: "cors" }))));
    await cache.put(href, response);
  }
}
