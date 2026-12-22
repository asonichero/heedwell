// Heedwell: the service worker (after subbi's sw.js). Everything the app needs is cached on install, so it opens offline and installs as an
// app. Cache first; a new VERSION replaces the old cache. The save stays in the browser's storage.
const VERSION = 'heedwell-m3-1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'fonts/subbi-pixel.otf', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/rng.js', 'js/memory.js', 'js/pain.js', 'js/sub.js', 'js/correction.js', 'js/cast.js', 'js/calendar.js', 'js/village.js', 'js/charter.js', 'js/discipline.js', 'js/incidents.js', 'js/schedule.js', 'js/world.js', 'js/save.js', 'js/profile.js', 'js/voice.js', 'js/ui/pix.js', 'js/ui/figure.js', 'js/ui/avatar.js', 'js/ui/icons.js', 'js/ui/scene.js', 'js/ui/dialogue.js', 'js/ui/sound.js', 'js/ui/spank.js', 'js/ui/map.js', 'js/ui/game.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return res;
  })));
});
