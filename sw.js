/* Offline support: keeps the app pages, styles, scripts and libraries on the device.
   Data is never cached here (Supabase calls always go to the network). Bump VERSION to force a refresh. */
const VERSION = 'v2';
const CACHE = 'alitagtag-app-' + VERSION;
const PAGES = ['index.html','main.html','dashboard.html','charts.html','dataForm.html','records.html','users.html','change-password.html','settings.html'];
const CORE = PAGES.concat(['manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon.png','icons/favicon-48.png']);
const CDN_HOSTS = ['cdn.jsdelivr.net','cdnjs.cloudflare.com','unpkg.com','fonts.googleapis.com','fonts.gstatic.com','cdn.tailwindcss.com','code.jquery.com'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // one by one: a missing file must not break the whole install
    await Promise.all(CORE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    // every css/js/cdn file the pages use
    for (const p of PAGES) {
      try {
        const html = await (await fetch(p, { cache: 'reload' })).text();
        const urls = new Set();
        html.replace(/(?:src|href)=["']([^"']+\.(?:js|css|png|jpg|jpeg|svg|webp|woff2?)(?:\?[^"']*)?)["']/gi, (m, u) => { urls.add(u); return m; });
        await Promise.all([...urls].map(u => {
          const abs = new URL(u, self.registration.scope);
          const same = abs.origin === self.location.origin;
          if (!same && !CDN_HOSTS.includes(abs.hostname)) return null;
          return c.add(new Request(abs.href, same ? { cache: 'reload' } : { mode: 'no-cors' })).catch(() => {});
        }));
      } catch (e) {}
    }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('alitagtag-app-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('.supabase.co')) return;                 // data: always live
  if (/\.apk$/i.test(url.pathname)) return;                       // never keep the app file in the cache
  const same = url.origin === self.location.origin;
  if (!same && !CDN_HOSTS.includes(url.hostname)) return;

  // pages: network first (always the newest when online), cached copy when offline
  if (req.mode === 'navigate' || (same && /\.html?$/.test(url.pathname)) || (same && url.pathname.endsWith('/'))) {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res && res.ok) { const c = await caches.open(CACHE); c.put(req, res.clone()); }
        return res;
      } catch (err) {
        const c = await caches.open(CACHE);
        return (await c.match(req, { ignoreSearch: true })) || (await c.match('main.html')) || (await c.match('index.html')) ||
          new Response('Offline', { status: 503 });
      }
    })());
    return;
  }

  // files: cached copy first, refreshed in the background
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: same });
    const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(() => null);
    return hit || (await net) || new Response('', { status: 504 });
  })());
});
