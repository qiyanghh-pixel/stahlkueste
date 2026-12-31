// Computergegner. Er sieht nur, was auch der Spieler sieht, und bekommt nur Extrageld, wenn der Schalter „Vorsprung“ (s.edge) an ist.
// Normal: einfacher Zug. Schwer: rechnet mit Bedrohungen und vergleicht 40 Varianten.
// Brutal: spielt viele Varianten samt Antwort des Gegners durch und wählt die beste.
(function (root) {
  const R = typeof module !== 'undefined' ? require('./rules.js') : root.Rules;
  const { UNITS, TILES } = R, FAR = 999;
  const LEVELS = {
    normal: { name: 'Normal', W: { atk: 1, care: 0.4, fear: 0.12, ferry: 0.5, push: 45, expand: 1, prog: 1, flak: 0, brave: 0, noise: 30, save: false, repair: 0, block: 1, hold: 0.6, early: 3, deny: 0, style: 1, flair: 1, lift: 0, jam: 220, retreat: 0.7 } },
    schwer: { name: 'Schwer', W: { atk: 1.4, care: 0.8, fear: 0.5, ferry: 0.5, push: 45, expand: 1, prog: 0.6, flak: 0.3, brave: 0.15, noise: 0, save: true, repair: 55, block: 1, hold: 1, early: 1.5, deny: 0, style: 1, flair: 0.5, lift: 0, jam: 220, retreat: 0.7 }, search: 40, depth: 1 },
    brutal: { name: 'Brutal', W: { atk: 1.4, care: 0.8, fear: 0.5, ferry: 0.5, push: 45, expand: 1, prog: 0.6, flak: 0.3, brave: 0.15, noise: 0, save: true, repair: 55, block: 1, hold: 1, early: 1.5, deny: 0, style: 1, flair: 0.5, lift: 0, jam: 220, retreat: 0.7 }, search: 700, depth: 2 },
  };
  // Spielstile: Jede Partie bekommt einen anderen, nach einigen Runden wechselt er. mul verschiebt Vorlieben, like macht Einheiten beim Bauen beliebter.
  // Schwer und Brutal rechnen auch ohne den Stil und mit einem anderen und nehmen, was besser ausgeht.
  const STYLES = [
    { name: 'Ausgewogen', mul: {}, like: { tank: 60, htank: 60 } },
    { name: 'Landnahme', mul: { early: 1.4, expand: 1.1, hold: 1.2 }, like: { inf: 30, spz: 40, tank: 50, htank: 40 } },
    { name: 'Luftoffensive', mul: { early: 0.8, push: 1.1 }, like: { heli: 85, bomb: 85, jet: 55, tank: 50, htank: 40 } },
    { name: 'Panzerkeil', mul: { early: 0.7, atk: 1.1, push: 1.2 }, like: { tank: 90, htank: 100 } },
    { name: 'Belagerung', mul: { care: 1.15, hold: 1.2 }, like: { art: 100, aa: 40, tank: 50, htank: 40 } },
    { name: 'Überfall', mul: { early: 0.4, block: 1.4, push: 1.15 }, like: { spz: 60, heli: 50, tank: 60, htank: 50 } },
    { name: 'Seemacht', sea: true, mul: {}, like: { cru: 75, sub: 80, bat: 85, car: 60, tank: 50, htank: 40 } },
  ];
  const styleOf = (s, m, turn = 0) => { // hängt nur von Partie, Seite und Abschnitt ab: gleicher Stand, gleiche Entscheidung
    if (!s.seed) return STYLES[0];
    const pool = STYLES.filter(x => !x.sea || m.sea >= 0.5); let h = Math.imul(s.seed + s.turn * 7717 + ((s.round / 12) | 0) * 104729, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13;
    return pool[((h >>> 0) + turn) % pool.length];
  };
  const capValue = c => c === 'Q' ? 3000 : c === 'C' ? 350 : 600;

  // Wegkosten von jedem Feld zum nächsten Quellfeld; hängt nur von der Karte ab und wird gemerkt.
  function field(m, kind, key, src) {
    const id = kind + key; let f = m.fields.get(id);
    if (f) return f;
    f = new Int16Array(m.n).fill(FAR);
    const c = m.cost[kind], bucket = [[]];
    for (const i of src()) if (c[i]) { f[i] = 0; bucket[0].push(i); }
    for (let d = 0; d < bucket.length; d++) for (const i of bucket[d] || []) if (f[i] === d)
      for (const n of m.nb[i]) { const e = d + c[i]; if (c[n] && e < f[n]) { f[n] = e; (bucket[e] = bucket[e] || []).push(n); } }
    m.fields.set(id, f);
    return f;
  }
  const toTile = (m, kind, i) => { const q = m.quick || (m.quick = {}), a = q[kind] || (q[kind] = []); return a[i] || (a[i] = field(m, kind, '|' + i, () => [i])); };
  const toAttack = (m, U, i) => { const q = m.quickA || (m.quickA = {}), k = U.kind + U.min + U.max, a = q[k] || (q[k] = []); return a[i] || (a[i] = reachField(m, U, i)); };
  const reachField = (m, U, i) => field(m, U.kind, `|${U.min}-${U.max}|${i}`, () => { const a = []; for (let j = 0; j < m.n; j++) { const d = R.dist(m, i, j); if (d >= U.min && d <= U.max) a.push(j); } return a; });
  const landable = (m, i) => { // liegt das Ziel höchstens vier Schritte von einem Strand oder Hafen?
    const f = toTile(m, 'foot', i); f.beach = f.beach || (m.cost.lander.some((c, j) => c && m.cost.foot[j] && f[j] <= 5) ? 1 : 2); return f.beach === 1;
  };
  // Weg für Landungsschiffe: bis zu einem Feld, von dem aus das Ziel zu Fuß nah ist
  const toBeach = (m, i) => field(m, 'lander', '|L' + i, () => { const f = toTile(m, 'foot', i), a = []; for (let j = 0; j < m.n; j++) if (m.cost.lander[j] && f[j] <= 5) a.push(j); return a; });
  // Schiffe laden an einem Strand oder Hafen nahe dem wartenden Trupp
  const dock = (m, i) => field(m, 'lander', '|D' + i, () => { const f = toTile(m, 'foot', i), a = []; for (let j = 0; j < m.n; j++) if (m.cost.lander[j] && f[j] <= 6) a.push(j); return a; });
  // Gleichmäßiger Zug zum Ziel: ohne ihn zählt ein weit entferntes Ziel pro Schritt fast nichts, und Truppen trödeln.
  const pull = (f, from, mv, w) => i => f[i] < FAR && f[from] < FAR ? w * (f[from] - f[i]) / mv : 0;
  const value = u => UNITS[u.type].cost * u.hp / 100;

  // Was ein gegnerischer Verlust wirklich wert ist: Trupps nehmen Gebäude ein und zählen mehr als ihr Preis, leere Transporter weniger.
  const DUCK = 4000; // An der Ente hängt die ganze Partie
  function worthOf(s, e) {
    const U = UNITS[e.type]; if (U.only) return DUCK;
    if (U.captures) return U.cost + 200;
    if (U.carry && U.carry !== 'air') return U.cost * (R.cargoOf(s, e).length ? 0.6 : 0.35);
    return U.cost;
  }
  // Dazu die Lage: Trupps kurz vor einem Gebäude, das sie nehmen können, sind am dringendsten
  function prize(ctx, e) {
    let v = ctx.prizes.get(e); if (v !== undefined) return v;
    const { s, m } = ctx; v = worthOf(s, e);
    if (UNITS[e.type].captures) { let d = FAR; for (const b of m.buildings) if (s.owner[b] !== e.owner) d = Math.min(d, toTile(m, 'foot', b)[e.i]); if (d <= 6) v += 150 / (1 + d / 3); }
    ctx.prizes.set(e, v); return v;
  }

  function context(s, W, rng) {
    const m = R.getMap(s.map), me = s.turn, ctx = { s, m, me, W, rng, threats: [], goal: new Map(), waiting: new Set(), claimed: new Set(), ferry: new Map(), prizes: new Map() };
    const style = W.style ? styleOf(s, m, W.style - 1) : STYLES[0]; ctx.style = style;
    ctx.W = W = { ...W }; for (const k in style.mul) if (W[k]) W[k] *= 1 + (style.mul[k] - 1) * W.flair;
    // Anfangs entscheiden die freien Städte: bis Runde 5 voller Vorrang, danach bis Runde 11 abnehmend
    ctx.early = W.early * Math.max(0, Math.min(1, (11 - s.round) / 6));
    const mine = s.units.filter(u => u.owner === me && !u.in), foes = s.units.filter(u => u.owner !== me && !u.in);
    ctx.foes = foes;
    for (const e of [...foes, ...s.units.filter(u => u.owner !== me && R.onDeck(s, u))]) { // auch Flugzeuge auf Trägern drohen
      const U = UNITS[e.type]; if (!U.max) continue;
      const can = new Uint8Array(m.n);
      if (e.in) { const far = R.moveOf(s, e) + UNITS.car.move + 1; for (let j = 0; j < m.n; j++) if (R.dist(m, e.i, j) <= far) can[j] = 1; ctx.threats.push({ e, can }); continue; } // Träger fährt erst vor
      if (U.min > 1) { for (let j = 0; j < m.n; j++) { const d = R.dist(m, e.i, j); if (d >= U.min && d <= U.max) can[j] = 1; } }
      else for (const i of R.reach(s, e).list) if (!s.occ[i] || s.occ[i] === e || s.occ[i].owner === me) for (const n of m.nb[i]) can[n] = 1;
      ctx.threats.push({ e, can });
    }
    const sum = a => a.reduce((n, u) => n + value(u), 1);
    ctx.ratio = Math.max(0.2, Math.min(1.4, (sum(foes) / sum(mine)) ** 1.5)) * Math.max(0.55, 1 - Math.max(0, s.round - 14) * 0.02);
    ctx.win = s.round > 6 && sum(mine) > 1.5 * sum(foes); // klar überlegen: auf das Hauptquartier drängen
    if (ctx.win) { ctx.W = W = { ...W, push: W.push * 1.6 }; ctx.ratio *= 0.6; }
    // Lage: Armee, Gebäude und Kasse zusammen. Über 0 führt die KI, unter 0 liegt sie zurück.
    const own = p => m.buildings.reduce((n, i) => n + (s.owner[i] === p ? (m.t[i] === 'C' || m.t[i] === 'Q' ? 1 : 1.5) : 0), 1);
    ctx.lead = Math.log((sum(mine) + s.money[me]) / (sum(foes) + (s.fog ? 0 : s.money[1 - me]))) + 0.7 * Math.log(own(me) / own(1 - me));
    // Zurückliegen heißt: Gebiet halten statt vorstürmen
    if (s.round > 4 && ctx.lead < -0.5) ctx.W = W = { ...W, hold: W.hold * 1.5, push: W.push * W.retreat };
    // Eigene Gebäude, die ein gegnerischer Trupp gerade einnimmt oder im nächsten Zug erreicht, mit ihrer Dringlichkeit
    ctx.raids = new Map(); ctx.raiders = new Map();
    for (const e of foes) if (UNITS[e.type].captures) for (const i of m.buildings) if (s.owner[i] === me || (s.owner[i] < 0 && ctx.early > 0)) { // anfangs auch Trupps, die freie Städte wegschnappen
      const d = toTile(m, 'foot', i)[e.i]; if (d > 2 * UNITS[e.type].move) continue;
      const v = (s.owner[i] < 0 ? W.deny * Math.min(1, 2 * ctx.early) : 1) * capValue(m.t[i]) * (e.i === i ? (e.cap ? 1 : 0.8) : d <= UNITS[e.type].move ? 0.6 : 0.25);
      ctx.raiders.set(e, Math.max(ctx.raiders.get(e) || 0, v)); if (d <= UNITS[e.type].move && s.owner[i] === me) ctx.raids.set(i, Math.max(ctx.raids.get(i) || 0, v));
    }
    // Gegnerische Werke: Wer darauf steht, verhindert dort jeden Nachschub. Lohnt vor allem, wenn der Gegner Geld zum Bauen hat.
    const purse = s.mode === 'armee' ? 0 : s.fog ? 1500 : s.money[1 - me] + R.income(s, 1 - me);
    ctx.works = new Map(); for (const i of m.buildings) if (TILES[m.t[i]].builds && s.owner[i] === 1 - me) ctx.works.set(i, (m.t[i] === 'F' ? 260 : 200) * Math.min(1, purse / 1200));
    ctx.homes = {};
    for (const c of ['land', 'air', 'sea']) ctx.homes[c] = m.buildings.filter(i => s.owner[i] === me && TILES[m.t[i]].serves === c);
    ctx.myHQ = m.buildings.find(i => m.t[i] === 'Q' && s.owner[i] === me);
    ctx.foeHQ = m.buildings.find(i => m.t[i] === 'Q' && s.owner[i] !== me);
    // Gebäude auf Infanterie verteilen
    ctx.open = m.buildings.filter(i => s.owner[i] !== me);
    const caps = mine.filter(u => UNITS[u.type].captures), pairs = [];
    for (const u of caps) for (const i of ctx.open) {
      const f = toTile(m, 'foot', i)[u.i]; if (f >= FAR) continue;
      const turns = Math.ceil(f / UNITS[u.type].move), o = s.occ[i], c = m.t[i];
      let v = (c === 'Q' ? (ctx.win ? 2600 : 900) : capValue(c) * (s.owner[i] < 0 ? 1.25 + 0.6 * ctx.early : 1)) / (1 + turns);
      if (u.i === i && u.cap) v += 5000;
      if (o && o !== u) v *= o.owner === me ? (UNITS[o.type].captures ? 0.2 : 0.7) : 0.5;
      pairs.push([v, u, i]);
    }
    pairs.sort((a, b) => b[0] - a[0]);
    for (const [, u, i] of pairs) if (!ctx.goal.has(u) && !ctx.claimed.has(i)) { ctx.goal.set(u, i); ctx.claimed.add(i); }
    // Was ist nur mit Transport erreichbar?
    const plants = m.buildings.filter(i => s.owner[i] === me && m.t[i] === 'F');
    ctx.plants = plants;
    ctx.remote = ctx.open.filter(i => !ctx.claimed.has(i) && !plants.some(p => toTile(m, 'foot', i)[p] < FAR));
    ctx.transports = mine.filter(u => UNITS[u.type].carry && UNITS[u.type].carry !== 'air' && UNITS[u.type].cls !== 'land');
    ctx.decks = mine.filter(u => UNITS[u.type].carry === 'air');
    ctx.wings = s.units.filter(u => u.owner === me && UNITS[u.type].cls === 'air' && UNITS[u.type].max);
    // Freie Gebäude, zu denen ein Trupp vom nächsten Werk aus lange laufen müsste: dafür lohnt am Anfang ein Transporthubschrauber
    ctx.afar = W.lift && ctx.early > 0 ? ctx.open.filter(i => s.owner[i] < 0 && plants.length && Math.min(...plants.map(p => toTile(m, 'foot', i)[p])) > 11).length : 0;
    if (ctx.remote.length || (ctx.afar && ctx.transports.length)) {
      for (const u of caps) if (!ctx.goal.has(u)) ctx.waiting.add(u);
      // Jeder leere Transporter bekommt einen Trupp, notfalls einen mit weitem Fußweg
      let free = ctx.transports.filter(t => !R.cargoOf(s, t).length).length - ctx.waiting.size;
      const far = [...ctx.goal].filter(([u, i]) => !u.cap && toTile(m, 'foot', i)[u.i] / UNITS[u.type].move > 3).sort((a, b) => toTile(m, 'foot', b[1])[b[0].i] - toTile(m, 'foot', a[1])[a[0].i]);
      for (const [u, i] of far) if (free-- > 0) { ctx.goal.delete(u); ctx.claimed.delete(i); ctx.waiting.add(u); }
    }
    // Jeder leere Transporter holt einen eigenen Trupp ab, statt dass alle demselben nachfahren
    ctx.pick = new Map(); const trips = [], taken = new Map();
    for (const t of ctx.transports) if (!R.cargoOf(s, t).length) for (const x of ctx.waiting) { const d = (UNITS[t.type].kind === 'lander' ? dock(m, x.i) : toTile(m, 'air', x.i))[t.i]; if (d < FAR) trips.push([d, t, x]); }
    trips.sort((a, b) => a[0] - b[0]);
    for (const [, t, x] of trips) if (!ctx.pick.has(t) && !taken.has(x)) { ctx.pick.set(t, x); taken.set(x, t); }
    ctx.booked = new Set();
    return ctx;
  }

  // Erwarteter Verlust auf Feld i. Der Schaden jedes Gegners wird je Einheit nur einmal bestimmt, die Deckung kommt je Feld dazu.
  function hazards(ctx, u) {
    const out = [], U = UNITS[u.type], cover = ctx.m.cover;
    for (const { e, can } of ctx.threats) if (e.hp > 0) { const d = R.damage(ctx.s, e, u, e.hp, -1); if (d) out.push([d, can]); }
    out.sort((a, b) => b[0] - a[0]);
    const cost = ((U.only ? DUCK : U.cost) + (U.carry === 'air' ? R.cargoOf(ctx.s, u).reduce((n, x) => n + value(x), 0) : 0)) / 100;
    return (i, hp) => {
      let t = 0, k = 1; for (const [d, can] of out) if (can[i]) { t += d * k; k *= 0.6; }
      if (!t) return 0;
      if (U.cls !== 'air') t *= 1 - cover[i] / 100;
      return (Math.min(hp, t) + (t >= hp ? 25 : 0)) * cost;
    };
  }

  // Lohnende Ziele: [Gewinn, Wegfeld]
  function prey(ctx, u) {
    const { s, m, me } = ctx, U = UNITS[u.type], out = [];
    if (U.max) for (const e of ctx.foes) {
      if (e.hp <= 0) continue;
      const d = R.weapon(u, e.type)[0]; if (!d) continue;
      const f = toAttack(m, U, e.i); if (f[u.i] >= FAR) continue;
      let g = Math.min(e.hp, d * u.hp / 100) / 100 * prize(ctx, e) - 0.35 * (U.min > 1 ? 0 : R.weapon(e, u.type)[0]) * e.hp / 1e4 * U.cost;
      if (ctx.myHQ !== undefined && UNITS[e.type].captures && toTile(m, 'foot', ctx.myHQ)[e.i] <= 7) g = g * 2 + 250;
      if (e.cap) g += 150;
      if (UNITS[e.type].only) g = g * 1.5 + 300;
      if (ctx.raiders.has(e)) g += ctx.W.hold * 0.5 * ctx.raiders.get(e);
      if (UNITS[e.type].carry === 'air') g += 200 + 0.4 * R.cargoOf(s, e).reduce((n, x) => n + value(x), 0); // Träger samt Flugzeugen ist ein Hauptziel
      out.push([Math.max(15, g), f]);
    }
    if (U.cls === 'land' && U.max && ctx.foeHQ !== undefined) { const f = toTile(m, U.kind, ctx.foeHQ); if (f[u.i] < FAR) out.push([ctx.win ? 700 : 260, f]); }
    if (U.max && !U.captures && U.min <= 1 && u.hp > 40) for (const [i, v] of ctx.works) if (!s.occ[i] || s.occ[i] === u) { const f = toTile(m, U.kind, i); if (f[u.i] <= 2 * U.move) out.push([ctx.W.block * v * 0.6, f]); }
    const mv = U.move;
    return out.sort((a, b) => b[0] / (1 + b[1][u.i] / mv) - a[0] / (1 + a[1][u.i] / mv)).slice(0, 6);
  }

  // Wie dringend braucht ein Flugzeug Deck oder Flugplatz? (Reparatur, Munition, Treibstoff)
  const tired = u => { const U = UNITS[u.type]; return (100 - u.hp) / 100 * U.cost * 0.25 + (U.ammo ? Math.max(0, 0.5 - u.ammo / U.ammo) * 300 : 0) + Math.max(0, 0.4 - u.fuel / U.fuel) * 300; };

  // Kleine feste Vorliebe einer Einheit für bestimmte Züge: damit probiert die Suche gezielt andere Züge einzelner Einheiten
  const quirk = ([seed, amp], key) => { let h = Math.imul(seed ^ key, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return ((h >>> 0) / 4294967296 - 0.5) * amp; };

  function planUnit(ctx, u) {
    const { s, m, me, W } = ctx, U = UNITS[u.type], r = R.reach(s, u), mv = U.move;
    let best = { score: -1e9 };
    const danger = hazards(ctx, u), sense = new Map(); let here = null;
    const gene = W.dna && W.dna.get(u.id);
    const jit = a => (W.noise ? (ctx.rng() - 0.5) * W.noise : 0) + (gene ? quirk(gene, a.to * 8 + a.act.length + (a.target || 0) * 9973) : 0);
    const put = (score, prio, a) => { score += jit(a); if (score > best.score) best = { score, prio, a: { id: u.id, ...a } }; };
    const homes = ctx.homes[U.cls].filter(i => !s.occ[i] || s.occ[i] === u).concat(U.cls === 'air' ? ctx.decks.filter(d => d.hp > 0 && R.cargoOf(s, d).length < 2).map(d => d.i) : []).map(i => toTile(m, U.kind, i));
    const homeDist = i => homes.reduce((d, f) => Math.min(d, f[i]), FAR), hd = homeDist(u.i);
    const empty = U.upkeep && hd < FAR && u.fuel - hd <= U.upkeep * 2 + 3;
    const goHome = hd < FAR && (empty || (U.ammo && u.ammo === 0) || u.hp <= W.repair);
    const deck = U.carry === 'air', cargo = U.carry ? R.cargoOf(s, u) : [];
    let progress;
    if (deck) { // Träger: hinter der Front in Schlagweite, möglichst nah an Flugzeugen, die Pause brauchen
      const foes = ctx.foes.filter(e => e.hp > 0 && UNITS[e.type].max), sick = cargo.length < U.slots ? ctx.wings.filter(x => x.hp > 0 && !x.in) : [];
      const near = i => foes.reduce((d, e) => Math.min(d, R.dist(m, i, e.i)), 40);
      const aim = ctx.foes.filter(e => e.hp > 0).map(e => toTile(m, 'air', e.i)).sort((a, b) => a[u.i] - b[u.i])[0];
      progress = i => { const d = near(i); let v = 260 / (1 + (d < 6 ? 1.6 * (6 - d) : Math.max(0, d - 8)) / mv);
        if (aim && d > 8) v += W.push * (aim[u.i] - aim[i]) / mv;
        for (const x of sick) v += (30 + 0.25 * tired(x)) / (1 + Math.max(0, R.dist(m, i, x.i) - UNITS[x.type].move) / 3);
        return v; };
    } else if (U.carry) {
      if (cargo.length) {
        if (!ctx.ferry.has(u.id)) {
          const t = ctx.open.filter(i => !ctx.claimed.has(i) && (U.kind !== 'lander' || landable(m, i))).map(i => [Math.min(600, capValue(m.t[i])) * (s.owner[i] < 0 ? 1 : 0.35) * (1 + 0.15 * ctx.remote.filter(b => s.owner[b] < 0 && toTile(m, 'foot', i)[b] <= 8).length) / (1 + R.dist(m, u.i, i) / mv) * (s.occ[i] && s.occ[i] !== u ? 0.4 : 1), i]).sort((a, b) => b[0] - a[0])[0];
          if (t) { ctx.ferry.set(u.id, t[1]); ctx.claimed.add(t[1]); }
        }
        const t = ctx.ferry.get(u.id), f = t === undefined ? null : toTile(m, 'foot', t);
        if (t !== undefined) { const w = U.kind === 'lander' ? toBeach(m, t) : toTile(m, 'air', t), go = pull(w, u.i, mv, W.push * 1.6); progress = i => 500 / (1 + w[i] / mv) + go(i); }
        else progress = () => 0;
        if (f) for (const i of r.list) if (R.canStop(s, u, i)) {
          const ds = R.drops(s, u, i).filter(d => f[d.to] <= 5).sort((a, b) => f[a.to] - f[b.to]), use = [];
          for (const d of ds) if (!use.some(x => x.id === d.id || x.to === d.to)) use.push(d);
          if (use.length) put(700 + (use.length - 1) * 120 - f[use[0].to] * 60 - W.ferry * 0.5 * danger(i, u.hp), 500, { to: i, act: 'unload', drops: use });
        }
      } else {
        // Einsteigen geht nur an Land: Schiffe holen an einem freien Strand oder Hafen nahe den Wartenden ab
        const x = ctx.pick.get(u), w = x && x.hp > 0 && !x.in ? [U.kind === 'lander' ? dock(m, x.i) : toTile(m, 'air', x.i)] : [];
        const near = w.slice().sort((a, b) => a[u.i] - b[u.i])[0], go = near ? pull(near, u.i, mv, W.push) : null;
        progress = i => w.length ? Math.max(...w.map(f => 260 / (1 + f[i] / mv))) + go(i) : ctx.plants.length ? 60 / (1 + Math.min(...ctx.plants.map(p => Math.max(0, R.dist(m, i, p) - 1))) / mv) : 0; // ohne Auftrag neben der Fabrik auf neue Trupps warten
      }
    } else if (U.only) { // Ente: beim Hauptquartier bleiben und jedem Ärger ausweichen
      const f = ctx.myHQ === undefined ? null : toTile(m, U.kind, ctx.myHQ);
      progress = i => f ? 160 / (1 + Math.max(0, f[i] - 2) / mv) : 0;
    } else if (ctx.goal.has(u)) {
      const t = ctx.goal.get(u), f = toTile(m, 'foot', t), v = (m.t[t] === 'Q' ? 900 : capValue(m.t[t])) * (s.owner[t] < 0 ? 1 + 0.3 * ctx.early : 1);
      const go = pull(f, u.i, mv, W.push);
      progress = i => 0.75 * v / (1 + f[i] / mv) + go(i);
    } else {
      const p = prey(ctx, u), rides = ctx.waiting.has(u) ? ctx.transports.filter(t => t.hp > 0).map(t => toTile(m, 'air', t.i)) : [];
      const hqf = ctx.win && ctx.foeHQ !== undefined && U.cls === 'land' && U.max ? toTile(m, U.kind, ctx.foeHQ) : null, lead = hqf && hqf[u.i] < FAR ? hqf : rides.length ? rides.slice().sort((a, b) => a[u.i] - b[u.i])[0] : p.length ? p[0][1] : null, go = lead ? pull(lead, u.i, mv, W.push * 0.6) : () => 0;
      progress = i => { let v = 0; for (const [g, f] of p) v = Math.max(v, g / (1 + f[i] / mv)); for (const f of rides) v = Math.max(v, 200 / (1 + f[i] / mv)); return v ? v + go(i) : homes.length ? 40 / (1 + homeDist(i) / mv) : 0; };
    }
    for (const i of r.list) {
      const o = s.occ[i];
      if (o && o !== u) {
        if (U.cls === 'air' && R.canLoad(s, u, i)) put(W.prog * progress(i) * 0.9 + (U.max ? 85 : 25) + (goHome ? U.cost * (empty ? 2 : 0.6) : tired(u)) + (U.max ? 0 : -200), -1000, { to: i, act: 'load' });
        else if (ctx.waiting.has(u) && R.canLoad(s, u, i)) put(420, 450, { to: i, act: 'load' });
        else if (R.canMerge(s, u, i) && o.hp + u.hp <= 110 && !o.cap) put(60 + W.fear * danger(u.i, u.hp) + (100 - o.hp), 20, { to: i, act: 'merge' });
        continue;
      }
      const c = m.t[i], T = TILES[c];
      const risk = danger(i, u.hp);
      let pos = W.prog * progress(i) - (U.carry && !deck ? W.ferry : deck ? Math.max(0.4, W.fear * ctx.ratio) : W.fear * ctx.ratio) * risk + (U.cls === 'air' ? 0 : T.cover * 0.3) - r.cost[i] * 0.4;
      if (T.builds && s.owner[i] === me && !goHome) pos -= U.carry && !cargo.length && ctx.waiting.size ? 0 : 130;
      if (ctx.waiting.has(u) && m.cost.lander[i]) pos -= 60; // Strand für das Schiff frei halten
      if (goHome) pos += (empty ? 4 : 1.2) * U.cost * 0.5 / (1 + homeDist(i) / mv);
      if (i === ctx.myHQ && ctx.foes.some(e => e.hp > 0 && UNITS[e.type].captures && toTile(m, 'foot', i)[e.i] <= UNITS[e.type].move)) pos += 300;
      if (ctx.works.has(i) && !U.captures) { // Werk blockieren, aber dem eigenen Trupp Platz machen, der es einnehmen kann
        const taker = [...ctx.goal].some(([x, b]) => b === i && x !== u && x.hp > 0 && toTile(m, 'foot', i)[x.i] <= UNITS[x.type].move);
        pos += taker ? -120 : Math.max(0, W.block * ctx.works.get(i) * Math.min(1, u.hp / 60) - 0.6 * risk); // nur, wo die Einheit den Gegenschlag übersteht
      }
      if (ctx.raids.has(i) && U.cls !== 'air') pos += W.hold * 0.3 * ctx.raids.get(i); // Wer auf dem Gebäude steht, schützt es
      if (i === u.i) here = pos;
      sense.set(i, pos);
      put(pos, deck ? 480 : -1000, { to: i, act: 'wait' }); // Träger fährt vor, dann starten die Flugzeuge
      if (R.canCapture(s, u, i)) {
        const v = capValue(c), now = (i === u.i ? u.cap : 0) + u.hp;
        put(pos + v * (now >= R.capNeed(m, i) ? (c === 'Q' ? 100 : 1.6) : 0.9), 300 + v, { to: i, act: 'capture' });
      }
      for (const e of R.targets(s, u, i)) {
        const f = R.forecast(s, u, e, i), cost = prize(ctx, e), kill = f.hit >= e.hp;
        let v = W.atk * f.hit / 100 * cost - W.care * f.back / 100 * U.cost;
        if (kill) { v += 60 + cost * 0.22; if (UNITS[e.type].carry) for (const x of R.cargoOf(s, e)) v += worthOf(s, x) * x.hp / 100; }
        else if (!f.back) v += 25;
        if (e.cap) v += capValue(m.t[e.i]) * (m.t[e.i] === 'Q' ? 3 : 0.5) * (kill ? 1 : f.hit / 100);
        if (ctx.raiders.has(e)) v += W.hold * 0.6 * ctx.raiders.get(e) * (kill ? 1 : f.hit / 100);
        if (s.mode === 'ueber') { if (kill && !e.flip) v += 0.4 * UNITS[e.type].cost; if (f.back >= u.hp && !u.flip) v -= 0.4 * U.cost; } // Besiegte wechseln die Seite
        if (f.back >= u.hp) v -= U.cost * 0.3;
        // Gegenschlag einrechnen, vor allem bei teuren Flugzeugen. Kein Verbot: Ein lohnender Treffer darf Schaden kosten.
        const left = u.hp - f.back, extra = left > 0 ? (U.cls === 'air' ? W.flak : W.brave) * (ctx.win ? 0.6 : 1) * danger(i, left) : 0;
        put(v - extra + pos * (goHome ? 1 : 0.55), v - extra, { to: i, act: 'attack', target: e.id });
      }
    }
    const mark = ctx.goal.has(u) ? ctx.goal.get(u) : undefined, nearer = i => mark !== undefined && toTile(m, 'foot', mark)[i] < toTile(m, 'foot', mark)[u.i]; // unterwegs zu einem Gebäude
    // Kein Zug ohne Grund: bloßes Ziehen muss gegenüber dem Stehenbleiben spürbar etwas bringen (Ziel, Schutz, Reparatur, Platz machen)
    if (here !== null && best.a && best.a.act === 'wait' && best.a.to !== u.i && sense.get(best.a.to) - here < (W.still === undefined ? 20 : W.still) && !nearer(best.a.to)) best = { score: here, prio: best.prio, a: { id: u.id, to: u.i, act: 'wait' } };
    if (u.in && best.score < W.prog * progress(u.i) * 0.9 + 25 + tired(u) * 1.2) return null; // an Bord bleiben
    return best.a ? best : null;
  }

  // Grundmischung, gegen die gebaut wird, solange der Gegner noch wenig zeigt
  const EXPECT = { inf: 0.5, tank: 1, art: 0.35, spz: 0.2, heli: 0.4, bomb: 0.15, cru: 0.4, sub: 0.25, bat: 0.3 };
  function planBuild(ctx) {
    if (ctx.s.mode === 'armee') return null;
    const { s, m, me, W } = ctx, sites = m.buildings.filter(i => TILES[m.t[i]].builds && s.owner[i] === me && !s.occ[i]);
    const ships = s.wing ? s.units.filter(u => u.owner === me && ['nav', 'torp'].some(t => R.canLaunch(s, u, t))) : []; // Träger, die an Bord bauen können
    if (!sites.length && !ships.length) return null;
    const mine = s.units.filter(u => u.owner === me), foes = s.units.filter(u => u.owner !== me), count = t => mine.filter(u => u.type === t).length;
    const mix = {}; let total = 0;
    for (const t in EXPECT) { const w = EXPECT[t] * 700 * (UNITS[t].cls === 'sea' ? m.sea : 1); mix[t] = w; total += w; }
    for (const u of foes) { const w = value(u) * 1.6; mix[u.type] = (mix[u.type] || 0) + w; total += w; }
    const money = s.money[me], gain = R.income(s, me), lam = Math.max(0.06, Math.min(0.42, 0.42 - (money - 1500) / 9000));
    const seats = 2 * count('boat') + count('thel'), queue = mine.filter(u => UNITS[u.type].captures && !u.in && u.hp > 0 && !ctx.goal.has(u)).length, ferries = count('thel') + count('boat'), wings = mine.filter(u => UNITS[u.type].cls === 'air' && UNITS[u.type].max).length;
    // Transportbedarf: freie Gebäude zählen voll, gegnerische nur wenig; leere Transporter zuerst füllen
    const isFerry = u => UNITS[u.type].carry && UNITS[u.type].carry !== 'air' && UNITS[u.type].cls !== 'land';
    const freeFar = ctx.remote.filter(b => s.owner[b] < 0).length, load = freeFar + (ctx.win ? 0.5 : 0.25) * (ctx.remote.length - freeFar);
    const idle = mine.filter(u => isFerry(u) && !R.cargoOf(s, u).length).length, aboard = mine.filter(u => u.in && UNITS[u.type].captures).length;
    // Lücken: Welche gegnerischen Truppen (Luft, See, Fahrzeuge, Fußvolk) kann die eigene Armee noch nicht beantworten?
    const group = e => UNITS[e.type].cls !== 'land' ? UNITS[e.type].cls : UNITS[e.type].kind === 'foot' ? 'foot' : 'land', packs = {};
    for (const e of foes) if (UNITS[e.type].max) { const g = packs[group(e)] = packs[group(e)] || { sum: 0, of: {}, near: false }; g.sum += value(e); g.of[e.type] = (g.of[e.type] || 0) + value(e); }
    const versus = (t, g) => { let v = 0; for (const e in g.of) v += g.of[e] / g.sum * Math.min(100, R.weapon({ type: t, ammo: 9 }, e)[0]) / 100; return v; };
    const useful = (t, i, k) => UNITS[t].cls !== 'land' ? (k === 'foot' ? 0.3 : 1) : (k === 'air' ? 0.75 : k === 'sea' ? 0.3 : foes.some(e => !e.in && group(e) === k && toTile(m, 'foot', e.i)[i] < FAR) ? 1 : 0);
    for (const k in packs) { const g = packs[k]; g.lack = g.sum * 1.15; for (const u of mine) if (UNITS[u.type].max) g.lack -= value(u) * versus(u.type, g) * useful(u.type, u.i, k); g.lack = Math.max(0, g.lack); }
    const answer = (t, i) => { let v = 0; for (const k in packs) if (k === 'air') v += Math.min(4000, packs[k].lack) / 1000 * versus(t, packs[k]) * useful(t, i, k); return v * Math.min(1, UNITS[t].cost / 1200) * (W.answer === undefined ? 260 : W.answer); };
    // Heimatverteidigung: gelandete Trupps nahe Hauptquartier oder Werken brauchen Gegner am Boden
    const base = m.buildings.filter(b => s.owner[b] === me && (m.t[b] === 'Q' || TILES[m.t[b]].builds)), close = (u, d) => base.some(b => toTile(m, 'foot', b)[u.i] <= d);
    const raid = foes.filter(e => !e.in && UNITS[e.type].captures && close(e, 9)).length + 0.5 * foes.filter(e => e.in && UNITS[e.type].captures && base.some(b => R.dist(m, b, e.i) <= 9)).length;
    const outer = [...ctx.raiders].filter(([e, v]) => e.hp > 0 && v >= 200 && (e.cap || s.round > 8) && !close(e, 9)).length; // Trupps an Städten weiter draußen
    const guard = raid ? Math.max(0, Math.min(3, raid - 0.7 * mine.filter(u => !u.in && UNITS[u.type].cls === 'land' && UNITS[u.type].max && u.hp > 40 && close(u, 9)).length)) : Math.min(1, 0.4 * outer * W.hold);
    // Schon vergebene Ziele, für die ein neuer Trupp trotzdem deutlich schneller wäre
    const when = new Map(); for (const [u, b] of ctx.goal) if (u.hp > 0) when.set(b, toTile(m, 'foot', b)[u.i] / UNITS[u.type].move);
    const late = b => (when.has(b) ? when.get(b) : 99) > 6, spot = new Map();
    let best = null, dream = null; const bags = new Map(); // Wundertüte: erwarteter Nutzen des Inhalts je Werk
    for (const [i, ship] of [...sites.map(i => [i, null]), ...ships.map(u => [u.i, u])]) for (const t in UNITS) {
      const U = UNITS[t]; if (U.only || (ship ? !U.deck : U.deck || TILES[m.t[i]].builds !== U.cls)) continue;
      let v;
      if (t === 'car') { const full = mine.filter(u => u.in && UNITS[u.type].cls === 'air' && R.onDeck(s, u)).length;
        if (wings < (s.wing ? 1 : 2) || count(t) >= (wings > 4 && full > 1 ? 2 : 1) || !ctx.homes.air.length) continue; // zweiter Träger erst, wenn der erste voll ist
        // nicht in einen beschossenen Hafen
        if (ctx.threats.reduce((n, { e, can }) => n + (e.hp > 0 && can[i] ? R.damage(s, e, { type: t, owner: me, hp: 100, i }, e.hp, i) : 0), 0) >= 35) continue;
        v = (W.deck === undefined ? 700 : W.deck) * m.sea + 110 * Math.min(4, wings); }
      else if (U.carry) { if (t === 'thel' && !ctx.remote.length && ctx.afar >= 4 && ferries < Math.min(W.lift, ctx.afar / 4)) v = 700; else if (t !== 'thel' || !ctx.remote.length || ferries >= Math.min(Math.max(3, Math.min(6, Math.ceil(load / 4))), Math.ceil(load / 3)) || (ferries && queue <= idle)) continue; else v = (ferries ? 600 : 800) * Math.max(0.6, W.expand); }
      else {
        let eff = 0, vul = 0;
        for (const e in mix) { const w = mix[e] / total; eff += w * Math.min(100, R.weapon({ type: t, ammo: 9 }, e)[0]) / 100 * UNITS[e].cost; vul += w * Math.min(100, R.weapon({ type: e, ammo: 9 }, t)[0]) / 100 * U.cost; }
        v = eff - 0.5 * vul + U.cost * 0.3;
        if (U.cls === 'land') {
          const front = ctx.foeHQ === undefined || toTile(m, U.kind, ctx.foeHQ)[i] < FAR;
          if (!front) v *= foes.some(e => !e.in && UNITS[e.type].cls === 'land' && toTile(m, 'foot', e.i)[i] < FAR) ? 0.7 : 0.12;
        }
        if (U.cls === 'sea') v = v * (0.7 + 0.6 * m.sea) + (mine.filter(u => UNITS[u.type].cls === 'sea' && u.type !== 'boat').length < 3 ? 260 * m.sea : 0);
        if (U.cls === 'air' && wings < 2 * ctx.decks.length + 1) v += W.wing === undefined ? 200 : W.wing; // Decks nicht leer lassen
        v += answer(t, i);
        if (guard && U.cls === 'land' && base.some(b => toTile(m, 'foot', b)[i] <= 9)) v += guard * (W.guard === undefined ? 220 : W.guard) * Math.min(1, R.weapon({ type: t, ammo: 9 }, 'inf')[0] / 75);
        v -= lam * U.cost + count(t) * U.cost * 0.07;
        if (U.captures) { // Eine Stadt bringt jede Runde Geld: früh besetzen lohnt mehr als jeder Panzer
          let top = 0;
          for (const b of ctx.open) {
            if (ctx.claimed.has(b) && !late(b) || ctx.booked.has(b)) continue;
            const f = toTile(m, 'foot', b)[i]; if (f >= FAR) continue;
            const g = (s.owner[b] < 0 ? 1 + 0.25 * ctx.early : 0.12) * (m.t[b] === 'C' ? 75 : 95) * Math.max(0, 11 - f / U.move);
            if (g > top) { top = g; if (t === 'inf') spot.set(i, b); }
          }
          if (ctx.remote.length && queue < 2 * idle && queue + aboard < Math.ceil(load)) top = Math.max(top, freeFar > aboard + queue ? 480 : 200);
          v += W.expand * top * (t === 'inf' ? 1 : 0.35);
          if (!top && ctx.remote.length && v < 60) continue; // kein Trupp ohne Aufgabe auf die Insel stellen
        }
      }
      if (ctx.style.like[t]) v += W.flair * ctx.style.like[t] * 3 / (3 + count(t)); // Vorliebe lässt nach, je mehr davon schon da sind
      if (W.noise) v += (ctx.rng() - 0.5) * W.noise;
      if (W.dna && W.dna.has('b' + i)) v += 2 * quirk(W.dna.get('b' + i), t.charCodeAt(0) * 31 + t.length + t.charCodeAt(1));
      const B = s.mode === 'tuete' && !ship ? R.BAGS[U.cls] : null;
      if (B) { const all = Object.values(B.of).reduce((a, b) => a + b); bags.set(i, (bags.has(i) ? bags.get(i) : -lam * B.cost) + B.of[t] / all * Math.max(0, v + lam * U.cost)); if (t !== 'inf') continue; }
      const o = { v, i, type: t, ship };
      if (!dream || v > dream.v) dream = o;
      if ((ship ? R.canLaunch(s, ship, t) : R.canBuild(s, i, t)) && (!best || v > best.v)) best = o;
    }
    for (const [i, v] of bags) if (R.canBuild(s, i, 'box') && (!best || v > best.v)) best = { v, i, type: 'box', ship: null };
    if (!best || best.v < 0) return null;
    if (best.type === 'box') return { act: 'build', i: best.i, type: 'box' };
    // Auf eine deutlich bessere Einheit sparen
    if (W.save && s.mode !== 'tuete' && dream.v > best.v * 1.5 && UNITS[dream.type].cost <= money + gain && !UNITS[best.type].captures && foes.length <= mine.length) return null;
    if (UNITS[best.type].captures) ctx.booked.add(spot.has(best.i) ? spot.get(best.i) : -1 - best.i);
    return { act: 'build', i: best.i, type: best.type, ...(best.ship ? { deck: best.ship.id } : {}) };
  }

  function apply(s, a) {
    if (a.act === 'power') return R.usePower(s);
    if (a.act === 'build') return a.deck ? R.launch(s, a.deck, a.type) : R.build(s, a.i, a.type);
    return R.perform(s, a);
  }

  // Spielt den ganzen Zug des aktuellen Spielers auf s und gibt die Aktionen zurück.
  function playTurn(s, W, rng) {
    const acts = [], run = a => { acts.push(a); return apply(s, a); };
    if (W.power !== false && R.canPower(s)) run({ act: 'power' });
    const ctx = context(s, W, rng), plans = new Map(), me = s.turn;
    while (s.winner < 0) {
      let best = null;
      for (const u of s.units) {
        if (u.owner !== me || u.done || (u.in && !R.onDeck(s, u))) continue;
        if (!plans.has(u)) plans.set(u, planUnit(ctx, u));
        const p = plans.get(u); if (!p) continue;
        const rank = p.prio > -1000 ? p.prio + 1e4 : p.score;
        if (!best || rank > best.rank) best = { rank, u, p };
      }
      if (!best) break;
      const { u, p } = best, touched = [u.i, p.a.to], foe = p.a.target && s.units.find(e => e.id === p.a.target);
      if (foe) touched.push(foe.i);
      if (p.a.drops) for (const d of p.a.drops) touched.push(d.to);
      const res = run(p.a); plans.delete(u); ctx.waiting.delete(u);
      if (res && res.flip) { ctx.foes = ctx.foes.filter(e => e.owner !== me); ctx.threats = ctx.threats.filter(x => x.e.owner !== me); }
      for (const v of plans.keys()) { const U = UNITS[v.type], d = R.moveOf(s, v) + Math.max(1, U.max) + 1; if (touched.some(i => R.dist(ctx.m, i, v.i) <= d)) plans.delete(v); }
    }
    for (let b; s.winner < 0 && (b = planBuild(ctx));) run(b);
    return acts;
  }

  function evaluate(s, me) {
    if (s.winner >= 0) return s.winner === me ? 1e6 - s.round : -1e6;
    const m = R.getMap(s.map), hq = m.buildings.find(i => m.t[i] === 'Q' && s.owner[i] !== me);
    const walk = [[], []];
    const poor = s.mode === 'armee', bird = s.mode === 'ente' ? s.units.find(u => u.owner !== me && UNITS[u.type].only) : null, goal = bird ? bird.i : hq; // ohne Bau zählt fast nur die Armee
    let v = (s.money[me] - s.money[1 - me]) * (poor ? 0.05 : 0.85) + (s.meter[me] - s.meter[1 - me]) * 0.12;
    for (const u of s.units) {
      const k = u.owner === me ? 1 : -1, U = UNITS[u.type];
      v += k * (k > 0 && !U.only ? U.cost : worthOf(s, u)) * (0.12 + 0.88 * u.hp / 100);
      if (u.cap) v += k * capValue(m.t[u.i]) * u.cap / (2 * R.capNeed(m, u.i));
      if (U.captures && !u.in) walk[k > 0 ? 0 : 1].push(u);
      if (U.carry === 'air') { if (k > 0) { let d = 40; for (const e of s.units) if (e.owner !== me && !e.in) d = Math.min(d, R.dist(m, e.i, u.i)); v -= 12 * Math.max(0, d - 8) + 25 * Math.max(0, 5 - d); } }
      else if (k > 0 && goal !== undefined && !U.captures && !U.only) v -= R.dist(m, u.i, goal) * (4 + U.cost * 0.008);
    }
    // Besetzte Werke bringen keinen Nachschub
    if (!poor) for (const i of m.buildings) if (TILES[m.t[i]].builds && s.owner[i] >= 0 && s.occ[i] && s.occ[i].owner !== s.owner[i]) v += (s.owner[i] === me ? -1 : 1) * LEVELS.schwer.W.jam;
    const worth = poor ? 110 : Math.max(450, 650 - s.round * 10); // Einkommen der kommenden Runden
    for (const i of m.buildings) {
      const w = worth + (m.t[i] === 'C' || poor ? 0 : 350), o = s.owner[i], f = toTile(m, 'foot', i);
      if (o >= 0) v += (o === me ? 1 : -1) * w;
      for (const q of [0, 1]) if (o !== (q ? 1 - me : me)) { // wer steht schon bereit, es zu nehmen?
        let d = FAR; for (const u of walk[q]) d = Math.min(d, f[u.i] / UNITS[u.type].move);
        if (d < 12) v += (q ? -1 : 1) * w * (o < 0 ? 0.55 : 0.3) / (1.5 + d);
      }
    }
    return v;
  }

  const random = seed => () => { seed = (Math.imul(seed, 48271) + 11) & 0x7fffffff; return seed / 0x7fffffff; };
  // Generator: rechnet in Häppchen, damit die Oberfläche flüssig bleibt. over() beendet die Suche vorzeitig.
  function* think(s, level = 'schwer', over = () => false) {
    s = blind(s); if (s.luck) s.luck = 1 + (s.luck * 31 + 977) % 99991; // Den Inhalt der Wundertüten kennt sie nicht
    const L = LEVELS[level], me = s.turn, seed = s.round * 977 + me * 31 + s.units.length + (s.seed || 0) % 99991 * 13;
    if (!L.search) return playTurn(R.clone(s), L.W, random(seed));
    const base = L.W, tries = [{}, { fear: 0.2 }, { fear: 0.95 }, { atk: 1.9, care: 0.6 }, { prog: 1.3, fear: 0.35 }, { fear: 1.6, care: 1.1 }, { prog: 0.5 }, { expand: 0.4 }, { expand: 1.7 }, { push: 80 }, { early: 0, deny: 0 }, { block: 2 }];
    if (R.canPower(s)) tries.push({ power: false }, { power: false, fear: 0.95 });
    const m = R.getMap(s.map), dice = random(seed + 4711), genes = s.units.filter(u => u.owner === me).map(u => u.id).concat(m.buildings.filter(i => s.owner[i] === me && TILES[m.t[i]].builds).map(i => 'b' + i));
    let best = null, n = 0;
    while (n < L.search) {
      // Nach den Grundstrategien wird der bisher beste Zug weiterentwickelt: je Versuch ändern nur wenige Einheiten ihr Verhalten, Verbesserungen bleiben.
      let W;
      if (n < tries.length) W = { ...base, ...tries[n] };
      else {
        const dna = new Map(best.W.dna || []);
        for (let k = 1 + (n % 3); k > 0; k--) { const g = genes[dice() * genes.length | 0]; if (dna.has(g) && dice() < 0.3) dna.delete(g); else dna.set(g, [dice() * 1e9 | 0, 80 + dice() * 500]); }
        W = { ...best.W, dna };
      }
      const c = R.clone(s), acts = playTurn(c, W, random(seed + n * 7919));
      let v;
      if (c.winner < 0) {
        // Antwort des Gegners in zwei Spielarten: vorsichtig und aggressiv. Es zählt vor allem die schlimmere.
        R.endTurn(c);
        const d = R.clone(c);
        playTurn(c, base, random(seed)); playTurn(d, { ...base, fear: 0.15, atk: 1.6 }, random(seed));
        for (const x of [c, d]) for (let k = 0; k < L.depth && x.winner < 0; k++) { R.endTurn(x); if (x.winner < 0) playTurn(x, base, random(seed + k)); }
        for (const x of [c, d]) if (x.winner < 0) R.endTurn(x);
        const x = evaluate(c, me), y = evaluate(d, me);
        v = Math.min(x, y) * 0.7 + Math.max(x, y) * 0.3;
      } else v = evaluate(c, me);
      if (!best || v > best.v) best = { v, acts, W };
      n++;
      if (v > 9e5) break;
      yield n;
      if (n >= 4 && over()) break;
    }
    return best.acts;
  }
  // Im Nebel plant die KI nur mit dem, was sie sieht: verborgene Einheiten kommen in ihrer Rechnung nicht vor.
  function blind(s) {
    const c = R.clone(s); if (!s.fog) return c;
    c.units = c.units.filter(u => u.owner === s.turn || (u.in ? R.sees(s, s.units.find(t => t.id === u.in)) : R.sees(s, u)));
    const here = new Set(c.units.map(u => u.id)), full = new Set(c.units.filter(u => !u.in).map(u => u.i));
    for (const g of Object.values((s.memo || [])[s.turn] || {})) if (!here.has(g.id) && !full.has(g.i) && s.round - g.round <= 5) { full.add(g.i); c.units.push({ ...g, ghost: true }); }
    c.fog = false; c.view = null; return R.rebuild(c);
  }
  // Merkt sich selbst gesichtete Gegner mit letzter Position; streicht sie, wenn das Feld inzwischen leer gesehen wurde.
  function remember(s) {
    if (!s.fog || s.winner >= 0) return;
    s.memo = s.memo || [{}, {}]; const M = s.memo[s.turn];
    for (const id in M) if (s.view[M[id].i] === 2 || (s.view[M[id].i] && R.spots(s, s.view, M[id]))) delete M[id];
    for (const u of s.units) if (u.owner !== s.turn && !u.in && R.sees(s, u)) M[u.id] = { ...u, done: false, round: s.round };
  }
  function valid(s, a) { if (!s.fog && s.mode !== 'tuete') return true; // Nebel und Wundertüten können den Plan überholen
    try { apply(R.clone(s), a); return true; } catch (e) { return false; } }
  // Ganzer Zug auf dem echten Stand, mit neuer Planung nach Überraschungen (für Tests und Turniere)
  const seen = s => s.fog ? s.units.filter(u => u.owner !== s.turn && !u.in && R.sees(s, u)).length : 0;
  function run(s, level, onAct = () => {}) {
    remember(s); let acts = decide(s, level), looks = 0;
    for (let n = 0; n < acts.length && s.winner < 0; n++) {
      if (!valid(s, acts[n])) { acts = decide(s, level); n = -1; continue; }
      const before = seen(s), r = apply(s, acts[n]); onAct(acts[n], r); remember(s);
      if (s.fog && s.winner < 0 && ((r && r.ambush) || (seen(s) > before && looks++ < 3))) { acts = decide(s, level); n = -1; }
    }
  }
  // Aussichtslos? Einmal je eigenem Zug fragen: ab Runde 8 und drei Züge in Folge weit unterlegen, gerechnet nur mit dem, was die Seite sieht.
  // Die Schwelle ist an Partien KI gegen KI gemessen: Dort hat keine so unterlegene Seite das Spiel noch gedreht.
  function hopeless(s) {
    const me = s.turn, c = blind(s), m = R.getMap(s.map), own = p => m.buildings.filter(i => s.owner[i] === p).length;
    const army = p => c.units.reduce((v, u) => v + (u.owner === p ? UNITS[u.type].cost * u.hp / 100 : 0), !(s.mode === 'armee') && (p === me || !s.fog) ? s.money[p] : 0);
    const last = s.mode === 'armee'; // ohne Nachschub entscheidet allein die Armee
    const nearWin = s.units.some(u => u.owner === me && u.cap && m.t[u.i] === 'Q' && s.owner[u.i] !== me);
    const bad = s.round >= (last ? 5 : 8) && !nearWin && army(me) <= army(1 - me) * (last ? 0.3 : 0.4) && (last || own(me) <= own(1 - me) * 0.6);
    s.doom = [0, 1].map(p => p === me ? (bad ? ((s.doom || [])[p] || 0) + 1 : 0) : (s.doom || [])[p] || 0);
    return s.doom[me] >= 3;
  }
  function decide(s, level) { const g = think(s, level); let r; do r = g.next(); while (!r.done); return r.value; }

  const AI = { LEVELS, think, decide, run, seen, blind, remember, valid, apply, playTurn, evaluate, hopeless, STYLES, styleOf };
  if (typeof module !== 'undefined') module.exports = AI; else root.AI = AI;
})(this);
