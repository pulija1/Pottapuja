// Lets the planner open from the iPhone home screen without internet. Network first: when
// online every file comes fresh from the site (so an update is never stuck behind an old copy),
// and the last copy is kept for when the phone is offline. Only this site's own files are
// handled; family sync, Google sign-in and the Claude API go straight to the network.
const CACHE = "meal-planner-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.includes("/api/")) return;
  e.respondWith(fromNetwork(req, url).catch(() => fromCache(req)));
});

async function fromNetwork(req, url) {
  const res = await fetch(req);
  if (res.ok && res.type === "basic") {
    const copy = res.clone();
    caches.open(CACHE).then(async (c) => {
      // Each deploy stamps files with ?v=<version>: keep only the newest copy of each file.
      for (const old of await c.keys()) {
        const o = new URL(old.url);
        if (o.pathname === url.pathname && o.search !== url.search) await c.delete(old);
      }
      await c.put(req.mode === "navigate" ? new Request(url.pathname) : req, copy);
    }).catch(() => {});
  }
  return res;
}

async function fromCache(req) {
  const c = await caches.open(CACHE);
  if (req.mode === "navigate") {
    const page = await c.match(new URL(req.url).pathname) || await c.match(new URL("./", self.location).pathname);
    if (page) return page;
  }
  const hit = await c.match(req) || await c.match(req, { ignoreSearch: true });
  return hit || Response.error();
}
