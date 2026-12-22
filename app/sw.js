// The version is a hash of the app directory, put here by the server.
const CACHE = 'lekka-%VERSION%'

const SHELL = [
  '/',
  '/style.css',
  '/sheet.css',
  '/main.js',
  '/api.js',
  '/card.js',
  '/line.js',
  '/nested.js',
  '/words.js',
  '/amount.js',
  '/grid.js',
  '/render.js',
  '/edit.js',
  '/write.js',
  '/page.js',
  '/door.js',
  '/share.js',
  '/handoff.js',
  '/read.js',
  '/library.js',
  '/cook.js',
  '/shop.js',
  '/i18n.js',
  '/recipe.js',
  '/recipe-page.js',
  '/search.js',
  '/ui.js',
  '/link.js',
  '/id.js',
  '/qr.js',
  '/manifest.webmanifest',
  '/icon.svg',
  '/fonts/jetbrains.woff2',
]

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map(drop)))
      .then(() => self.clients.claim()),
  )
})

/** Network first, always. The cache is a fallback, never a shortcut. */
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(self.location.origin)) return

  /* Who you are is never answered from a cache. A stale "signed in" is worse than no
   * answer: the app would draw a library it cannot load, instead of the sign-in screen. */
  const { pathname } = new URL(request.url)
  if (pathname === '/api/me' || pathname.startsWith('/api/sessions')) return

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) keep(request, response.clone())
        return response
      })
      .catch(() => fallback(request)),
  )
})

async function fallback(request) {
  const hit = await caches.match(request)
  if (hit) return marked(hit)
  if (request.mode === 'navigate') {
    const shell = await caches.match('/')
    if (shell) return shell
  }
  return Response.error()
}

/**
 * A kept answer, said to be one, so the app can tell it from the server's. Its `Date`
 * is still the server's, which is when the copy was made.
 */
function marked(response) {
  const headers = new Headers(response.headers)
  headers.set('x-lekka-offline', '1')
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}

async function keep(request, response) {
  const cache = await caches.open(CACHE)
  await cache.put(request, response)
}

function drop(name) {
  return caches.delete(name)
}
