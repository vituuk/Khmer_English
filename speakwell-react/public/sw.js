// Offline support: pages come from the network when possible, files from the cache.
const CACHE = "speakwell-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("message", (e) => {
  if (e.data?.type === "keep") e.waitUntil(caches.open(CACHE).then((c) => Promise.all(e.data.urls.map((u) => c.add(u).catch(() => undefined)))));
});
self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  const save = (r) => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(request.mode === "navigate" ? "./" : request, copy))); } return r; };
  if (request.mode === "navigate") e.respondWith(fetch(request).then(save).catch(() => caches.match("./", { ignoreVary: true })));
  else e.respondWith(caches.match(request, { ignoreVary: true }).then((hit) => hit || fetch(request).then(save)));
});
