const ROOT = new URL(self.registration.scope).pathname;
const NEXT = `${ROOT}_next/static/`;
const PREFIX = `lirms-shell-${encodeURIComponent(ROOT)}-`;
const SHELL = `${PREFIX}${new URL(self.location.href).searchParams.get("v") || "v1"}`;
const PUBLIC_ASSETS = ["manifest.webmanifest", "la-isla-records.png", "google-g.png", "login-fondo.jpg"].map(path => ROOT + path);

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    const root = await fetch(ROOT, { cache: "reload" });
    if (!root.ok) throw new Error("No se pudo preparar LIRMS sin conexión.");
    const html = await root.clone().text();
    const assets = [...new Set([...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map(match => match[1]).filter(path => path.startsWith(NEXT)))];
    const icons = ROOT === "/" ? ["/app-icon/32", "/app-icon/48", "/app-icon/180", "/app-icon/192", "/app-icon/512"] : [];
    await cache.addAll([...PUBLIC_ASSETS, ...icons, ...assets]);
    await cache.put(ROOT, root);
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX) && key !== SHELL) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate" && url.pathname === ROOT) {
    event.respondWith((async () => {
      try {
        return await fetch(request);
      } catch {
        return (await (await caches.open(SHELL)).match(ROOT)) || Response.error();
      }
    })());
  } else if (url.pathname.startsWith(NEXT) || (ROOT === "/" && url.pathname.startsWith("/app-icon/")) || PUBLIC_ASSETS.includes(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })());
  }
});
