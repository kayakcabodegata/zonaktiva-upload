'use strict';

const CACHE_NAME = 'zonaktiva-upload-v1';

const CORE_ASSETS = [
  '/',
  '/index.html',
  '/styles.css',
  '/app.js',
  '/manifest.json',
  '/public/images/logo.png'
];

// ── Install: cache core assets ─────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(CORE_ASSETS);
    }).then(() => self.skipWaiting())
  );
});

// ── Activate: remove old caches ────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// ── Fetch: cache-first for local, network-first for API ────
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Let Cloudinary uploads go straight to network (never cache)
  if (url.hostname.includes('cloudinary.com')) {
    event.respondWith(fetch(event.request));
    return;
  }

  // For navigation and local assets: cache-first, fall back to offline page
  if (event.request.method === 'GET') {
    event.respondWith(
      caches.match(event.request).then(cached => {
        if (cached) return cached;

        return fetch(event.request).then(response => {
          // Cache successful responses for core assets
          if (response && response.status === 200 && response.type !== 'opaque') {
            const toCache = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, toCache));
          }
          return response;
        }).catch(() => {
          // For navigation requests, return cached index
          if (event.request.mode === 'navigate') {
            return caches.match('/index.html');
          }
          // For other assets, just fail gracefully
          return new Response('', { status: 408, statusText: 'Sin conexión' });
        });
      })
    );
  }
});
