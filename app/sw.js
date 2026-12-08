// FSI Daily app service worker: caches the app shell so it opens offline,
// and keeps the last brief/feed responses as an offline fallback.
const SHELL = "fsi-shell-v2";
const DATA = "fsi-data-v1";
const SHELL_FILES = ["/app/", "/app/index.html", "/app/app.js", "/app/manifest.webmanifest", "/app/icon.svg", "/app/icon-192.png", "/app/icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => ![SHELL, DATA].includes(k)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;

  // Public data (free brief + feed): network first, fall back to the last copy.
  // Requests carrying a license key are never cached.
  if (url.pathname === "/.netlify/functions/feed" ||
      (url.pathname === "/.netlify/functions/brief" && !e.request.headers.get("authorization"))) {
    e.respondWith(
      fetch(e.request)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(DATA).then(c => c.put(e.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }

  if (url.pathname.startsWith("/app/")) {
    e.respondWith(
      fetch(e.request)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHELL).then(c => c.put(e.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(e.request).then(r => r || caches.match("/app/index.html")))
    );
  }
});
