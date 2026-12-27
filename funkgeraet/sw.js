// Hält Funkgerät und Aufnahmen auf dem Handy, damit der Notkanal ohne Netz läuft.
const CACHE = 'landunter-1';
const FILES = ['./', 'index.html', 'app.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png',
  'vendor/elevenlabs-client-1.45.0.min.js', 'vendor/barlow-condensed-600.woff2', 'vendor/vt323.woff2',
  'audio/lage.mp3', 'audio/funkbuch.mp3', 'audio/tipp1.mp3', 'audio/tipp2.mp3', 'audio/tipp3.mp3', 'audio/ende.mp3'];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('landunter-') && k !== CACHE) await caches.delete(k);
  await clients.claim();
})()));
addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const hit = await caches.match(e.request, { ignoreSearch: true, cacheName: CACHE });
    const range = e.request.headers.get('range');
    if (hit && range) { // Safari holt Ton nur in Teilstücken
      const buf = await hit.arrayBuffer(), m = /bytes=(\d+)-(\d*)/.exec(range);
      const a = +(m?.[1] ?? 0), b = m?.[2] ? Math.min(+m[2], buf.byteLength - 1) : buf.byteLength - 1;
      return new Response(buf.slice(a, b + 1), { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${a}-${b}/${buf.byteLength}`, 'Content-Length': String(b - a + 1), 'Accept-Ranges': 'bytes' } });
    }
    // Seite und Code frisch holen, wenn Netz da ist, sonst aus dem Speicher
    if (/\.(mp3|woff2|png|svg)$|vendor\//.test(u.pathname) && hit) return hit;
    try {
      const r = await fetch(e.request, { signal: AbortSignal.timeout(hit ? 3000 : 30000) });
      if (r.ok && r.status === 200) (await caches.open(CACHE)).put(e.request, r.clone());
      return r;
    } catch (err) { if (hit) return hit; throw err; }
  })());
});
