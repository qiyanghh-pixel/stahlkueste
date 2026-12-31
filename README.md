# Stahlküste

Rundenbasiertes Strategiespiel in Pixel-Art für Handy und Browser, spielbar gegen die KI oder zu zweit an einem Gerät. Läuft als Home-Bildschirm-App auch ohne Internet.

Spielen: https://qiyanghh-pixel.github.io/stahlkueste/

## Auf dem iPhone installieren
1. Spielseite in Safari öffnen und warten, bis im Startmenü der Hinweis zur Installation erscheint.
2. Auf „Teilen“ tippen, dann „Zum Home-Bildschirm“.
3. Die App einmal mit Internet öffnen, bis „Offline bereit“ im Startmenü steht.

## Entwickeln
- Reines HTML, CSS und JavaScript, kein Build-Schritt.
- Regeltests: `node --test test/rules.test.js` (dauert mehrere Minuten)
- Spielmodi stehen in `MODES` in `src/rules.js`, ihre eigenen Karten in `SPECIAL`. Im Startmenü liegen sie hinter dem Knopf „Modus“.
- Partien auswerten: im Startmenü „Spielverlauf kopieren“, Text in eine Datei legen, dann `node test/auswertung.js datei.txt`. Der Text enthält nur Karte, Einstellungen und Züge, die App sendet nichts von selbst.
- Nach jeder Änderung `VERSION` in `sw.js` erhöhen, damit installierte Apps die neue Fassung laden.
