// Service worker du NFI Cockpit, l'application installée de l'admin.
//
// Portée : /admin. AdminShell (src/app/admin/AdminShell.tsx) l'enregistre avec
// { scope: '/admin' }, et le manifeste ne vit que dans le layout de l'admin.
// Il ne voit donc que les requêtes des pages de l'admin : aucune page du site
// public n'est contrôlée par lui, et rien ici ne peut les toucher.
//
// Stratégie, depuis le 23/12/2026 :
//  - /_next/static/ : ces fichiers portent une empreinte dans leur nom et ne
//    changent jamais. Cache d'abord, avec un plafond : les fichiers des anciens
//    déploiements sortent du cache au fil de l'eau, au lieu de s'y accumuler.
//  - Manifeste, icônes et polices : réseau d'abord, le cache ne sert que hors
//    ligne. Une nouvelle icône ou un nouveau manifeste atteint l'app installée.
//  - Pages de l'admin : réseau seulement. Aucune page n'est gardée sur
//    l'appareil : elles contiennent des données de l'admin, qui y restaient
//    après la déconnexion. Hors ligne, une page sans aucune donnée s'affiche.
//  - API : le service worker ne s'en mêle pas, le navigateur les envoie seul.
//
// CACHE_VERSION change avec la stratégie : l'activation supprime les caches de
// toutes les versions précédentes, dont les pages gardées par la v2.
const CACHE_VERSION = 'nfi-cockpit-v3-2026-12';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const ASSETS_CACHE = `${CACHE_VERSION}-assets`;
/** Fichiers /_next/static/ gardés au plus : de quoi tenir plusieurs déploiements. */
const MAX_STATIC_ENTRIES = 200;

const STATIC_ASSETS = [
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(ASSETS_CACHE).then((cache) => cache.addAll(STATIC_ASSETS).catch(() => null)),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => !key.startsWith(CACHE_VERSION))
          .map((key) => caches.delete(key)),
      ),
    ),
  );
  self.clients.claim();
});

function isBuildAsset(url) {
  return url.pathname.startsWith('/_next/static/');
}

function isAppAsset(url) {
  return (
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/fonts/') ||
    url.pathname === '/manifest.webmanifest'
  );
}

function isAdminPage(url) {
  return url.pathname === '/admin' || url.pathname.startsWith('/admin/');
}

/** Retire les entrées les plus anciennes au-delà du plafond (keys() rend l'ordre d'arrivée). */
function trimCache(cacheName, max) {
  return caches.open(cacheName).then((cache) =>
    cache.keys().then((keys) => {
      const surplus = keys.length - max;
      if (surplus <= 0) return null;
      return Promise.all(keys.slice(0, surplus).map((key) => cache.delete(key)));
    }),
  );
}

function cacheFirst(request) {
  return caches.match(request).then((cached) => {
    if (cached) return cached;
    return fetch(request).then((response) => {
      if (response.ok) {
        const clone = response.clone();
        caches
          .open(STATIC_CACHE)
          .then((cache) => cache.put(request, clone))
          .then(() => trimCache(STATIC_CACHE, MAX_STATIC_ENTRIES))
          .catch(() => null);
      }
      return response;
    });
  });
}

function networkFirst(request) {
  return fetch(request)
    .then((response) => {
      if (response.ok) {
        const clone = response.clone();
        caches.open(ASSETS_CACHE).then((cache) => cache.put(request, clone)).catch(() => null);
      }
      return response;
    })
    .catch(() => caches.match(request).then((cached) => cached || Response.error()));
}

const OFFLINE_HTML = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pas de connexion · NFI Cockpit</title>
<style>
  body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #fafaf9; color: #111; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
  main { max-width: 22rem; padding: 2rem 1.5rem; text-align: center; }
  h1 { font-size: 1.375rem; margin: 0 0 0.75rem; }
  p { margin: 0; line-height: 1.5; color: #555; }
  p + p { margin-bottom: 1.5rem; }
  button { min-height: 44px; padding: 0 1.25rem; border: 0; border-radius: 0.75rem; background: #111; color: #fff; font: inherit; font-weight: 600; }
</style>
</head>
<body>
<main>
  <h1>Pas de connexion</h1>
  <p>Le Cockpit a besoin d’Internet\u00a0pour\u00a0s’afficher.</p>
  <p>Vérifiez la connexion, puis\u00a0rechargez\u00a0la\u00a0page.</p>
  <button type="button" onclick="location.reload()">Recharger</button>
</main>
</body>
</html>`;

function offlinePage() {
  return new Response(OFFLINE_HTML, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (isBuildAsset(url)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (isAppAsset(url)) {
    event.respondWith(networkFirst(request));
    return;
  }

  // Une page de l'admin : toujours le réseau, jamais le cache.
  if (request.mode === 'navigate' && isAdminPage(url)) {
    event.respondWith(fetch(request).catch(() => offlinePage()));
  }
});

// Web Push : reception et affichage d'une notification.
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'NFI Cockpit', body: event.data.text() };
  }
  const title = payload.title || 'NFI Cockpit';
  const options = {
    body: payload.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: payload.tag || 'nfi-cockpit',
    data: { url: payload.url || '/admin' },
    requireInteraction: false,
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

/**
 * L'adresse qu'une notification peut ouvrir : un chemin du site lui-même, et
 * rien d'autre. « //site-externe.com » commence aussi par « / » mais désigne un
 * autre site (de même que « /\site-externe.com ») : seule la comparaison de
 * l'origine, une fois l'adresse résolue, les écarte sûrement.
 */
function internalTarget(raw) {
  if (typeof raw !== 'string' || !raw.startsWith('/')) return '/admin';
  try {
    const resolved = new URL(raw, self.location.origin);
    if (resolved.origin !== self.location.origin) return '/admin';
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return '/admin';
  }
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const raw = event.notification.data && event.notification.data.url;
  const targetUrl = internalTarget(raw);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.includes(targetUrl) && 'focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    }),
  );
});
