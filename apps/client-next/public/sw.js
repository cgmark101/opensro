// OpenSRO PWA service worker: downloaded game assets stay on the phone.
// The client already stores verified packs in its own Cache Storage shards and
// requests persistent storage; this worker only complements it for non-pack
// assets and never intercepts navigation, the API, or pack downloads.
const CACHE = "opensro-pwa-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("opensro-pwa-") && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (event.request.mode === "navigate") return;
  if (url.pathname.startsWith("/api/")) return;
  if (url.pathname.includes("/packs/")) return; // client's verified-pack cache owns these
  const isCatalogue = url.pathname.startsWith("/catalogue/") || url.pathname.endsWith("manifest.json");
  const isAsset = url.pathname.startsWith("/assets/") || url.pathname.startsWith("/hd/") || url.pathname.startsWith("/app-assets/");
  if (!isCatalogue && !isAsset) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(event.request);
    const network = fetch(event.request).then((res) => {
      if (res.ok) cache.put(event.request, res.clone());
      return res;
    });
    if (isCatalogue) return cached || network; // stale-while-revalidate
    return cached || network; // cache-first: downloaded once, kept on device
  })());
});
