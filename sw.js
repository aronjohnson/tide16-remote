/* Keeps a copy of the app on the phone so it opens instantly and without internet.
   Each open shows the saved copy, then refreshes it in the background, so an
   update pushed to GitHub appears the second time you open the app.
   Only this app's own files are saved. Tide16 traffic (WebSocket) never passes through here. */
"use strict";

const PREFIX = "tide16-remote-";
const CACHE = PREFIX + "v4";
const FILES = [
  "index.html", "status.html", "style.css",
  "tide.js", "control.js", "status.js",
  "manifest.webmanifest", "fonts/open-sans.woff2", "icons/tide16-light-192.png", "icons/tide16-light-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const scope = new URL(self.registration.scope);
  if (event.request.method !== "GET" || url.origin !== scope.origin) return;
  if (!url.pathname.startsWith(scope.pathname)) return;

  const path = url.pathname.slice(scope.pathname.length) || "index.html";
  if (!FILES.includes(path)) return;

  const key = new URL(path, scope).href;
  const refresh = fetch(key, { cache: "no-cache" }).then(async (res) => {
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  event.waitUntil(refresh.catch(() => {}));
  event.respondWith(
    caches.open(CACHE).then((c) => c.match(key)).then((saved) => saved || refresh)
  );
});
