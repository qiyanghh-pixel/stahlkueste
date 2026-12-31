// Stahlküste – Spielregeln ohne Grafik. Läuft im Browser (window.Rules) und in Node (Tests, KI-Simulation).
(function (root) {
  // carry: welche Klassen passen hinein, slots: wie viele
  const UNITS = {
    inf:   { name: 'Infanterie',            cost: 100,  move: 3, see: 2, kind: 'foot',   cls: 'land', fuel: 99, ammo: 0, min: 1, max: 1, captures: true, info: 'Nimmt Gebäude ein' },
    at:    { name: 'Panzerabwehr',          cost: 250,  move: 2, see: 2, kind: 'foot',   cls: 'land', fuel: 70, ammo: 4, min: 1, max: 1, captures: true, info: 'Raketen gegen Fahrzeuge, nimmt Gebäude ein' },
    spz:   { name: 'Spähwagen',             cost: 350,  move: 8, see: 5, kind: 'wheel',  cls: 'land', fuel: 80, ammo: 0, min: 1, max: 1, info: 'Schnell, stark gegen Infanterie' },
    apc:   { name: 'Transportpanzer',       cost: 400,  move: 6, see: 1, kind: 'tread',  cls: 'land', fuel: 70, ammo: 0, min: 1, max: 0, carry: 'foot', slots: 1, supplies: true, info: 'Trägt einen Trupp, versorgt Nachbarn' },
    art:   { name: 'Artillerie',            cost: 650,  move: 5, see: 1, kind: 'tread',  cls: 'land', fuel: 50, ammo: 7, min: 2, max: 3, info: 'Trifft auf 2–3 Felder Abstand. Pro Zug fahren oder schießen, nicht beides' },
    aa:    { name: 'Flugabwehrpanzer',      cost: 700,  move: 6, see: 3, kind: 'tread',  cls: 'land', fuel: 60, ammo: 9, min: 1, max: 1, info: 'Vernichtend gegen Luft und Infanterie' },
    tank:  { name: 'Kampfpanzer',           cost: 750,  move: 6, see: 3, kind: 'tread',  cls: 'land', fuel: 70, ammo: 8, min: 1, max: 1, info: 'Vielseitiger Angreifer' },
    htank: { name: 'Schwerer Panzer',       cost: 1400, move: 5, see: 2, kind: 'tread',  cls: 'land', fuel: 50, ammo: 8, min: 1, max: 1, info: 'Dicke Panzerung, starke Kanone' },
    thel:  { name: 'Transporthubschrauber', cost: 450,  move: 6, see: 2, kind: 'air',    cls: 'air',  fuel: 90, ammo: 0, min: 1, max: 0, upkeep: 2, carry: 'foot', slots: 1, info: 'Trägt einen Trupp über jedes Gelände' },
    heli:  { name: 'Kampfhubschrauber',     cost: 950,  move: 6, see: 3, kind: 'air',    cls: 'air',  fuel: 90, ammo: 6, min: 1, max: 1, upkeep: 2, info: 'Jagt Panzer und Infanterie' },
    jet:   { name: 'Jäger',                 cost: 1500, move: 9, see: 4, kind: 'air',    cls: 'air',  fuel: 90, ammo: 8, min: 1, max: 1, upkeep: 5, info: 'Beherrscht den Luftraum, nur gegen Luftziele' },
    bomb:  { name: 'Bomber',                cost: 1900, move: 7, see: 2, kind: 'air',    cls: 'air',  fuel: 90, ammo: 7, min: 1, max: 1, upkeep: 5, info: 'Verheerend gegen Boden und Schiffe' },
    nav:   { name: 'Bordjäger',             cost: 900,  move: 8, see: 4, kind: 'air',    cls: 'air',  fuel: 70, ammo: 6, min: 1, max: 1, upkeep: 5, deck: true, info: 'Nur an Bord eines Trägers herstellbar. Schützt die Flotte vor Flugzeugen' },
    torp:  { name: 'Torpedoflieger',        cost: 1200, move: 6, see: 3, kind: 'air',    cls: 'air',  fuel: 70, ammo: 4, min: 1, max: 1, upkeep: 5, deck: true, info: 'Nur an Bord eines Trägers herstellbar. Versenkt Schiffe, gegen Landtruppen schwach' },
    boat:  { name: 'Landungsschiff',        cost: 800,  move: 6, see: 1, kind: 'lander', cls: 'sea',  fuel: 99, ammo: 0, min: 1, max: 0, upkeep: 1, carry: 'land', slots: 2, info: 'Trägt zwei Landeinheiten, landet an Stränden' },
    cru:   { name: 'Kreuzer',               cost: 1400, move: 6, see: 4, kind: 'ship',   cls: 'sea',  fuel: 99, ammo: 9, min: 1, max: 1, upkeep: 1, info: 'Bekämpft U-Boote und Flugzeuge' },
    sub:   { name: 'U-Boot',                cost: 1500, move: 5, see: 4, kind: 'ship',   cls: 'sea',  fuel: 80, ammo: 6, min: 1, max: 1, upkeep: 1, info: 'Nur Kreuzer und U-Boote können es treffen' },
    bat:   { name: 'Schlachtschiff',        cost: 2300, move: 5, see: 2, kind: 'ship',   cls: 'sea',  fuel: 99, ammo: 8, min: 2, max: 5, upkeep: 1, info: 'Trifft auf 2–5 Felder, auch an Land. Pro Zug fahren oder schießen, nicht beides' },
    car:   { name: 'Flugzeugträger',        cost: 2600, move: 5, see: 4, kind: 'ship',   cls: 'sea',  fuel: 99, ammo: 0, min: 1, max: 1, upkeep: 1, carry: 'air', slots: 2, info: 'Trägt zwei Flugzeuge oder Hubschrauber, versorgt und repariert sie. Sie starten direkt vom Deck' },
    // only: gibt es nur in diesem Spielmodus, as: zählt beim Schaden als diese Einheit
    ente:  { name: 'Gummiente',             cost: 1000, move: 4, see: 2, kind: 'duck',   cls: 'land', fuel: 99, ammo: 0, min: 1, max: 1, only: 'ente', as: 'htank', info: 'Wer sie verliert, verliert die Partie. Watschelt, schwimmt und beißt' },
  };
  // Hauptwaffe (verbraucht Munition): Grundschaden in %
  const MAIN = {
    at:    { spz: 80, apc: 72, art: 70, tank: 56, aa: 62, htank: 26 },
    art:   { inf: 86, at: 80, spz: 80, apc: 70, art: 74, tank: 66, aa: 72, htank: 44, boat: 56, cru: 46, bat: 36, car: 42 },
    aa:    { inf: 96, at: 94, spz: 58, apc: 48, art: 48, tank: 22, aa: 44, htank: 9, heli: 105, thel: 112, jet: 62, bomb: 74, nav: 70, torp: 90 },
    tank:  { spz: 84, apc: 74, art: 72, tank: 54, aa: 66, htank: 18, boat: 14, cru: 6, bat: 2, car: 2 },
    htank: { spz: 98, apc: 96, art: 96, tank: 82, aa: 92, htank: 54, boat: 35, cru: 26, bat: 8, car: 9 },
    heli:  { spz: 62, apc: 60, art: 64, tank: 52, aa: 24, htank: 28, boat: 30, cru: 18, bat: 20, car: 24 },
    jet:   { heli: 100, thel: 100, jet: 54, bomb: 96, nav: 66, torp: 102 },
    nav:   { heli: 95, thel: 100, jet: 42, bomb: 78, nav: 54, torp: 96 },
    torp:  { boat: 96, cru: 62, bat: 74, car: 80 },
    bomb:  { inf: 108, at: 106, spz: 102, apc: 102, art: 102, tank: 98, aa: 88, htank: 88, boat: 92, cru: 74, bat: 70, car: 76 },
    cru:   { sub: 88, boat: 48, cru: 30, bat: 8, car: 24 },
    sub:   { boat: 94, cru: 26, sub: 52, bat: 64, car: 80 },
    bat:   { inf: 90, at: 86, spz: 88, apc: 80, art: 80, tank: 76, aa: 82, htank: 52, boat: 92, cru: 88, bat: 48, car: 62 },
  };
  // Maschinenwaffe (unbegrenzt)
  const GUN = {
    inf:   { inf: 55, at: 46, spz: 14, apc: 14, art: 16, tank: 6, aa: 6, htank: 2, heli: 8, thel: 30 },
    at:    { inf: 62, at: 54, spz: 18, apc: 18, art: 20, tank: 7, aa: 7, htank: 2, heli: 10, thel: 32 },
    spz:   { inf: 72, at: 66, spz: 36, apc: 44, art: 44, tank: 7, aa: 6, htank: 2, heli: 12, thel: 35 },
    tank:  { inf: 74, at: 68, spz: 40, apc: 44, art: 45, tank: 7, aa: 6, htank: 2, heli: 11, thel: 38 },
    htank: { inf: 98, at: 92, spz: 62, apc: 60, art: 62, tank: 10, aa: 12, htank: 3, heli: 22, thel: 50 },
    heli:  { inf: 72, at: 68, spz: 28, apc: 22, art: 26, tank: 6, aa: 5, htank: 2, heli: 62, thel: 85 },
    cru:   { heli: 105, thel: 112, jet: 55, bomb: 66, nav: 62, torp: 82 },
    car:   { heli: 70, thel: 85, jet: 36, bomb: 44, nav: 42, torp: 56 },
    torp:  { inf: 40, at: 36, spz: 22, apc: 22, art: 24, tank: 8, aa: 6, htank: 3 },
    ente:  { inf: 48, at: 42, spz: 20, apc: 20, art: 22, tank: 9, aa: 9, htank: 4, heli: 8, thel: 20 },
  };
  // --- Spielmodi --- s.mode steht nur im Stand, wenn es nicht „Klassisch“ ist. map: eigene Karte, die es nur in diesem Modus gibt
  const MODES = {
    klassik: { name: 'Klassisch', note: 'Bauen, erobern, gewinnen' },
    armee:   { name: 'Letztes Aufgebot', note: 'Beide starten mit fertiger Armee, niemand darf bauen', rule: 'Kein Nachschub! Nach Runde 25 gewinnt die stärkere Armee.', limit: 25, map: 'feld' },
    ente:    { name: 'Entenjagd', note: 'Beschütze deine riesige Gummiente. Ist sie weg, hast du verloren', rule: 'Beschütze deine Ente und schnapp dir die andere!', map: 'teich' },
    tuete:   { name: 'Wundertüte', note: 'Werke liefern Überraschungen: vielleicht ein Bomber, vielleicht nur Fußvolk', rule: 'Infanterie gibt es normal, alles andere nur als Überraschung.' },
    ueber:   { name: 'Überläufer', note: 'Besiegte Einheiten stehen wieder auf und kämpfen für den Sieger', rule: 'Wer besiegt wird, wechselt mit 40 % Stärke die Seite, aber nur einmal.' },
    kaffee:  { name: 'Kaffeerausch', note: 'Alle fahren 3 Felder weiter, mehr Geld. Jede 4. Runde kommt der Kater', rule: 'Alle sind drei Felder schneller, bis der Kater kommt.' },
  };
  // Wundertüte: fester Preis je Werk, Inhalt nach Gewicht
  const BAGS = {
    land: { cost: 450, of: { inf: 14, at: 16, spz: 18, apc: 6, art: 14, aa: 10, tank: 15, htank: 7 } },
    air:  { cost: 1000, of: { thel: 14, heli: 42, jet: 24, bomb: 20 } },
    sea:  { cost: 1350, of: { boat: 20, cru: 32, sub: 24, bat: 14, car: 10 } },
  };
  // Kaffeerausch: Zuschlag auf die Bewegung in dieser Runde
  const buzz = s => s.mode !== 'kaffee' ? 0 : s.round % 4 ? 3 : -1;
  // cost: [foot, wheel, tread, air, ship, lander], 0 = unpassierbar
  const KINDS = ['foot', 'wheel', 'tread', 'air', 'ship', 'lander'];
  const TILES = {
    '.': { name: 'Ebene',       cover: 10, cost: [1, 2, 1, 1, 0, 0] },
    't': { name: 'Wald',        cover: 25, cost: [1, 3, 2, 1, 0, 0] },
    'm': { name: 'Gebirge',     cover: 42, cost: [2, 0, 0, 1, 0, 0] },
    'r': { name: 'Fluss',       cover: 0,  cost: [2, 0, 0, 1, 0, 0] },
    '#': { name: 'Straße',      cover: 0,  cost: [1, 1, 1, 1, 0, 0] },
    '=': { name: 'Brücke',      cover: 0,  cost: [1, 1, 1, 1, 0, 0] },
    '~': { name: 'Meer',        cover: 0,  cost: [0, 0, 0, 1, 1, 1] },
    'o': { name: 'Riff',        cover: 20, cost: [0, 0, 0, 1, 2, 2] },
    'b': { name: 'Strand',      cover: 0,  cost: [1, 2, 1, 1, 0, 1] },
    'C': { name: 'Stadt',       cover: 30, cost: [1, 1, 1, 1, 0, 0], building: true, serves: 'land' },
    'F': { name: 'Fabrik',      cover: 30, cost: [1, 1, 1, 1, 0, 0], building: true, serves: 'land', builds: 'land' },
    'A': { name: 'Flugplatz',   cover: 30, cost: [1, 1, 1, 1, 0, 0], building: true, serves: 'air',  builds: 'air' },
    'H': { name: 'Hafen',       cover: 30, cost: [1, 1, 1, 1, 1, 1], building: true, serves: 'sea',  builds: 'sea' },
    'Q': { name: 'Hauptquartier', cover: 40, cost: [1, 1, 1, 1, 0, 0], building: true, serves: 'land' },
  };
  // Karten: obere Hälfte, die untere ist um 180° gedreht. own: Startbesitz von Seite 0.
  // Frühere kleine Karten: stehen nicht mehr im Menü. Sie bleiben nur für angefangene Partien und die Regeltests.
  const OLD = [
    { id: 'tal', name: 'Flusstal', note: 'Land und Luft, schnelle Partie', sea: 0, bonus: 0, own: [[1, 1], [3, 1], [3, 3], [4, 0], [1, 3]],
      units: [['inf', 2, 2], ['inf', 4, 2], ['tank', 5, 3]], top: [
      'mtt.C..tm..t.C..tm',
      'tQ#F#..t....t.#C.t',
      '..#############t..',
      '.C#A.t.m...#rr=rrr',
      '..#.....t.r=r.#..C',
      't.###C#.rrr#..#.t.'] },
    { id: 'bucht', name: 'Eiserne Bucht', note: 'Zwei Landwege und umkämpfte See', sea: 0.7, bonus: 0, own: [[0, 4], [3, 3], [4, 6], [3, 5], [4, 4], [1, 2], [1, 6]],
      units: [['inf', 3, 2], ['inf', 2, 7], ['tank', 2, 4], ['boat', 6, 4]], top: [
      'mt..t.C..tm...t..C.tmm',
      't.##################.t',
      '.C#..tbb~~..t.bb.t.#C.',
      '..#F.b~~~~~bb~~~~b.#..',
      'Q.#.H~~~o~~~~~~o~~b#.t',
      '..#A.b~~~~bCb~~~~b.#C.',
      'tC#.F~~~o~b.tb~~~~~#..'] },
    { id: 'inseln', name: 'Sechs Inseln', note: 'Flotte, Luftwaffe und Landungen entscheiden', sea: 1, bonus: 0, own: [[1, 2], [3, 2], [5, 3], [3, 4], [2, 1], [1, 4], [2, 5]],
      units: [['inf', 3, 3], ['inf', 4, 4], ['thel', 4, 2], ['cru', 6, 3]], top: [
      '~~~~~~~~~~~~~~~~~~~~~~',
      '~tC.b~~~~o~~~btCb~~~~~',
      '~Q#F.b~~~~~~~b.C.b~~~~',
      '~.###H~~~~~~~~bmb~~o~~',
      '~CtA#b~~o~~~~~~~~~~~~~',
      '~.C##b~~~~~bb~~~~~~~~~',
      '~mb.b~~~~~bCmb~~~~~o~~'] },
    { id: 'pass', name: 'Adlerpass', note: 'Zäher Stellungskampf um drei Wege durchs Gebirge', sea: 0, bonus: 0, own: [[1, 3], [3, 3], [4, 6], [4, 4], [1, 5], [2, 1]],
      units: [['inf', 2, 4], ['inf', 3, 5], ['tank', 3, 7], ['spz', 3, 6]], top: [
      'mtt..C..t.mmmmmt..C..ttm',
      't.C#####..tmmmt..#####.t',
      '..#t...###########..t#C.',
      '.Q#F.t..t.mmmm.t..m..#..',
      '..##A..C..tmmt...C...#t.',
      '.C.#..t...tmmt..t....#..',
      't..#F...m......m..t..#C.',
      '..t#############..t.##.t'] },
    { id: 'stadt', name: 'Kreuzstadt', note: 'Straßenkampf, viel Geld und vier Brücken', sea: 0, bonus: 0, own: [[1, 1], [2, 2], [2, 4], [4, 3], [1, 0], [1, 3], [1, 5]],
      units: [['inf', 3, 2], ['inf', 3, 5], ['tank', 4, 4], ['spz', 4, 1]], top: [
      'tC.#.C..t#C..C#..C.t#.Ct',
      '.Q#####################.',
      '..F#..C..#.tt.#.....#C..',
      '.C.#A....#....#.t...#.t.',
      't.F##################.C.',
      '.C.#.tC..#..A.#t.C..#..t',
      '...#..t..#....#..t..#.C.',
      'rrr=rrrrr=rrrr=rrrrr=rrr'] },
    { id: 'delta', name: 'Flussdelta', note: 'Front von Nord nach Süd, wenige Brücken', sea: 0, bonus: 0, own: [[11, 1], [8, 2], [14, 2], [16, 0], [8, 0], [19, 0], [11, 3]],
      units: [['inf', 9, 3], ['inf', 13, 3], ['tank', 11, 4], ['spz', 11, 5]], top: [
      'm.C..t..C....t..A..C..tm',
      't..########Q#######.C.mt',
      '.C.#..t.F#...#F..t#..t..',
      '...#..m..#.C.#..m.#..t..',
      't..#.t...#####..t.##C..t',
      'rrr=rrr..t.#..rrrr=rrrrr',
      '.C.#.trrr..#..r.C.#..C..',
      '..t#####=####rrr..#.t...'] },
    { id: 'atoll', name: 'Ringatoll', note: 'Ringstraße außen, Seeschlacht in der Lagune', sea: 0.6, bonus: 0, own: [[1, 6], [5, 4], [4, 7], [4, 5], [5, 6], [2, 4], [2, 7]],
      units: [['inf', 3, 5], ['inf', 3, 7], ['tank', 4, 4], ['boat', 6, 6]], top: [
      '~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~o~~bb.C.t~~~.bC.bb~~~~',
      '~~~b.######===#####.b~~~',
      '~~b.##t.m.b~~~bm.t#C..~~',
      '~bC##F.bb~~~~~~~bb##.tb~',
      '~.t#A.b~~~o~~~~~~b.#..b~',
      '~Q##.H~~~~~bb~~o~~b#C.~~',
      '~.C#Fb~~~~bCtb~~~~b#.tb~'] },
    { id: 'festung', name: 'Festungsinsel', note: 'Zwei Dämme zur Insel mit neutralen Fabriken', sea: 0.6, bonus: 0, own: [[1, 2], [3, 2], [3, 6], [3, 4], [4, 3], [3, 0], [0, 4], [1, 7]],
      units: [['inf', 2, 3], ['inf', 2, 6], ['tank', 4, 5], ['cru', 5, 3]], top: [
      'mt.C.tb~~~~~~~~~~~~~bt..tm',
      't.##..b~~o~~~~~~~~o~b.C..t',
      '.Q#F.b~~~~~bbbb~~~~~b.##.C',
      '..##H~~~~~bmttmb~~~~~b.#..',
      'C.#A.b~~~bm.C..mb~~~~t.#C.',
      '..####===####F##.b~~~b.#..',
      't.#F.b~~b.#tC.m#.b~~~b.#C.',
      '.C#.H~~~bt#.A..##b~~~b.#t.'] },
    { id: 'fronten', name: 'Drei Fronten', note: 'Landbrücke, zwei Meere, Felsinseln nur aus der Luft', sea: 0.7, bonus: 0, own: [[0, 7], [2, 6], [3, 9], [4, 6], [4, 4], [3, 11], [2, 5], [1, 6]],
      units: [['inf', 3, 5], ['inf', 3, 8], ['tank', 5, 7], ['thel', 4, 7], ['boat', 5, 4]], top: [
      '~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~o~~~~~~mCCm~~~~~~bb~~~~~',
      '~~~~~~~~~CAtC~~o~~bCCb~~~~',
      '~~~~~~~~~~mm~~~~~~~bb~~~~~',
      'bb..H~~~~~~~~~~~~~~~~~H..b',
      't.C##.bbt.mm..t..bb.t#C.t.',
      '.CF#A..t..C..m..t.C..#F.t.',
      'Q.####################.m.C'] },
    { id: 'nordmeer', name: 'Nordmeer', note: 'Landung auf der Hauptinsel, Felsen für Hubschrauber', sea: 1, bonus: 0, own: [[1, 3], [2, 3], [2, 5], [4, 3], [4, 4], [2, 2], [2, 4]],
      units: [['inf', 3, 2], ['inf', 3, 6], ['tank', 3, 4], ['thel', 3, 5], ['boat', 5, 3]], top: [
      '~~~~~~~~~~~~~~~~~mCm~~~~',
      '~bb.t~~~~o~~~~~~~CACm~~~',
      '~.C#.b~~~~~~~~~~~mCt~~~~',
      '~QF#H~~~~~~bb.b~~~~~~~o~',
      '~.C#Ab~~~bt.C.mb~~~~~~~~',
      '~tF#.b~~b.##F#.tb~~~o~~~',
      '~.C#b~~~b.#.C.#.b~~~~~~~',
      '~bb.~~o~bC##.###b~~~~mm~'] },
    { id: 'vulkan', name: 'Vulkanbucht', note: 'Ringstraße, Strandinseln per Schiff, Vulkane per Luft', sea: 0.7, bonus: 0, own: [[1, 2], [3, 3], [3, 5], [3, 4], [5, 4], [2, 1], [1, 4], [1, 6]],
      units: [['inf', 2, 3], ['inf', 2, 6], ['tank', 2, 4], ['thel', 4, 4], ['boat', 6, 4]], top: [
      'mt..C..t..C.....t..C..t.tm',
      't.C###################C.t.',
      '.Q#..bb~~~~~~~~~~~~bb#..C.',
      '..#F.b~~o~~~~~~~~~o~b#.t..',
      '.C#A.H~~~bCb~~~mm~~~b#C...',
      't.#F.b~~~bCb~~mCCm~~~#.m..',
      '.C#..b~~~~b~~~tCAm~~b#.C.t',
      '..###.b~~~~~~mCtm~~~b#..t.'] },
  ];
  const MAPS = [
    { id: 'wueste', name: 'Wüstensturm', note: 'Riesige Sandfläche, gekämpft wird um die Oasen', sea: 0, bonus: -300, own: [[2, 3], [5, 4], [3, 7], [7, 6], [3, 2], [6, 2], [8, 4], [5, 7]],
      units: [['inf', 4, 6], ['inf', 6, 5], ['tank', 7, 5], ['spz', 8, 5], ['spz', 4, 8]], top: [
      'mmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmm',
      'mt.....t..bbbbmbbb..bb..bbbbbbbbbbbm',
      'm..C..C..tbbbbbbbbCbbbbbbbbbmm..bbbm',
      'm.Q.......bbC..tbbbbbbbbbbbbbb..bbbm',
      'm....F..C.b..rr..bmmbbC..CbbbbCbbbbm',
      'mt..#######..rrC.bbmb..rr#######bbbm',
      'm...#..A..#bC...bmbbbC.rr#C...t#bm.m',
      'm..F#C....#bbbbbbbbbbbt.C#.Crr.#Cb.m',
      'mbbb#bbbbb################..rr.Cbbbm',
      'mbbb#bbbbbbbbbAbb..rr..bbbbt..C#bbbm',
      'mmmb#bbbbmbbbbt..t.rr.Cbbmmbbbb#bbbm'] },
    { id: 'laender', name: 'Vier Länder', note: 'Meereskreuz und Brücken, zwei freie Länder zu erobern', sea: 0.6, bonus: -300, own: [[2, 3], [5, 3], [5, 6], [8, 6], [12, 8], [3, 6], [7, 3], [9, 3]],
      units: [['inf', 4, 4], ['inf', 6, 6], ['tank', 7, 4], ['spz', 8, 4], ['boat', 12, 9]], top: [
      'mm..t....t..tmb~~~~b.m...mt.....mm',
      'm.......tm..t.b~~~~bm..t.......mtm',
      '..t.m....tt.C..~~~~.t...C...t..ttt',
      '..Qt.F.C.C....b~~~~b.C.t.t..tA....',
      '...############====############...',
      '..mt..#...t#C.b~~~~tt.#.Ft.#...C.t',
      'm..C.F#.A..#.tH~~~~b.C#...t#C.tt..',
      '.t....######..b~~~~.b.#m.mC#..m.t.',
      '..C...#.t.t.H~~~~~~~~H.t.t.#.t.C..',
      'bbbm.b#.m..b~~~~~~~~~~..b..#.b.b.b',
      '~~~~~~=~~~~~~~~~b.~~~~~~~~~=~~~~~~',
      '~~~~~~=~~~~~~~~bC.b~~~~~~~~=~~~~~~'] },
    { id: 'perlen', name: 'Perlenkette', note: 'Panzer rollen über lange Brücken von Insel zu Insel', sea: 0.7, bonus: 250, own: [[3, 5], [4, 4], [6, 7], [4, 8], [9, 6], [3, 7], [6, 3], [7, 4]],
      units: [['inf', 5, 4], ['inf', 5, 7], ['tank', 6, 5], ['spz', 7, 5], ['cru', 10, 7]], top: [
      '~~~~~~~~~~~~~o~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~o~~o~~~~~~~~~~~',
      '~~~~bbb~~~~~~~bbHbb~~~o~~~mbbbbb~~~~',
      '~~b.t.Cbb~~~~bCm.ttb~~~~~bC...t.bb~~',
      '~bm.F.tCtb~~~b.C.tCb~~~~~btCtC..Cb~~',
      '~b.Q.#####===#######~~~~~b.t###...H~',
      '~bt..#t.tH~~~~bb.#.~~~o~~~bbtb#Cb.~~',
      '~b.C.#F..b~~~~~~~=~~~~~~~~~~~~#b~~~~',
      '~..tA#.C.b~~~~~~~=~~~~~~~~~~~~=~~~~~',
      '~~.bt#tbb~~~~~~b.#Cbb~~~~~~~~~=~~~~~',
      '~~~~b#.~~~~~~~btA#t.C.~~~~o~~~=~~o~~'] },
    { id: 'seen', name: 'Seenplatte', note: 'Viele Seen, dazwischen schmale Stege und Engstellen', sea: 0, bonus: 0, own: [[2, 2], [5, 3], [3, 6], [5, 6], [2, 4], [6, 1], [3, 8]],
      units: [['inf', 4, 4], ['inf', 6, 4], ['tank', 4, 7], ['spz', 7, 4], ['spz', 5, 8]], top: [
      'mt..m.t..tt.mtrrrr.mt..t...tt.mm',
      '.....tC.tC.t..rrrr...t.ttt..tm..',
      't.Q....###==##########trr.#t..m.',
      'ttt.#F.#.rrrr.#mtCt..#.rrr#...mm',
      '..C.#.t#mrrrrC#mtrr.C#.rrr#C..t.',
      '..t.#..#trrrrt#.rrrr.#trr.#....t',
      '..tF#A.#C.rrC.#trrrr.#C.tC#trr..',
      'm...#.t#mtt...###==########trr.t',
      '.t.C###########..#Ct..t...#rrrr.',
      '.....#t.Ctrrr.#mA#tCrrrrr.#CrrCt',
      'trrrt#.ttrrrrr#..#.rrrrrr.#mrr.t',
      '.rrrr#t..rrrrr#..#rrrrrt..#.rrr.'] },
    { id: 'kanal', name: 'Kanalzone', note: 'Schiffskanal teilt das Land, zwei Brücken weit außen', sea: 0.5, bonus: -150, own: [[2, 6], [4, 5], [6, 8], [4, 8], [11, 7], [3, 7], [4, 3], [7, 5]],
      units: [['inf', 5, 7], ['inf', 6, 6], ['tank', 7, 6], ['spz', 5, 4], ['boat', 12, 8]], top: [
      'mm.....t..mmtb~~~~..............',
      'm.......C...Cb~~~~....t..tt.t...',
      '...###########====###########C..',
      '.t..C#....#..b~~~~b.#.C..t#.....',
      '.t.tm#..mm#.tC~~~~b.#...t.#..tmm',
      '..t.F#.Ctm#tt.~~~~..#...Cm#....m',
      '..Q########...~~~~H########..Ct.',
      '...C.#.t...H~~~~~~~bb.mm.t#....t',
      't..tA#F..tb~~~~~~~~~~b.m..#..t..',
      '.....#.tt.C~~~~Cb~~~~b..mt#...C.'] },
    { id: 'sicheln', name: 'Zwillingssicheln', note: 'Zwei Halbinseln umschließen eine Binnensee', sea: 0.7, bonus: 0, own: [[2, 9], [4, 7], [6, 5], [2, 11], [5, 9], [4, 5], [4, 12]],
      units: [['inf', 3, 9], ['inf', 5, 6], ['tank', 5, 5], ['cru', 6, 9]], top: [
      '~~~~~~~~~~~~~~~~~~~~~~~o~~~~~~~~',
      '~~~~~~~bbbbbbbbbb~~~~~~~~~~~~~~~',
      '~~~~~mb....C.tt.C#b~~~~~~~~~o~~~',
      '~~~b...tC...tC.C.#b~~~~~~~~~o~o~',
      '~~~b.#############=====###b~~~~~',
      '~~..C#F.bH.b..bbbb~~~~~~b#b~~~~~',
      '~b.mt#.b~~~~~~~~~~~~~o~~t#Cbb~~~',
      '~bm.F#.b~~~~~~~~~~~~~~~~C#t.b~~~',
      '~b.###b~~~~~~~~~~~~~~~~~b####b~~',
      '~bQ#.H~~~~~~~~~bb~~~~~~~~~~C#.b~',
      '~b.#b~~~~~~~~~ACCb~~~o~~~~~b#Ab~'] },
    { id: 'krater', name: 'Kraterkessel', note: 'Vier Tore führen in den Krater mit neutralen Fabriken', sea: 0, bonus: 0, own: [[2, 2], [5, 2], [2, 6], [6, 5], [4, 5], [2, 4], [8, 2]],
      units: [['inf', 3, 4], ['inf', 6, 3], ['tank', 4, 3], ['spz', 3, 6]], top: [
      't..m.........t......m......mm.',
      't.........t.t..t.m....C.......',
      '..Q..F..C.m..C....C.....t...m.',
      't..####################C##...m',
      '..C#......#mmmmmmmmmt..t.##tt.',
      '.t.#C.A.tm#mt.....mmmt..t.#.t.',
      '..F#m.t.mm#..C.C..m.mm..Ct#C.t',
      'm..#.t.tm.##########.mmtt.#...',
      'm..#..ttmt#C......t#.mmt..#.t.',
      '.C.#..mm.t#.F.rr.A.#C.mm.C#..t',
      '...########..rrrr..#mtmmt.#...'] },
    { id: 'ozean', name: 'Weites Blau', note: 'Trägerschlacht auf hoher See, Inseln als Trittsteine', sea: 1, bonus: -200, own: [[1, 9], [2, 7], [4, 13], [4, 10], [6, 9], [2, 11], [4, 7], [6, 12]],
      units: [['inf', 3, 8], ['inf', 3, 11], ['thel', 5, 10], ['boat', 7, 9], ['cru', 8, 11]], top: [
      '..b~~~~~~~~~~~~~~~~~~~~~~~~~~~~~tt',
      '..mbbb~~~~~~~~~~~~~~~~~~~~~~~~~.t.',
      '...#.t~o~~~~~~~~~o~~~bbm~~~~b.#...',
      '...#.b~~~~bbCbm~~~~~b.C.b~~~b.#...',
      'm.C#.b~~o~bCttH~~~~~..m..~~~b.#C..',
      '.t.#t.~~~~bbb.b~~~~~H.tCb~~~bC#..m',
      'm.t#..b~~~~~~~~~~~~~b.Cbt~~~b.#...',
      '..F#Cb~~~~~~~~~~~~~~~~~~~~~~b.#mt.',
      '.t.#.b~~~~~~~~~~~~~~~~o~~~~btF#..m',
      '.Q####H~~~~~~~~tbCb~~~~~~~~H###...',
      't..#A~~~~~~o~~bAt.Cb~~~~~~~~b.#C..'] },
    { id: 'canyon', name: 'Canyonlabyrinth', note: 'Enge Schluchten, über die Berge nur zu Fuß oder per Luft', sea: 0, bonus: 200, own: [[2, 2], [5, 2], [3, 5], [6, 5], [2, 4], [5, 4], [7, 2]],
      units: [['inf', 4, 5], ['inf', 6, 3], ['tank', 5, 3], ['spz', 4, 4]], top: [
      'mmmmmmmmmmmmmmmmmmmmmmmmmmmmmm',
      'mt......mmmmmmmmmm.....t.trr.m',
      'm.Q..F.Ct.....tmmm.########..m',
      'm...##########.mmm.#mmm.C#.C.m',
      'm.C.#C..mmmm.#.mmm.#.....#C.tm',
      'm..F#.A.mmmmC#....C#t....#.t.m',
      'mt..#..tmmmm.#.....#.mmmm#.mmm',
      'mmm.#mmmmmmm.###C###Cmmmm#.mmm',
      'mmm.#mmmmmmmmm#mmmm#.mmmm#Cmmm',
      'mmm.#....C.mmt#.Cmm#.mmmm#.mmm',
      'mmm.##C####mmA##.mm#.mmmm#.mmm'] },
    { id: 'dschungel', name: 'Dschungelfluss', note: 'Dichter Wald, gewundener Strom, spannend mit Nebel', sea: 0, bonus: -650, own: [[13, 1], [11, 4], [16, 4], [14, 5], [10, 2], [17, 2], [12, 6]],
      units: [['inf', 12, 3], ['inf', 15, 3], ['spz', 14, 3], ['tank', 13, 4]], top: [
      'mmttttt.tmtt.t.ttt...t.tttmm',
      'tttttt.ttttttQ..ttt.tttt.t.t',
      'tt.tC.t..mCttttt.C.t.t.Ctmtt',
      '.t.t####################.ttt',
      'tC.mtt#ttt.F.#.tF..t.#...t..',
      '..t.tt#Ctt...#A....mt#t..C..',
      '......#t.Cm.C#t.t.tmt#Cttt..',
      't.At..####t..######tt#t.C..t',
      'tmtt..#rrrrr.#.m..C.m#tt..mr',
      'mttCtr=rrrrrr#.......#tt.rrr',
      '.tt.rr=ttt.rr=tttt.Ct#ttrrrt',
      '.t.rrr#tttC.r==ttt...#trrrtt'] },
    { id: 'steppe', name: 'Weite Steppe', note: 'Offenes Land, drei Achsen, schnelle Panzerschlacht', sea: 0, bonus: 150, own: [[1, 5], [4, 4], [4, 7], [2, 7], [2, 3], [2, 5], [1, 8]],
      units: [['inf', 5, 5], ['inf', 5, 8], ['inf', 5, 2], ['spz', 6, 5]], top: [
      't....t....t......t......m...t.',
      '.t.....C..m..C.t.m.C..t......m',
      '...########################C..',
      't.C#..t..t..#.t..C..#...C.....',
      '...#F...mm..#t..C...#A......t.',
      '.QC##########...#####.mt......',
      '...#.t..C.t.#Ct....t#t.....C..',
      'm.A#F..m..tt#t..t.C.######....',
      '.C.#############.t....C..#t.mt',
      't.....t..C.t..##..t....t.#....'] },
    { id: 'archipel', name: 'Großes Archipel', note: 'Elf Inseln, neutrale Häfen und Flugplätze', sea: 1, bonus: 0, own: [[2, 3], [3, 2], [3, 5], [5, 5], [7, 4], [5, 2], [2, 5], [4, 7]],
      units: [['inf', 3, 4], ['inf', 5, 4], ['tank', 4, 3], ['thel', 6, 5], ['boat', 8, 4]], top: [
      '~~~~~~~~~~~~t..mb~~~~~~~~~~~~~~~',
      '~~bbbtb~~~~b.C..b~~~~mtm~~~bCmb~',
      '~btF#Ctb~o~b###H~~~~mCmm~~b.#.t~',
      '~mQ.#..b~~~bCbtb~~~~tCAm~~bC#Fb~',
      '~b#####H~~~~~~~~~~~~mmm~~~bt#Cb~',
      '~bCF#A.b~~o~~o~~~~o~~~~~~~bbbb~~',
      '~bt.#..b~~~~~~~~~~~~~~~~o~~~~~~~',
      '~~bmCbb~~~~~~bbbmb~~~~~~~~~~~~~~',
      '~~~~~~~~~o~~bC#AC.tb~o~~btCb~~o~',
      '~~~bCb~~~~~~t.####.b~~~~bC.b~~~~'] },
    { id: 'fjord', name: 'Fjordland', note: 'Enge Bergstraßen, tiefe Fjorde, Schiffe schießen weit ins Land', sea: 0.6, bonus: 1500, own: [[3, 4], [5, 4], [5, 6], [3, 6], [8, 5], [3, 3], [6, 4], [3, 8]],
      units: [['inf', 4, 6], ['inf', 4, 3], ['tank', 7, 6], ['cru', 9, 4]], top: [
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~o~~~~~~~~~o~~~~~~~~~',
      '~~~bbtbbb~~~#######~~~bCbtb~~~',
      '~~bC#.t.m~~~#mmmmm#~~~bmmm.b~~',
      '~~bQ#FC.b~~~#mmCmm#~~~HmmmCb~~',
      '~~b.####H~~~#mmmmm#~~~#####b~o',
      'o~bA#Ft#b~~~#C...C#~~~bC#A.b~~',
      '~~b.#..###~b#tm.Ft#~~~t.#.mb~~',
      '~~bC#mmmt##########b~b..#C.b~~',
      '~~t.#mmmC.t.mC.Ctm#.t.m.#.tb~~',
      '~~bm#C.t...##############.tb~~'] },
    { id: 'metropole', name: 'Metropole', note: 'Großstadt im Flussring: Häuserkampf um die Mitte', sea: 0, bonus: 0, own: [[1, 1], [2, 3], [4, 1], [4, 3], [2, 1], [1, 3], [5, 1]],
      units: [['inf', 3, 3], ['inf', 5, 2], ['tank', 4, 2], ['spz', 3, 4]], top: [
      't..........................m',
      '.QC.FC..C.t...C..t..t..C...t',
      '...######################F..',
      '.CF#A..t.t..C#..t...C.m.#.A.',
      '...#..tm..m..#t..mt.mt.C#...',
      't..#.mm.rrrrr=rrrrrr.m..#C.m',
      '.t.#C..tr.########.r..t.#.t.',
      'm..#..C.rt#CC#FCC#.rt...#...',
      '..C#####=##########=#####.C.',
      'm..#.t..r.#CC#CCA#tr.C..#..t',
      '.t.#..t.r.########.r..t.#...'] },
  ];
  // Kommandeure. atk/def in Prozentpunkten je Einheit, passiv und bei aktiver Fähigkeit.
  const track = U => U.kind === 'tread' || U.kind === 'wheel';
  const COS = {
    brandt: { name: 'Major Ida Brandt',     need: 1700, title: 'Stoßkeil',        info: 'Fahrzeuge: +10 % Angriff', power: 'Fahrzeuge: +1 Bewegung, +30 % Angriff',
      atk: (U, on) => track(U) ? (on ? 30 : 10) : 0, move: (U, on) => on && track(U) ? 1 : 0 },
    voss:   { name: 'Admiral Henrik Voss',  need: 1700, title: 'Sturmflut',       info: 'Schiffe: +15 % Angriff', power: 'Schiffe: +2 Bewegung, +35 % Angriff, 20 % Reparatur',
      atk: (U, on) => U.cls === 'sea' ? (on ? 35 : 15) : 0, move: (U, on) => on && U.cls === 'sea' ? 2 : 0, heal: U => U.cls === 'sea' ? 20 : 0 },
    kade:   { name: 'Oberst Samira Kade',   need: 1700, title: 'Luftherrschaft',  info: 'Luft: +10 % Angriff und Schutz', power: 'Luft: +2 Bewegung, +30 % Angriff, +20 % Schutz',
      atk: (U, on) => U.cls === 'air' ? (on ? 30 : 10) : 0, def: (U, on) => U.cls === 'air' ? (on ? 20 : 10) : 0, move: (U, on) => on && U.cls === 'air' ? 2 : 0 },
    falk:   { name: 'General Otto Falk',    need: 1900, title: 'Nachschubwelle',  info: 'Reparaturen kostenlos', power: 'Alle: 25 % Reparatur, volle Vorräte, +10 % Schutz',
      def: (U, on) => on ? 10 : 0, heal: () => 25, refill: true, freeRepair: true },
  };
  const CAPTURE = 150, CAPTURE_HQ = 250, MAX_UNITS = 36, CITY_INCOME = 100;

  // --- Karte (unveränderlich, gemeinsam genutzt) ---
  // Karten einzelner Spielmodi, stehen nur dort zur Auswahl. army: die Einheiten sind schon die fertige Armee
  const SPECIAL = [
    { id: 'feld', name: 'Großes Schlachtfeld', note: 'Zwei fertige Heere, ein Fluss, keine einzige Fabrik', sea: 0, bonus: 0, army: true, own: [[2, 9], [2, 5], [2, 14], [1, 7], [1, 11], [4, 2], [4, 17]],
      units: [['htank', 9, 9], ['tank', 9, 7], ['tank', 9, 8], ['tank', 9, 10], ['tank', 9, 11], ['spz', 9, 4], ['spz', 8, 15], ['aa', 7, 8], ['aa', 7, 11], ['art', 6, 7], ['art', 6, 9], ['art', 6, 12], ['inf', 8, 6], ['inf', 8, 9], ['inf', 8, 12], ['inf', 7, 5], ['inf', 7, 13], ['at', 8, 8], ['at', 8, 10], ['heli', 5, 6], ['heli', 5, 13], ['jet', 4, 7], ['bomb', 4, 12]], top: [
      'm..........t....rr..t...........mm',
      '.........mm.t.Crrt..mm..t.C.......',
      't...C...t......rt...C..t.....C....',
      '.t.....m...###==#####t#....t......',
      '...........#ttrr.....m#......t....',
      '..A.......C#.trr.t..tm#tC......A..',
      '...........#tmtr..tC.t#t.....t....',
      '.C.........#.mmr..tt.t#t......t...',
      '..........t#..trr...C.#.........C.',
      '..Q#############==....#....t......'] },
    { id: 'teich', name: 'Ententeich', note: 'Großer See mit Inseln, ideal zum Planschen und Entführen', sea: 0.5, bonus: 0, own: [[2, 2], [5, 2], [2, 6], [8, 2], [7, 7], [2, 4], [6, 4], [3, 8]],
      units: [['inf', 3, 3], ['inf', 4, 5], ['tank', 7, 3], ['spz', 5, 3], ['boat', 8, 7]], top: [
      'mm.......t.t..t..m.t..t.......mm',
      'mt.t...tt.t..mmt....mt.t.tm...tm',
      '..Qt.Ft.A..C...A.t.C...Ct.t..C..',
      '.t.t########################....',
      'm.C.#.C..t..bb~~~~m.b..C...C....',
      '.t.t#....bt~~~~o~~~~~.t..t.#.t..',
      '..F.#...t~~~~~~~~~~~~~~...m#tC..',
      '....#.tH~~~~~~~o~bC~~~~~.t.#C.t.',
      'm..C#t.~~~.Cbb~~~tm~~~~~~.C#.tt.',
      'mm..#tt~~~bbt.~o~~~~~o~~~b.#..C.',
      '....#tt~~~~~~~~oo~o~~~~~~b.#.C..'] },
  ];
  const cache = {};
  function getMap(id) {
    if (cache[id]) return cache[id];
    const d = [...MAPS, ...SPECIAL, ...OLD].find(m => m.id === id), rev = r => [...r].reverse().join('');
    const rows = [...d.top, ...d.top.slice().reverse().map(rev)], w = rows[0].length, h = rows.length, n = w * h;
    const t = rows.join('').split(''), cost = {}, nb = [];
    KINDS.forEach((k, j) => { cost[k] = Uint8Array.from(t, c => TILES[c].cost[j]); });
    cost.duck = Uint8Array.from(t, c => c === 'm' ? 0 : c === 't' || c === 'o' ? 2 : 1); // Enten können fast überall hin
    for (let i = 0; i < n; i++) {
      const x = i % w, y = (i / w) | 0, a = [];
      if (x + 1 < w) a.push(i + 1); if (x) a.push(i - 1); if (y + 1 < h) a.push(i + w); if (y) a.push(i - w);
      nb.push(a);
    }
    const buildings = t.map((c, i) => i).filter(i => TILES[t[i]].building);
    return cache[id] = { ...d, rows, w, h, n, t, cost, nb, buildings, cover: Uint8Array.from(t, c => TILES[c].cover), fields: new Map() };
  }
  const capNeed = (m, i) => m.t[i] === 'Q' ? CAPTURE_HQ : CAPTURE; // zwei bzw. drei Züge mit voller Stärke
  const dist = (m, a, b) => Math.abs(a % m.w - b % m.w) + Math.abs(((a / m.w) | 0) - ((b / m.w) | 0));

  // --- Wetter: für beide gleich, wechselt nur zu Rundenbeginn, alle zwei Runden neu ausgelost ---
  const SKIES = {
    sun:   { name: 'Sonne',  info: 'Keine Einschränkung' },
    rain:  { name: 'Regen',  info: 'Fahrzeuge kommen abseits der Straßen langsamer voran, Sicht −1', mud: 1, see: 1 },
    snow:  { name: 'Schnee', info: 'Land- und Lufteinheiten: −1 Bewegung', land: 1, air: 1 },
    storm: { name: 'Sturm',  info: 'Schiffe und Lufteinheiten: −2 Bewegung', air: 2, sea: 2 },
  };
  function skyAt(wx, round) { // nach schlechtem Wetter kommt immer Sonne
    if (!wx) return 'sun';
    let sky = 'sun';
    for (let b = 1; b <= (round - 1) >> 1; b++) {
      let h = Math.imul(wx + b * 7919, 2654435761); h = Math.imul(h ^ h >>> 15, 2246822519); h = (h ^ h >>> 13) >>> 0;
      sky = sky !== 'sun' || h % 100 >= 70 ? 'sun' : ['rain', 'snow', 'storm'][(h >>> 8) % 3];
    }
    return sky;
  }

  // --- Nebel des Krieges ---
  // Sichtkarte: 0 verborgen, 1 gesehen, 2 direkt daneben. Wald und Riff verbergen Boden- und Seeziele bis auf ein Feld.
  function lookFrom(s, v, i, range) {
    const m = getMap(s.map), x = i % m.w, y = (i / m.w) | 0;
    for (let b = Math.max(0, y - range); b <= Math.min(m.h - 1, y + range); b++) for (let a = Math.max(0, x - range + Math.abs(b - y)); a <= Math.min(m.w - 1, x + range - Math.abs(b - y)); a++) {
      const c = Math.abs(a - x) + Math.abs(b - y) <= 1 ? 2 : 1, j = b * m.w + a; if (v[j] < c) v[j] = c;
    }
  }
  function lookUnit(s, v, u) {
    const U = UNITS[u.type], high = U.kind === 'foot' && getMap(s.map).t[u.i] === 'm' ? 2 : 0;
    if (!u.in) lookFrom(s, v, u.i, Math.max(1, U.see + high - (SKIES[s.sky || 'sun'].see || 0)));
  }
  function vision(s, p) {
    const m = getMap(s.map), v = new Uint8Array(m.n);
    for (const i of m.buildings) if (s.owner[i] === p) lookFrom(s, v, i, 2);
    for (const u of s.units) if (u.owner === p) lookUnit(s, v, u);
    return v;
  }
  const spots = (s, v, e) => v[e.i] === 2 || (v[e.i] === 1 && (UNITS[e.type].cls === 'air' || !'to'.includes(getMap(s.map).t[e.i])));
  // Sieht der Spieler am Zug diese Einheit?
  const sees = (s, e) => !s.view || e.owner === s.turn || spots(s, s.view, e);
  const known = (s, i) => { const o = s.occ[i]; return o && sees(s, o) ? o : null; };
  // Fährt eine Einheit in einen verborgenen Gegner, hält sie davor an: letztes freies Feld oder null
  function trap(s, u, to, r) {
    if (!s.view || u.owner !== s.turn) return null;
    const p = pathTo(s, u, to, r || reach(s, u)); if (!p) return null;
    let k = p.findIndex(i => s.occ[i] && s.occ[i].owner !== u.owner); if (k < 0) return null;
    for (k--; k > 0 && s.occ[p[k]]; k--);
    return p[k];
  }

  // --- Zustand ---
  function rebuild(s) {
    s.occ = Array(getMap(s.map).n).fill(null);
    for (const u of s.units) if (!u.in) s.occ[u.i] = u;
    s.view = s.fog ? s.view || vision(s, s.turn) : null;
    return s;
  }
  function addUnit(s, type, owner, i, done) {
    const U = UNITS[type], u = { id: s.nextId++, type, owner, i, hp: 100, fuel: U.fuel, ammo: U.ammo, cap: 0, done: !!done, in: 0 };
    s.units.push(u); s.occ[i] = u;
    return u;
  }
  // Letztes Aufgebot auf normalen Karten: die Armee stellt sich rund ums Hauptquartier auf, Schiffe am eigenen Hafen
  const ARMY = { land: ['inf', 'art', 'aa', 'art', 'inf', 'at', 'htank', 'tank', 'art', 'aa', 'inf', 'tank', 'at', 'tank', 'tank', 'inf', 'spz', 'spz'], air: ['heli', 'heli', 'jet', 'bomb'], sea: ['cru', 'sub', 'boat', 'bat', 'boat'] };
  function muster(s) {
    const m = getMap(s.map), mine = m.buildings.filter(i => s.owner[i] === 0), at = c => mine.find(i => m.t[i] === c);
    const near = (from, kind) => { const c = m.cost[kind], q = [from], seen = new Set(q); for (const i of q) for (const n of m.nb[i]) if (c[n] && !seen.has(n)) { seen.add(n); q.push(n); } return q; };
    s.units = []; rebuild(s);
    const place = (type, q) => { const i = q.find(i => !s.occ[i] && !s.occ[m.n - 1 - i] && !TILES[m.t[i]].building); if (i === undefined) return; addUnit(s, type, 0, i); addUnit(s, type, 1, m.n - 1 - i); };
    const land = near(at('Q'), 'tread'); for (const t of ARMY.land) place(t, land);
    if (at('A') !== undefined) { const q = near(at('A'), 'air'); for (const t of ARMY.air) place(t, q); }
    if (at('H') !== undefined && m.sea >= 0.5) { const q = near(at('H'), 'ship'); for (const t of ARMY.sea) place(t, q); }
  }
  function newGame(map = MAPS[0].id, cos = ['brandt', 'falk'], o = {}) { // o: {fog, weather, seed, edge, wing, mode}
    const m = getMap(map), s = { map, cos, owner: Array(m.n).fill(-1), units: [], money: [900, 900 + m.bonus], meter: [0, 0], uses: [0, 0],
      active: [false, false], turn: 0, round: 1, winner: -1, nextId: 1, fog: !!o.fog, wx: o.weather ? 1 + (o.seed || 1) % 99991 : 0, sky: 'sun', edge: !!o.edge, wing: !!o.wing, seed: (o.seed || 0) | 0 };
    rebuild(s);
    for (const [x, y] of m.own) { s.owner[y * m.w + x] = 0; s.owner[m.n - 1 - (y * m.w + x)] = 1; }
    for (const [t, x, y] of m.units) { addUnit(s, t, 0, y * m.w + x); addUnit(s, t, 1, m.n - 1 - (y * m.w + x)); }
    if (o.mode && o.mode !== 'klassik') {
      s.mode = o.mode;
      if (s.mode === 'armee') { s.money = [900, 900]; if (!m.army) muster(s); }
      if (s.mode === 'tuete') s.luck = 1 + Math.imul(s.seed + 77, 48271) % 1e9;
      if (s.mode === 'ente') { // jede Ente startet dicht am Hauptquartier, auf der feindabgewandten Seite
        const q = m.buildings.find(i => m.t[i] === 'Q' && s.owner[i] === 0), free = m.t.map((c, i) => i).filter(i => m.cost.duck[i] && !TILES[m.t[i]].building && !s.occ[i] && !s.occ[m.n - 1 - i] && dist(m, i, q) <= 3);
        free.sort((a, b) => dist(m, b, m.n - 1 - q) - dist(m, a, m.n - 1 - q) || a - b); addUnit(s, 'ente', 0, free[0]); addUnit(s, 'ente', 1, m.n - 1 - free[0]);
      }
    }
    s.view = null; return rebuild(s);
  }
  const clone = s => rebuild({ ...s, owner: s.owner.slice(), units: s.units.map(u => ({ ...u })), money: s.money.slice(), meter: s.meter.slice(), uses: s.uses.slice(), active: s.active.slice(), view: s.view && s.view.slice(), occ: null });
  const save = s => JSON.stringify({ ...s, occ: undefined, view: undefined });
  const load = str => rebuild(JSON.parse(str));

  const co = (s, p) => COS[s.cos[p]];
  const moveOf = (s, u) => { const c = co(s, u.owner), U = UNITS[u.type]; return Math.min(u.fuel, Math.max(1, U.move + (c.move ? c.move(U, s.active[u.owner]) : 0) + buzz(s) - (SKIES[s.sky || 'sun'][U.cls] || 0))); };
  const cargoOf = (s, tr) => s.units.filter(u => u.in === tr.id);
  // Flugzeuge auf einem Träger dürfen von dort aus selbst ziehen
  const onDeck = (s, u) => !!u.in && UNITS[s.units.find(o => o.id === u.in).type].carry === 'air';

  // --- Bewegung ---
  // cost[i] = Wegkosten oder 99, prev[i] = Vorgänger, list = erreichbare Felder
  function reach(s, u) {
    const m = getMap(s.map), c = m.cost[UNITS[u.type].kind], max = moveOf(s, u), mud = SKIES[s.sky || 'sun'].mud && track(UNITS[u.type]), mist = s.view && u.owner === s.turn;
    const cost = new Uint8Array(m.n).fill(99), prev = new Int16Array(m.n).fill(-1), list = [], bucket = [[u.i]], seen = new Uint8Array(m.n);
    cost[u.i] = 0;
    for (let d = 0; d <= max; d++) for (const i of bucket[d] || []) {
      if (cost[i] !== d || seen[i]) continue;
      seen[i] = 1; list.push(i);
      for (const n of m.nb[i]) {
        const k = c[n], e = d + k + (mud && '.tb'.includes(m.t[n]) ? 1 : 0), o = s.occ[n];
        if (!k || e > max || e >= cost[n] || (o && o.owner !== u.owner && !(mist && !sees(s, o)))) continue;
        cost[n] = e; prev[n] = i; (bucket[e] = bucket[e] || []).push(n);
      }
    }
    return { cost, prev, list };
  }
  function pathTo(s, u, i, r = reach(s, u)) {
    if (r.cost[i] === 99) return null;
    const p = [];
    for (; i !== -1; i = r.prev[i]) p.unshift(i);
    return p;
  }

  // --- Kampf (ohne Zufall, die Vorschau ist exakt) ---
  function weapon(a, type) { // [Grundschaden, nutzt Munition]
    type = UNITS[type].as || type;
    const p = a.ammo > 0 && MAIN[a.type] ? MAIN[a.type][type] || 0 : 0, g = GUN[a.type] ? GUN[a.type][type] || 0 : 0;
    return p >= g ? [p, p > 0] : [g, false];
  }
  function damage(s, a, d, hp, di = d.i) {
    const base = weapon(a, d.type)[0];
    if (!base) return 0;
    const A = co(s, a.owner), D = co(s, d.owner), UA = UNITS[a.type], UD = UNITS[d.type];
    const atk = 100 + (A.atk ? A.atk(UA, s.active[a.owner]) : 0), def = D.def ? D.def(UD, s.active[d.owner]) : 0;
    const cover = UD.cls === 'air' ? 0 : getMap(s.map).cover[di] || 0;
    return Math.max(1, Math.round(base * atk / 100 * hp / 100 * (1 - cover / 100) * (1 - def / 100)));
  }
  function forecast(s, a, d, ai = a.i) {
    const hit = Math.min(d.hp, damage(s, a, d, a.hp)), left = d.hp - hit, D = UNITS[d.type], r = dist(getMap(s.map), ai, d.i);
    const back = left > 0 && r >= D.min && r <= D.max ? Math.min(a.hp, damage(s, d, a, left, ai)) : 0;
    return { hit, back };
  }
  function targets(s, u, i) {
    const U = UNITS[u.type], m = getMap(s.map);
    if (!U.max || (U.min > 1 && i !== u.i) || (u.in && i === u.i)) return [];
    if (U.max === 1) { // Nahkämpfer: nur die vier Nachbarfelder ansehen
      const out = [];
      for (const n of m.nb[i]) { const o = s.occ[n]; if (o && !o.ghost && o.owner !== u.owner && weapon(u, o.type)[0] > 0 && (u.owner !== s.turn || sees(s, o))) out.push(o); }
      return out;
    }
    return s.units.filter(o => !o.in && !o.ghost && o.owner !== u.owner && dist(m, i, o.i) >= U.min && dist(m, i, o.i) <= U.max && weapon(u, o.type)[0] > 0 && (u.owner !== s.turn || sees(s, o)));
  }

  // --- Weitere Aktionen ---
  const canStop = (s, u, i) => { const o = known(s, i); return !o || o === u; };
  const canCapture = (s, u, i) => !!UNITS[u.type].captures && !!TILES[getMap(s.map).t[i]].building && s.owner[i] !== u.owner;
  function canLoad(s, u, i) {
    const tr = s.occ[i], T = tr && UNITS[tr.type], U = UNITS[u.type];
    return !!tr && tr !== u && tr.id !== u.in && tr.owner === u.owner && !!T.carry && (T.carry === 'foot' ? U.kind === 'foot' : U.cls === T.carry) &&
      cargoOf(s, tr).length < T.slots && !(U.carry && cargoOf(s, u).length);
  }
  function canMerge(s, u, i) {
    const o = s.occ[i];
    return !!o && o !== u && o.owner === u.owner && o.type === u.type && o.hp < 100 && !UNITS[u.type].carry;
  }
  const needs = u => u.fuel < UNITS[u.type].fuel || u.ammo < UNITS[u.type].ammo;
  const supplyList = (s, u, i) => !UNITS[u.type].supplies ? [] : getMap(s.map).nb[i].map(n => s.occ[n]).filter(o => o && o !== u && o.owner === u.owner && needs(o));
  // Mögliche Absetzfelder: [{id, to}]
  function drops(s, tr, i) {
    const m = getMap(s.map), out = [];
    if (!UNITS[tr.type].carry || UNITS[tr.type].carry === 'air') return out;
    for (const c of cargoOf(s, tr)) {
      const k = m.cost[UNITS[c.type].kind];
      if (!k[i]) continue; // z. B. Landungsschiff auf offener See
      for (const n of m.nb[i]) if (k[n] && (!known(s, n) || s.occ[n] === tr)) out.push({ id: c.id, to: n });
    }
    return out;
  }
  const refill = u => { u.fuel = UNITS[u.type].fuel; u.ammo = UNITS[u.type].ammo; };
  function remove(s, u) {
    u.hp = 0;
    const gone = new Set([u, ...cargoOf(s, u)]);
    if (s.occ[u.i] === u) s.occ[u.i] = null;
    s.units = s.units.filter(o => !gone.has(o));
    if (!s.units.some(o => o.owner === u.owner) || [...gone].some(o => o.type === 'ente')) s.winner = 1 - u.owner;
  }
  // Besiegt: weg vom Feld oder, bei den Überläufern, geschwächt auf der Seite des Siegers
  function fall(s, u, boss) {
    if (s.mode !== 'ueber' || u.flip || s.units.filter(o => o.owner === boss).length >= MAX_UNITS) { remove(s, u); return false; }
    const gone = new Set(cargoOf(s, u)), was = u.owner; s.units = s.units.filter(o => !gone.has(o));
    u.owner = boss; u.flip = true; u.hp = 40; u.cap = 0; u.done = true; u.fuel = Math.max(u.fuel, UNITS[u.type].fuel >> 1);
    if (!s.units.some(o => o.owner === was)) s.winner = boss;
    return true;
  }
  const worth = (type, hp) => UNITS[type].cost * hp / 100;

  // a = {id, to, act: wait|attack|capture|supply|load|merge|unload, target, drops:[{id,to}]}
  function perform(s, a) {
    const m = getMap(s.map), u = s.units.find(o => o.id === a.id);
    if (s.winner >= 0 || !u || (u.in && !onDeck(s, u)) || u.owner !== s.turn || u.done) throw Error('Einheit nicht bereit');
    const r = reach(s, u), to = a.to, res = { hit: 0, back: 0, captured: false };
    if (r.cost[to] === 99) throw Error('Feld nicht erreichbar');
    const stop = trap(s, u, to, r);
    if (stop !== null) { // Hinterhalt: der Zug dieser Einheit endet vorzeitig
      u.fuel -= r.cost[stop]; u.done = true;
      if (stop !== u.i) { u.cap = 0; if (s.occ[u.i] === u) s.occ[u.i] = null; u.in = 0; u.i = stop; s.occ[stop] = u; for (const c of cargoOf(s, u)) c.i = stop; }
      lookUnit(s, s.view, u);
      return { ...res, ambush: true, at: stop };
    }
    const joining = a.act === 'load' ? canLoad(s, u, to) : a.act === 'merge' ? canMerge(s, u, to) : false;
    if (!joining && (a.act === 'load' || a.act === 'merge' || !canStop(s, u, to))) throw Error('Feld belegt');
    let d;
    if (a.act === 'attack' && !(d = targets(s, u, to).find(o => o.id === a.target))) throw Error('Ziel nicht möglich');
    if (a.act === 'capture' && !canCapture(s, u, to)) throw Error('Einnehmen nicht möglich');
    if (a.act === 'supply' && !supplyList(s, u, to).length) throw Error('Niemand zu versorgen');
    if (a.act === 'unload') {
      const ok = drops(s, u, to), used = new Set();
      if (!a.drops || !a.drops.length) throw Error('Nichts abzusetzen');
      for (const x of a.drops) { if (!ok.some(o => o.id === x.id && o.to === x.to) || used.has(x.to) || used.has(x.id + 'u')) throw Error('Absetzen nicht möglich'); used.add(x.to); used.add(x.id + 'u'); }
    }
    u.fuel -= r.cost[to];
    if (to !== u.i) u.cap = 0;
    u.done = true;
    if (s.occ[u.i] === u) s.occ[u.i] = null;
    u.in = 0;
    if (a.act === 'load') { u.in = s.occ[to].id; u.i = to; return res; }
    if (a.act === 'merge') {
      const o = s.occ[to], U = UNITS[u.type];
      o.hp = Math.min(100, o.hp + u.hp); o.fuel = Math.min(U.fuel, o.fuel + u.fuel); o.ammo = Math.min(U.ammo, o.ammo + u.ammo); o.done = true;
      s.units = s.units.filter(e => e !== u);
      return res;
    }
    u.i = to; s.occ[to] = u;
    if (UNITS[u.type].carry) for (const c of cargoOf(s, u)) c.i = to;
    if (d) {
      Object.assign(res, forecast(s, u, d));
      const main = weapon(u, d.type)[1], mainBack = res.back && weapon(d, u.type)[1];
      d.hp -= res.hit; u.hp -= res.back;
      if (main) u.ammo--; if (mainBack) d.ammo--;
      const lostD = worth(d.type, res.hit), lostU = worth(u.type, res.back);
      if (!s.active[u.owner]) s.meter[u.owner] += lostD * 0.5 + lostU;
      if (!s.active[d.owner]) s.meter[d.owner] += lostU * 0.5 + lostD;
      const side = u.owner;
      if (d.hp <= 0) res.flip = fall(s, d, side);
      if (u.hp <= 0) res.flip = fall(s, u, 1 - side);
    } else if (a.act === 'capture') {
      u.cap += u.hp;
      if (u.cap >= capNeed(m, to)) { u.cap = 0; res.captured = true; s.owner[to] = u.owner; if (m.t[to] === 'Q') s.winner = u.owner; }
    } else if (a.act === 'supply') supplyList(s, u, to).forEach(refill);
    else if (a.act === 'unload') for (const x of a.drops) {
      if (s.occ[x.to]) { res.ambush = true; res.at = x.to; if (s.view) s.view[x.to] = 2; continue; } // dort stand ein verborgener Gegner
      const c = s.units.find(o => o.id === x.id); c.in = 0; c.i = x.to; c.cap = 0; c.done = true; s.occ[x.to] = c;
      if (s.view) lookUnit(s, s.view, c);
    }
    if (s.view) { if (u.hp > 0 && u.owner === s.turn) lookUnit(s, s.view, u); if (res.flip && d.owner === s.turn) lookUnit(s, s.view, d); if (res.captured) lookFrom(s, s.view, to, 2); }
    return res;
  }

  // --- Bau, Fähigkeit, Zugwechsel ---
  function canBuild(s, i, type) {
    const T = TILES[getMap(s.map).t[i]];
    if (s.mode === 'armee' || (UNITS[type] && UNITS[type].only)) return false;
    if (s.mode === 'tuete' && type === 'box') return s.winner < 0 && !!T.builds && s.owner[i] === s.turn && !s.occ[i] && s.money[s.turn] >= BAGS[T.builds].cost && s.units.filter(u => u.owner === s.turn).length < MAX_UNITS;
    if (type === 'box' || (s.mode === 'tuete' && type !== 'inf')) return false;
    return s.winner < 0 && !UNITS[type].deck && T.builds === UNITS[type].cls && s.owner[i] === s.turn && !s.occ[i] && s.money[s.turn] >= UNITS[type].cost &&
      s.units.filter(u => u.owner === s.turn).length < MAX_UNITS;
  }
  function build(s, i, type) {
    if (!canBuild(s, i, type)) throw Error('Bau nicht möglich');
    if (type === 'box') { // Inhalt steht mit Partie und Einheitennummer fest, die KI kennt ihn vorher nicht
      const B = BAGS[TILES[getMap(s.map).t[i]].builds]; let h = Math.imul(s.luck + s.nextId * 7919, 2654435761); h = Math.imul(h ^ h >>> 15, 2246822519); h = (h ^ h >>> 13) >>> 0;
      let k = h % Object.values(B.of).reduce((a, b) => a + b); s.money[s.turn] -= B.cost;
      for (type in B.of) if ((k -= B.of[type]) < 0) break;
    } else s.money[s.turn] -= UNITS[type].cost;
    const u = addUnit(s, type, s.turn, i, true); if (s.mode === 'tuete' && type === 'car') u.made = s.round; if (s.view) lookUnit(s, s.view, u);
    return u;
  }
  // Bordflugzeuge (Schalter s.wing): Ein Träger mit freiem Platz stellt je Runde eins her, es startet ab der nächsten Runde
  function canLaunch(s, tr, type) {
    return s.winner < 0 && !!s.wing && s.mode !== 'armee' && !!UNITS[type].deck && UNITS[tr.type].carry === 'air' && tr.owner === s.turn && tr.made !== s.round && cargoOf(s, tr).length < UNITS[tr.type].slots &&
      s.money[s.turn] >= UNITS[type].cost && s.units.filter(u => u.owner === s.turn).length < MAX_UNITS;
  }
  function launch(s, id, type) {
    const tr = s.units.find(u => u.id === id);
    if (!tr || !canLaunch(s, tr, type)) throw Error('Bau an Bord nicht möglich');
    s.money[s.turn] -= UNITS[type].cost; tr.made = s.round;
    const u = addUnit(s, type, s.turn, tr.i, true); u.in = tr.id; s.occ[tr.i] = tr;
    return u;
  }
  const powerNeed = (s, p) => Math.round(co(s, p).need * (1 + 0.25 * s.uses[p]));
  const canPower = s => s.winner < 0 && !s.active[s.turn] && s.meter[s.turn] >= powerNeed(s, s.turn);
  function usePower(s) {
    if (!canPower(s)) throw Error('Fähigkeit nicht bereit');
    const p = s.turn, c = co(s, p);
    s.meter[p] = 0; s.uses[p]++; s.active[p] = true;
    for (const u of s.units) if (u.owner === p) {
      if (c.heal) u.hp = Math.min(100, u.hp + c.heal(UNITS[u.type]));
      if (c.refill) refill(u);
    }
  }
  // edge: abschaltbarer Vorsprung für den Computergegner (Seite 1), 25 % mehr Geld je Gebäude
  const rent = (s, p) => Math.round(CITY_INCOME * (s.edge && p === 1 ? 1.25 : 1) * (s.mode === 'kaffee' ? 1.5 : 1));
  const income = (s, p) => getMap(s.map).buildings.reduce((n, i) => n + (s.owner[i] === p ? rent(s, p) : 0), 0);
  // Wer am Zug ist, gibt auf: der andere gewinnt
  function resign(s) { if (s.winner >= 0) return; s.winner = 1 - s.turn; s.quit = true; }
  const army = (s, p) => Math.round(s.units.reduce((n, u) => n + (u.owner === p ? UNITS[u.type].cost * u.hp / 100 : 0), 0));
  function endTurn(s) {
    if (s.winner >= 0) return [];
    const m = getMap(s.map), lost = [], limit = s.mode && MODES[s.mode].limit;
    if (limit && s.turn === 1 && s.round >= limit && army(s, 0) !== army(s, 1)) { s.winner = army(s, 0) > army(s, 1) ? 0 : 1; s.points = [army(s, 0), army(s, 1)]; return []; }
    s.turn = 1 - s.turn;
    if (s.turn === 0) { s.round++; s.sky = skyAt(s.wx, s.round); }
    const p = s.turn;
    s.active[p] = false;
    s.money[p] += income(s, p);
    for (const u of s.units) u.done = false;
    for (const u of s.units.filter(o => o.owner === p && !o.in)) {
      const U = UNITS[u.type], T = TILES[m.t[u.i]];
      const home = s.owner[u.i] === p && T.serves === U.cls;
      if (home) {
        refill(u);
        const price = co(s, p).freeRepair ? 0 : Math.ceil(U.cost * 0.1);
        if (u.hp < 100 && s.money[p] >= price) { s.money[p] -= price; u.hp = Math.min(100, u.hp + 20); }
      } else if (m.nb[u.i].some(n => s.occ[n] && s.occ[n].owner === p && UNITS[s.occ[n].type].supplies)) refill(u);
      else if (U.upkeep) { u.fuel -= U.upkeep; if (u.fuel <= 0) { lost.push({ ...u }); remove(s, u); } }
    }
    for (const u of s.units.filter(o => o.owner === p && onDeck(s, o))) { // Wartung an Bord
      const price = co(s, p).freeRepair ? 0 : Math.ceil(UNITS[u.type].cost * 0.1);
      refill(u); if (u.hp < 100 && s.money[p] >= price) { s.money[p] -= price; u.hp = Math.min(100, u.hp + 20); }
    }
    if (s.fog) s.view = vision(s, p);
    return lost;
  }

  const Rules = { MODES, BAGS, SPECIAL, buzz, army, canLaunch, launch, UNITS, MAIN, GUN, TILES, MAPS, OLD, COS, capNeed, MAX_UNITS, CITY_INCOME, getMap, dist, newGame, addUnit, clone, save, load, rebuild, co, moveOf, cargoOf, onDeck, SKIES, skyAt, vision, spots, sees, known, trap,
    reach, pathTo, weapon, damage, forecast, targets, canStop, canCapture, canLoad, canMerge, supplyList, drops, perform, canBuild, build, powerNeed, canPower, usePower, rent, income, resign, endTurn };
  if (typeof module !== 'undefined') module.exports = Rules; else root.Rules = Rules;
})(this);
