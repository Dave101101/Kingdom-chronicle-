// Kingdom Chronicle service worker: offline reading and fast repeat visits.
// __VERSION__ is replaced at build time so each deployment refreshes the core cache.
const VERSION = '__VERSION__';
const CORE = `kc-core-${VERSION}`;
const PAGES = 'kc-pages-v1';
const BIBLE = 'kc-bible-v1';
const DATA = 'kc-data-v1';
const FONTS = 'kc-fonts-v1';
const CORE_URLS = ['/', '/offline.html', '/manifest.webmanifest', `/assets/styles.css?v=${VERSION}`, `/assets/app.js?v=${VERSION}`, `/assets/lang.js?v=${VERSION}`,
  '/assets/favicon.svg', '/assets/icon-192.png', '/data/bible-books.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CORE).then((c) => c.addAll(CORE_URLS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('kc-core-') && key !== CORE) await caches.delete(key);
    await trim(PAGES, 80);
    await self.clients.claim();
  })());
});

async function trim(name, max) {
  const c = await caches.open(name);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

async function cacheFirst(req, name) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) (await caches.open(name)).put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req, name) {
  const c = await caches.open(name);
  const hit = await c.match(req);
  const net = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
  return hit || net;
}

async function networkFirstPage(req) {
  const c = await caches.open(PAGES);
  try {
    const res = await fetch(req);
    if (res.ok) { c.put(req, res.clone()); trim(PAGES, 80); }
    return res;
  } catch {
    return (await c.match(req)) || (await caches.match(req)) || (await caches.match('/offline.html'));
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (req.mode === 'navigate') return e.respondWith(networkFirstPage(req));
    if (url.pathname.startsWith('/assets/')) return e.respondWith(cacheFirst(req, CORE));
    if (url.pathname.startsWith('/bible-data/')) return e.respondWith(cacheFirst(req, BIBLE));
    if (url.pathname.startsWith('/data/')) return e.respondWith(staleWhileRevalidate(req, DATA));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') e.respondWith(cacheFirst(req, FONTS));
});
