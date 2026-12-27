// Home-Bildschirm-App: offline ablegen und im Startmenü sagen, wie man sie installiert
(function () {
  const tip = document.getElementById('tip'), installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => {
    tip.textContent = installed ? 'Offline bereit: Das Spiel läuft auch ohne Internet.'
      : apple ? 'Als App installieren: in Safari auf „Teilen“ tippen, dann „Zum Home-Bildschirm“.' : 'Als App installieren: im Browser-Menü „App installieren“ oder „Zum Startbildschirm“ wählen.';
    tip.hidden = false;
  }).catch(() => { /* ohne Offline-Speicher bleibt das Spiel online spielbar */ });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
