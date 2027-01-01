// The map in a forest without signal. The network always comes first, so nobody gets an old map while
// online; the copy kept here answers only when the network fails or is very slow. Basemap tiles never
// change under the same address, so they come from the copy at once.
const LEHT = "hyyf-1", ALUS = "hyyf-alus-1", ALUS_HOST = "tiles.openfreemap.org";
const OOTA_MS = 5000, MAX_LEHT = 400, MAX_ALUS = 800;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith("hyyf-") && n !== LEHT && n !== ALUS) await caches.delete(n);
  await self.clients.claim();
})()));

async function hoia(nimi, req, res, max) {
  const c = await caches.open(nimi);
  await c.put(req, res);
  const k = await c.keys();   // oldest first
  for (const vana of k.slice(0, Math.max(0, k.length - max))) await c.delete(vana);
}
const sobib = (r) => r && r.ok && r.status === 200 && !r.redirected;

async function vorkEnne(e, nimi, max) {
  const { request } = e;
  const vork = fetch(request).then((r) => {
    if (sobib(r)) e.waitUntil(hoia(nimi, request, r.clone(), max).catch(() => {}));
    return r;
  });
  vork.catch(() => {});
  const varu = async () => {
    const c = await caches.open(nimi);
    return (await c.match(request, { ignoreSearch: request.mode === "navigate" }))
      // /kaart.html is only a redirect to /kaart
      || (request.mode === "navigate" ? c.match(new URL(request.url).pathname.replace(/\.html$/, ""), { ignoreSearch: true }) : undefined);
  };
  const aeglane = new Promise((ok) => setTimeout(ok, OOTA_MS)).then(varu);
  try {
    return (await Promise.race([vork, aeglane])) || (await vork);
  } catch (viga) {
    const r = await varu();
    if (r) return r;
    throw viga;
  }
}

async function koopiaEnne(e) {
  const r = await (await caches.open(ALUS)).match(e.request);
  if (r) return r;
  const uus = await fetch(e.request);
  if (sobib(uus)) e.waitUntil(hoia(ALUS, e.request, uus.clone(), MAX_ALUS).catch(() => {}));
  return uus;
}

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || e.request.headers.has("range")) return;
  const u = new URL(e.request.url);
  if (u.origin === location.origin) e.respondWith(vorkEnne(e, LEHT, MAX_LEHT));
  // tiles, glyphs and sprites have a version in the address; the style and the tile list do not
  else if (u.host === ALUS_HOST) e.respondWith(/\.(pbf|png)$/.test(u.pathname) ? koopiaEnne(e) : vorkEnne(e, ALUS, MAX_ALUS));
});

self.addEventListener("message", (e) => {
  if (!Array.isArray(e.data?.salvesta)) return;
  e.waitUntil((async () => {
    for (const url of new Set(e.data.salvesta)) {
      const u = new URL(url, location.href), oma = u.origin === location.origin;
      if (!oma && u.host !== ALUS_HOST) continue;
      try {
        const r = await fetch(u.href);
        if (sobib(r)) await hoia(oma ? LEHT : ALUS, u.href, r, oma ? MAX_LEHT : MAX_ALUS);
      } catch { /* the next visit tries again */ }
    }
  })());
});
