// Hors connexion : réseau d'abord (3 s maximum), sinon la dernière version gardée.
const CACHE = 'reste-2.0.3';
const LOGOS = 'logos-reste2';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'fonts/inter-latin.woff2', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['app', 'brands', 'categories', 'charts', 'compat', 'dates', 'demo', 'forms', 'icons', 'ics', 'importers', 'logos', 'model', 'money', 'pdf', 'pdf-worker', 'state', 'statement-pdf', 'store', 'ui', 'views'].map(f => `js/${f}.js`)];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => (n.startsWith('reste-') && n !== CACHE) || n === 'logos-reste').map(n => caches.delete(n)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const url = new URL(r.url);
  // Logos : demandés une seule fois, puis gardés sur l'appareil.
  if (url.host === 't1.gstatic.com' && url.pathname === '/faviconV2') {
    e.respondWith((async () => {
      const c = await caches.open(LOGOS), hit = await c.match(r.url);
      if (hit) return hit;
      const res = await fetch(r);
      if (res.ok || res.type === 'opaque') c.put(r.url, res.clone());
      return res;
    })());
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(r.mode === 'navigate' ? r.url : r, { cache: 'no-cache' }).then(res => { if (res.ok) cache.put(r, res.clone()); return res; });
    const kept = async () => (await cache.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' ? cache.match('index.html') : undefined);
    try {
      const late = new Promise(ok => setTimeout(ok, 3000));
      const first = await Promise.race([net, late]);
      return first || (await kept()) || (await net);
    } catch { return (await kept()) || Response.error(); }
  })());
});
