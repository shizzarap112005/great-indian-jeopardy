/* Keeps a copy of the game so it works offline after the first visit.
 * It tries the network first, so edits show up at once when online. */
const CACHE = "tgij-1";
const FILES = ["./", "index.html", "icon.svg", "css/style.css", "js/questions.js", "js/engine.js", "js/audio.js", "js/stage.js", "js/app.js",
  "fonts/Mukta-500-latin.woff2", "fonts/Mukta-500-latin-ext.woff2", "fonts/Mukta-700-latin.woff2", "fonts/Mukta-800-latin.woff2", "fonts/NotoSansTelugu-400-telugu.woff2", "fonts/RozhaOne-400-latin.woff2"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith("tgij-") && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("index.html"))));
});
