// Legt das ganze Spiel auf dem Gerät ab, damit es ohne Internet startet.
// Nach jeder Änderung am Spiel VERSION erhöhen, sonst bleibt die alte Fassung auf den Geräten.
const VERSION = 'stahlkueste-4';
const FILES = ['./', 'index.html', 'style.css', 'app.webmanifest', 'src/rules.js', 'src/ai.js', 'src/art.js', 'src/world.js', 'src/battle.js', 'src/music.js', 'src/partien.js', 'src/ui.js', 'src/app.js', 'icons/180.png', 'icons/192.png', 'icons/512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(all => Promise.all(all.filter(k => k.startsWith('stahlkueste-') && k !== VERSION).map(k => caches.delete(k)))
    .then(() => self.clients.claim())
    .then(() => { // Fassung 1 und 2 laden sich nach einem Update nicht selbst neu. Nicht darauf warten, sonst blockiert die Aktivierung.
      if (all.includes('stahlkueste-1') || all.includes('stahlkueste-2')) self.clients.matchAll({ type: 'window' }).then(w => w.forEach(c => c.navigate(c.url).catch(() => {})));
    }))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
