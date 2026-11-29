/*
 * Casalogy service worker.
 * Goal: make the store installable and show a friendly page when offline.
 * It deliberately does NOT cache pages, the admin, the cart, checkout or any
 * API response, so prices, stock and orders are always live.
 */
const VERSION = 'casalogy-v1'
const OFFLINE_URL = '/offline'
const STATIC_CACHE = `${VERSION}-static`

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll([OFFLINE_URL, '/favicon/android-chrome-192x192.png']))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin')) return

  // Page loads: always from the network; the offline page only when there is no connection
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL)))
    return
  }

  // Build files have a unique name per release, so they are safe to keep
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/favicon/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone()
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy))
            }
            return response
          }),
      ),
    )
  }
})
