// Offline support. Hashed build files (/assets/) never change, so they're served cache-first. Everything
// else (the page, Pyodide) goes to the network first, so a deploy or a Pyodide upgrade is picked up right
// away, and falls back to the cache when offline.
// ponytail: old hashed assets stay cached after each deploy (~100 kB each); prune or precache with a build manifest if that grows.
const CACHE = 'leetladder-v1'
// Our files don't vary by origin, but servers may still send `Vary: Origin`; without this, a module script
// (requested with an Origin header) never matches the copy cached at install.
const match = req => caches.match(req, { ignoreVary: true })

// The first visit loads the page before this worker exists, so cache the app shell up front: the page and
// the build files it references. Everything else is cached as it's used.
self.addEventListener('install', e =>
  e.waitUntil(
    (async () => {
      const html = await (await fetch('/')).text()
      const assets = html.match(/\/assets\/[^"']+/g) ?? []
      await (await caches.open(CACHE)).addAll(['/', ...assets])
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  e.respondWith(url.pathname.startsWith('/assets/') ? cacheFirst(e.request) : networkFirst(e.request))
})

async function cacheFirst(req) {
  return (await match(req)) ?? fetchAndCache(req)
}

async function networkFirst(req) {
  try {
    return await fetchAndCache(req)
  } catch {
    // Offline: a page falls back to the app shell (the SPA handles its own routes).
    return (await match(pageKey(req))) ?? (req.mode === 'navigate' ? match('/') : Response.error())
  }
}

// Pages are cached by path, without the query (e.g. the one-time ?code= after signing in), each under its
// own key, so visiting /privacy.html can't replace the app shell at /.
const pageKey = req => (req.mode === 'navigate' ? new URL(req.url).pathname : req)

async function fetchAndCache(req) {
  const res = await fetch(req)
  if (res.ok) {
    const copy = res.clone()
    caches.open(CACHE).then(c => c.put(pageKey(req), copy))
  }
  return res
}
