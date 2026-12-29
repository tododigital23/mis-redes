// Al publicar cambios: sube el número aquí y en los ?v= de index.html, para que nadie mezcle archivos viejos y nuevos.
// Guarda solo la carcasa de la app para que abra rápido. Los datos y las fotos se piden siempre a internet.
const V = 'mis-redes-19', F = ['./', 'index.html', 'estilo.css', 'config.js', 'app.js', 'tiktok.js', 'crear.js', 'musica.js', 'mp4.js', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(F.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('mis-redes-') && x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), base = new URL('./', self.location);
  if (e.request.method !== 'GET' || u.origin !== base.origin || !F.some((f) => new URL(f, base).pathname === u.pathname)) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then((r) => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(V).then((x) => x.put(u.origin + u.pathname, c))); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
