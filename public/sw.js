/*
 * CashCompass service worker. Its only job is to show a calm page when there is
 * no connection.
 *
 * It stores the three public files listed below and nothing else. Pages, API
 * responses, receipts, sign-in requests and anything from another origin always
 * go straight to the network and are never written to a cache here, so signing
 * out leaves no personal data behind in this worker.
 *
 * Change CACHE whenever one of the files changes.
 */
const CACHE = 'cashcompass-offline-v1'
const OFFLINE_PAGE = '/offline.html'
const FILES = [OFFLINE_PAGE, '/favicon.svg', '/brand/icon-192.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('cashcompass-') && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_PAGE)))
  } else if (FILES.includes(url.pathname)) {
    event.respondWith(fetch(request).catch(() => caches.match(url.pathname)))
  }
})
