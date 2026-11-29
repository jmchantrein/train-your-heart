// Service worker : fonctionnement hors-ligne.
// - Page (navigation) : réseau d'abord, cache en secours → les mises à jour arrivent dès qu'on est en ligne.
// - Fichiers statiques (noms hachés par Vite) : cache d'abord.
const CACHE = 'coherence-v1';
const SHELL = ['./', './manifest.webmanifest', './icons/favicon.png', './icons/icon-192.png', './icons/icon-512.png'];

// Pré-cache la page et les assets qu'elle référence, pour être hors-ligne dès la 1re visite.
const precache = async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL);
  const html = await (await cache.match('./')).text();
  const assets = [...html.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+)"/g)].map((m) => './' + m[1]);
  await cache.addAll(assets);
};

self.addEventListener('install', (e) => {
  e.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./', copy)); return res; })
        .catch(() => caches.match('./', { ignoreVary: true }))
    );
    return;
  }

  e.respondWith(
    // ignoreVary : les scripts Vite sont chargés en crossorigin (en-tête Origin) ; noms hachés → pas d'ambiguïté
    caches.match(req, { ignoreVary: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }))
  );
});
