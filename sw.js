// Hors connexion : réseau d'abord (3 s maximum), sinon la dernière version gardée.
const CACHE = 'reste-1.1.0';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'fonts/archivo-latin.woff2', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['app', 'categories', 'charts', 'compat', 'dates', 'demo', 'forms', 'icons', 'ics', 'importers', 'model', 'money', 'pdf', 'pdf-worker', 'state', 'statement-pdf', 'store', 'ui', 'views'].map(f => `js/${f}.js`)];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('reste-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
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
