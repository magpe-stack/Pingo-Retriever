/* Pingo Retriever — Service Worker.
 *  - Núcleo do app (HTML/CSS/JS/ícones): pré-cache pequeno na instalação (cache versionado).
 *  - Emojis animados (assets/*.webp, ~54 MB no total): NÃO entram no pré-cache; são guardados sob demanda
 *    (cache-first) e pelo download em segundo plano feito pela página. Cache separado e sem versão (assets congelados).
 */
const VERSION = '1.3.0';
const CORE_CACHE = 'pingo-core-v' + VERSION;
const ASSET_CACHE = 'pingo-emoji-v1'; // mesmo nome usado em js/app.js
const CORE = [
  './', 'index.html', 'manifest.json',
  'css/themes.css', 'css/styles.css',
  'js/catalog.js', 'js/engine.js', 'js/audio.js', 'js/qr.js', 'js/sensors.js', 'js/social.js', 'js/app.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CORE_CACHE).then((c) => c.addAll(CORE)));
  // Sem skipWaiting automático: a página oferece "Atualizar" e envia SKIP_WAITING.
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('pingo-core-') && k !== CORE_CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Emojis: cache-first; se faltar e estiver offline, falha limpa (a página usa o emoji Unicode).
  if (url.pathname.includes('/assets/')) {
    event.respondWith((async () => {
      const cache = await caches.open(ASSET_CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok && res.status === 200) cache.put(req, res.clone()).catch(() => {});
        return res;
      } catch (e) {
        return Response.error();
      }
    })());
    return;
  }

  // Navegação: serve o index do cache (funciona offline); atualiza em segundo plano na próxima versão do SW.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CORE_CACHE);
      return (await cache.match('index.html')) || (await cache.match('./')) ||
        fetch(req).catch(() => new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
    })());
    return;
  }

  // Demais arquivos do núcleo: cache-first (versão fixa do cache), com rede como reserva.
  event.respondWith((async () => {
    const cache = await caches.open(CORE_CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone()).catch(() => {});
      return res;
    } catch (e) {
      return Response.error();
    }
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if ('focus' in c) return c.focus(); }
    if (self.clients.openWindow) return self.clients.openWindow('./');
  })());
});
