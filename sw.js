// Heedwell — the service worker: everything the game needs, cached on install, so it runs offline once installed.
// Bump VERSION when any file changes, so players get the new files.
const VERSION = 'heedwell-v2';
const FILES = ['./', 'css/style.css', 'engine/edits.js', 'engine/poses.js', 'engine/room.js', 'engine/scene.js', 'engine/starlight-engine.js', 'icons/icon-192.png', 'icons/icon-512.png', 'index.html', 'js/art/buildings.js', 'js/art/furniture.js', 'js/art/pixel.js', 'js/art/portraits.js', 'js/art/props.js', 'js/art/sprites.js', 'js/art/terrain.js', 'js/bodies.js', 'js/data/cast.js', 'js/data/world.js', 'js/game/flows.js', 'js/game/main.js', 'js/game/maps.js', 'js/game/render.js', 'js/game/scene.js', 'js/game/ui.js', 'js/game/world.js', 'js/keepers.js', 'js/map/interiors.js', 'js/map/village.js', 'js/sim/sim.js', 'manifest.webmanifest', 'vendor/OrbitControls.js', 'vendor/three.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => { const copy = res.clone(); if (res.ok && new URL(e.request.url).origin === location.origin) caches.open(VERSION).then(c => c.put(e.request, copy)); return res; })));
});
