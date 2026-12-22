/* Aya Editor offline cache: app files are cached so the app opens without internet.
   Network first (so updates arrive), cache fallback when offline. 'no-cache' = always ask the server if a file changed,
   so old and new files never mix. A new version saves its main files at once, so it opens offline right after an update. */
const CACHE = 'aya-editor-v3.0.0';
const get = r => fetch(r, { cache: 'no-cache' });
const fill = async () => {
  const c = await caches.open(CACHE), r = await get('./'); if (!r.ok) return; const page = await r.clone().text(); await c.put('./', r);
  await Promise.all([...page.matchAll(/(?:src|href)="((?:js|lib)\/[^"]+|app\.css[^"]*|manifest[^"]+)"/g)].map(async m => { const q = await get(m[1]); if (q.ok) await c.put(m[1], q); }));
};
self.addEventListener('install', e => e.waitUntil(fill().catch(() => {}).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try { const r = await get(e.request); if (r.ok) c.put(e.request, r.clone()); return r; }
    catch (err) { const hit = await c.match(e.request) || await c.match(e.request, { ignoreSearch: true }); if (hit) return hit; throw err; }
  })());
});
