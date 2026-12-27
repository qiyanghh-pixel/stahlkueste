// Legt das ganze Spiel auf dem Gerät ab, damit es ohne Internet startet.
// Nach jeder Änderung am Spiel VERSION erhöhen, sonst bleibt die alte Fassung auf den Geräten.
const VERSION = 'stahlkueste-1';
const FILES = ['./', 'index.html', 'style.css', 'app.webmanifest', 'src/rules.js', 'src/ai.js', 'src/art.js', 'src/world.js', 'src/battle.js', 'src/music.js', 'src/ui.js', 'src/app.js', 'icons/180.png', 'icons/192.png', 'icons/512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(all => Promise.all(all.filter(k => k.startsWith('stahlkueste-') && k !== VERSION).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
