const test = require('node:test'), assert = require('node:assert');
const R = require('../src/rules.js');
const blank = (map = 'tal', cos = ['falk', 'falk']) => { const s = R.newGame(map, cos); s.units = []; return R.rebuild(s); };
const at = (s, x, y) => y * R.getMap(s.map).w + x;

test('Karten: rechteckig, symmetrisch, Startfelder gültig, Häfen am Wasser', () => {
  for (const d of [...R.MAPS, ...R.OLD]) {
    const m = R.getMap(d.id);
    assert.ok(m.rows.every(r => r.length === m.w), d.id + ' ' + m.rows.map(r => r.length));
    for (const [x, y] of d.own) assert.ok(R.TILES[m.t[y * m.w + x]].building, `${d.id} ${x},${y}`);
    for (const [t, x, y] of d.units) assert.ok(m.cost[R.UNITS[t].kind][y * m.w + x], `${d.id} ${t}`);
    m.t.forEach((c, i) => { if (c === 'H') assert.ok(m.nb[i].some(n => '~o'.includes(m.t[n]))); });
    assert.equal(m.t.filter(c => c === 'Q').length, 2);
  }
});
test('Stadt braucht zwei Züge, HQ drei und gewinnt', () => {
  const s = blank(), q = at(s, 16, 10), u = R.addUnit(s, 'inf', 0, q); R.addUnit(s, 'inf', 1, at(s, 9, 9));
  R.perform(s, { id: u.id, to: q, act: 'capture' }); assert.equal(s.winner, -1);
  u.done = false; R.perform(s, { id: u.id, to: q, act: 'capture' }); assert.equal(s.winner, -1);
  u.done = false; R.perform(s, { id: u.id, to: q, act: 'capture' }); assert.equal(s.winner, 0);
  const z = blank(), c = at(z, 13, 0), v = R.addUnit(z, 'inf', 0, c); R.addUnit(z, 'inf', 1, at(z, 9, 9));
  R.perform(z, { id: v.id, to: c, act: 'capture' }); v.done = false; assert.ok(R.perform(z, { id: v.id, to: c, act: 'capture' }).captured);
});
test('Vorschau gleich Ergebnis, Munition sinkt, ohne Munition nur MG', () => {
  const s = blank(), a = R.addUnit(s, 'tank', 0, at(s, 5, 2)), d = R.addUnit(s, 'tank', 1, at(s, 6, 2));
  const f = R.forecast(s, a, d); assert.equal(f.hit, 54);
  R.perform(s, { id: a.id, to: a.i, act: 'attack', target: d.id });
  assert.equal(d.hp, 46); assert.equal(a.hp, 100 - f.back); assert.equal(a.ammo, 7);
  a.ammo = 0; assert.ok(R.weapon(a, 'tank')[0] < 10);
});
test('Artillerie: nur aus dem Stand, kein Konter; U-Boot nur für Kreuzer und U-Boot angreifbar', () => {
  const s = blank(), a = R.addUnit(s, 'art', 0, at(s, 5, 2)), d = R.addUnit(s, 'tank', 1, at(s, 8, 2));
  assert.equal(R.targets(s, a, a.i).length, 1); assert.equal(R.targets(s, a, at(s, 6, 2)).length, 0); assert.equal(R.forecast(s, a, d).back, 0);
  for (const t in R.UNITS) assert.equal(!!R.weapon({ type: t, ammo: 9 }, 'sub')[0], t === 'cru' || t === 'sub', t);
});
test('Landungsschiff lädt am Strand und setzt am anderen ab', () => {
  const s = blank('bucht'), b = R.addUnit(s, 'boat', 0, at(s, 5, 3)), t = R.addUnit(s, 'tank', 0, at(s, 4, 3)); R.addUnit(s, 'inf', 1, at(s, 20, 12));
  R.perform(s, { id: t.id, to: b.i, act: 'load' }); assert.equal(t.in, b.id);
  assert.equal(R.drops(s, b, at(s, 7, 4)).length, 0);
  R.perform(s, { id: b.id, to: at(s, 8, 3), act: 'wait' }); b.done = false;
  const shore = at(s, 11, 3), dr = R.drops(s, b, shore); assert.ok(dr.length);
  R.perform(s, { id: b.id, to: shore, act: 'unload', drops: [dr[0]] }); assert.equal(t.in, 0); assert.equal(s.occ[dr[0].to], t);
});
test('Versenkter Transporter nimmt Ladung mit', () => {
  const s = blank('bucht'), b = R.addUnit(s, 'boat', 0, at(s, 6, 4)), t = R.addUnit(s, 'inf', 0, at(s, 5, 3)); R.addUnit(s, 'inf', 0, at(s, 2, 2));
  t.in = b.id; R.rebuild(s); b.hp = 10; const c = R.addUnit(s, 'sub', 1, at(s, 7, 4)); s.turn = 1;
  R.perform(s, { id: c.id, to: c.i, act: 'attack', target: b.id }); assert.equal(s.units.length, 2);
});
test('Zusammenlegen, Versorgen, Treibstoffmangel', () => {
  const s = blank(), a = R.addUnit(s, 'tank', 0, at(s, 5, 2)), b = R.addUnit(s, 'tank', 0, at(s, 6, 2)); R.addUnit(s, 'inf', 1, at(s, 12, 9));
  a.hp = 40; b.hp = 30; R.perform(s, { id: a.id, to: b.i, act: 'merge' }); assert.equal(b.hp, 70); assert.ok(b.done);
  const v = R.addUnit(s, 'apc', 0, at(s, 7, 2)); b.fuel = 3; b.ammo = 0;
  R.perform(s, { id: v.id, to: v.i, act: 'supply' }); assert.equal(b.ammo, 8); assert.equal(b.fuel, 70);
  const j = R.addUnit(s, 'jet', 0, at(s, 8, 8)); j.fuel = 4; R.endTurn(s); const lost = R.endTurn(s); assert.equal(lost.length, 1); assert.ok(!s.units.includes(j));
});
test('Speichern und Laden ergibt denselben Zustand', () => {
  const s = R.newGame('inseln', ['voss', 'kade']); assert.equal(R.save(R.load(R.save(s))), R.save(s));
});
test('KI-Züge aller Stufen sind auf dem echten Stand gültig, auch mit Fähigkeit', () => {
  const AI = require('../src/ai.js'); AI.LEVELS.brutal.search = 6; let powers = 0;
  for (const d of R.MAPS) for (const lv of ['normal', 'schwer', 'brutal']) {
    let s = R.newGame(d.id, ['voss', 'kade']);
    while (s.winner < 0 && s.round <= 16) {
      const before = R.save(s), acts = AI.decide(s, lv); assert.equal(R.save(s), before);
      for (const a of acts) { if (a.act === 'power') powers++; AI.apply(s, a); }
      R.endTurn(s); s = R.load(R.save(s));
      const pos = s.units.filter(u => !u.in).map(u => u.i); assert.equal(new Set(pos).size, pos.length);
      assert.ok(s.units.every(u => u.hp > 0 && u.hp <= 100 && u.fuel >= 0 && u.ammo >= 0) && s.money.every(x => x >= 0));
    }
  }
  assert.ok(powers > 0);
});
test('Musik: Takte sind voll, Akkorde und Melodie passen zusammen', () => {
  const M = require('../src/music.js'); assert.deepEqual(Object.keys(M.SONGS).sort(), ['menu', ...Object.keys(R.COS)].sort());
  for (const [id, S] of Object.entries(M.SONGS)) {
    assert.equal(S.bars.length, S.harm.length, id);
    S.bars.forEach((b, i) => { assert.equal(b.reduce((a, n) => a + n.len, 0), S.bar, `${id} Takt ${i + 1}`); assert.ok(S.harm[i].some(x => (b[0].n - x) % 12 === 0), `${id} Takt ${i + 1} beginnt akkordfremd`); });
    for (const k of ['kick', 'snare', 'hat', 'bass', 'arp']) assert.equal(S[k].length, S.bar, id + ' ' + k);
  }
});
test('Artillerie: schießt aus dem Stand auf 2–3 Felder, nicht nach dem Fahren', () => {
  const s = R.newGame('tal', ['brandt', 'falk']), m = R.getMap('tal'), a = s.units.find(u => u.owner === 0), e = s.units.find(u => u.owner === 1);
  s.units = [a, e]; s.occ.fill(null); a.type = 'art'; a.ammo = 7;
  const at = [...Array(m.n).keys()].filter(i => m.t[i] === '#')[0]; a.i = at; s.occ[at] = a;
  for (let i = 0; i < m.n; i++) { const d = R.dist(m, at, i); if (d < 1 || d > 5) continue; e.i = i; s.occ[i] = e; assert.equal(R.targets(s, a, at).length, d >= 2 && d <= 3 ? 1 : 0, 'Abstand ' + d); for (const j of R.reach(s, a).list) if (j !== at) assert.equal(R.targets(s, a, j).length, 0); s.occ[i] = null; }
});
test('Frühere Karten: gleicher Zugang, Panzer erreicht das gegnerische HQ, alle Gebäude erreichbar', () => {
  for (const id of ['pass', 'stadt', 'delta', 'atoll', 'festung']) {
    const m = R.getMap(id), d = R.OLD.find(x => x.id === id), hq = m.t.indexOf('Q');
    const flood = (from, k) => { const seen = new Set([from]), q = [from]; for (const i of q) for (const n of m.nb[i]) if (m.cost[k][n] && !seen.has(n)) { seen.add(n); q.push(n); } return seen; };
    assert.equal(d.top.length, 8); assert.ok(flood(hq, 'tread').has(m.n - 1 - hq), id + ' HQ');
    const foot = flood(hq, 'foot'); if (id !== 'atoll') for (const b of m.buildings) assert.ok(foot.has(b), `${id} Gebäude ${b % m.w},${b / m.w | 0}`);
    const H = m.t.flatMap((c, i) => c === 'H' ? [i] : []); if (H.length) { const near = i => new Set(m.nb[i].flatMap(n => m.cost.ship[n] && m.t[n] !== 'H' ? [...flood(n, 'ship')] : [])); const a = H.map(near), n = H.length; for (let i = 0; i < n; i++) assert.ok(H.some((h, j) => (m.n - 1 - H[i]) !== H[i] && j !== i && a[i].has(h)), id + ' Flotten treffen sich'); }
    const s = R.newGame(id); assert.equal(new Set(s.units.map(u => u.i)).size, s.units.length);
  }
});
test('Flugzeugträger: landen, warten, mitfahren, starten und angreifen, sinkt mit Ladung', () => {
  const s = blank('bucht'), sea = (x, y) => at(s, x, y), c = R.addUnit(s, 'car', 0, sea(6, 4)), j = R.addUnit(s, 'bomb', 0, sea(6, 5)), t = R.addUnit(s, 'inf', 0, at(s, 2, 2)), e = R.addUnit(s, 'boat', 1, sea(12, 4));
  j.hp = 50; j.fuel = 20; j.ammo = 1; assert.ok(!R.canLoad(s, t, c.i));
  R.perform(s, { id: j.id, to: c.i, act: 'load' }); assert.equal(j.in, c.id); assert.throws(() => R.perform(s, { id: j.id, to: sea(7, 5), act: 'wait' }));
  R.endTurn(s); R.endTurn(s); assert.deepEqual([j.hp, j.fuel, j.ammo], [70, 90, 7]);
  R.perform(s, { id: c.id, to: sea(7, 4), act: 'wait' }); assert.equal(j.i, c.i); assert.equal(R.targets(s, j, j.i).length, 0);
  assert.throws(() => R.perform(s, { id: j.id, to: j.i, act: 'wait' }));
  const z = R.load(R.save(s)); assert.ok(R.onDeck(z, z.units.find(u => u.id === j.id)));
  const r = R.perform(s, { id: j.id, to: sea(11, 4), act: 'attack', target: e.id }); assert.ok(r.hit > 50); assert.equal(j.in, 0); assert.equal(s.occ[c.i], c); assert.equal(s.occ[j.i], j);
  z.units.find(u => u.id === c.id).hp = 5; const k = R.addUnit(z, 'sub', 1, sea(8, 4)); z.turn = 1; R.perform(z, { id: k.id, to: k.i, act: 'attack', target: c.id }); assert.ok(!z.units.some(u => u.id === j.id));
});
test('Nebel: Sicht, Wald, Hinterhalt, keine verborgenen Ziele, Speichern', () => {
  const s = R.newGame('tal', ['brandt', 'falk'], { fog: true }), m = R.getMap('tal'); s.units = []; s.owner.fill(-1); s.view = null; R.rebuild(s);
  const road = y => at(s, 0, y), spz = R.addUnit(s, 'spz', 0, at(s, 3, 2)), foe = R.addUnit(s, 'inf', 1, at(s, 10, 2)), wood = R.addUnit(s, 'inf', 1, m.t.findIndex((c, i) => c === 't' && R.dist(m, i, at(s, 3, 2)) === 3));
  s.view = null; R.rebuild(s); assert.equal(m.t[at(s, 10, 2)], '#');
  assert.ok(!R.sees(s, foe)); assert.ok(!R.sees(s, wood)); assert.ok(R.sees(s, spz)); assert.equal(R.targets(s, spz, at(s, 9, 2)).length, 0);
  assert.ok(R.canStop(s, spz, foe.i)); const c = R.clone(s), r = R.perform(c, { id: spz.id, to: at(c, 11, 2), act: 'wait' });
  assert.ok(r.ambush); assert.equal(r.at, at(s, 9, 2)); assert.ok(R.sees(c, c.units.find(u => u.id === foe.id))); assert.equal(c.occ[r.at].id, spz.id); assert.ok(c.occ[r.at].done);
  assert.deepEqual(R.load(R.save(s)).view, s.view);
});
test('Nebel: KI schummelt nicht und spielt gültige Partien, auch mit Wetter', () => {
  const AI = require('../src/ai.js'); AI.LEVELS.brutal.search = 6; let sky = new Set(), traps = 0;
  for (const d of R.MAPS) for (const lv of ['normal', 'brutal']) {
    let s = R.newGame(d.id, ['voss', 'kade'], { fog: true, weather: true, seed: d.id.length * 13 });
    while (s.winner < 0 && s.round <= 7) {
      const z = R.clone(s); z.units = z.units.filter(u => u.owner === s.turn || R.sees(s, u.in ? s.units.find(t => t.id === u.in) : u)); R.rebuild(z);
      if (s.round === 6) assert.deepEqual(AI.decide(s, lv), AI.decide(z, lv), d.id);
      AI.run(s, lv, (a, r) => { if (r && r.ambush) traps++; }); R.endTurn(s); sky.add(s.sky); s = R.load(R.save(s));
      const pos = s.units.filter(u => !u.in).map(u => u.i); assert.equal(new Set(pos).size, pos.length);
    }
  }
  assert.ok(sky.size >= 3, [...sky].join()); assert.ok(traps > 0);
});
test('Wetter: ohne Schalter immer Sonne, Wirkung auf Bewegung, nie zweimal schlecht', () => {
  for (let r = 1; r < 60; r++) assert.equal(R.skyAt(0, r), 'sun');
  const all = new Set(); for (let w = 1; w < 40; w++) for (let r = 1; r < 40; r += 2) { const a = R.skyAt(w, r); all.add(a); if (a !== 'sun') assert.equal(R.skyAt(w, r + 2), 'sun'); } assert.equal(all.size, 4);
  const s = blank('bucht'), jet = R.addUnit(s, 'jet', 0, at(s, 8, 8)), tank = R.addUnit(s, 'tank', 0, at(s, 5, 0)), at1 = R.addUnit(s, 'at', 0, at(s, 0, 1));
  const n = R.reach(s, tank).list.length; s.sky = 'rain'; assert.ok(R.reach(s, tank).list.length < n); s.sky = 'storm'; assert.equal(R.moveOf(s, jet), 7); assert.equal(R.moveOf(s, tank), 6); s.sky = 'snow'; assert.equal(R.moveOf(s, at1), 1);
});
test('Karten für Land, Luft und See: Felsen nur aus der Luft, Strandinseln per Schiff', () => {
  for (const id of ['fronten', 'nordmeer', 'vulkan']) {
    const m = R.getMap(id), q = m.t.indexOf('Q'), walk = from => { const v = new Set([from]); for (const i of v) for (const n of m.nb[i]) if (m.cost.foot[n]) v.add(n); return v; };
    const home = walk(q); let rock = 0, isle = 0; for (const b of m.buildings) { const w = walk(b); if (home.has(b) || w.has(m.n - 1 - q)) continue; [...w].some(i => m.cost.lander[i]) ? isle++ : rock++; }
    assert.ok(rock >= 4, id + ' Felsen ' + rock); assert.ok(isle >= 2, id + ' Strandinsel ' + isle);
  }
});
test('KI: baut am Anfang auf und besetzt die freien Gebäude zügig, auch auf Inseln', () => {
  const AI = require('../src/ai.js');
  for (const [id, free] of [['tal', 4], ['stadt', 9], ['delta', 7], ['inseln', 3], ['vulkan', 9], ['nordmeer', 9]]) {
    const s = R.newGame(id), m = R.getMap(id);
    while (s.winner < 0 && s.round <= 9) { AI.run(s, 'schwer'); R.endTurn(s); }
    const left = m.buildings.filter(i => s.owner[i] < 0).length; assert.ok(left <= free, `${id}: noch ${left} frei`);
  }
});
test('Vorsprung: nur Seite 1, nur mit Schalter, bleibt beim Speichern erhalten', () => {
  const a = R.newGame('tal'), b = R.newGame('tal', ['brandt', 'falk'], { edge: true });
  assert.equal(R.income(a, 1), R.income(a, 0)); assert.equal(R.income(b, 0), R.income(a, 0)); assert.equal(R.income(b, 1), R.income(a, 1) * 1.25);
  const c = R.load(R.save(b)), d = R.clone(b); assert.equal(R.income(c, 1), R.income(b, 1)); assert.equal(R.income(d, 1), R.income(b, 1));
  const before = [b.money[0], b.money[1]]; R.endTurn(b); assert.equal(b.money[1] - before[1], R.income(b, 1)); const m0 = b.money[0]; R.endTurn(b); assert.equal(b.money[0] - m0, R.income(b, 0));
  const old = JSON.parse(R.save(a)); delete old.edge; assert.equal(R.income(R.load(JSON.stringify(old)), 1), R.income(a, 1));
});
test('Große Karten: jedes Gebäude ist für beide Seiten zu Fuß, per Schiff oder per Hubschrauber nehmbar', () => {
  assert.equal(R.MAPS.length, 14); assert.ok(!R.MAPS.some(d => R.OLD.some(o => o.id === d.id)));
  for (const { id } of R.MAPS) {
    const m = R.getMap(id), v = new Set([m.t.indexOf('Q')]); for (const i of v) for (const n of m.nb[i]) if (m.cost.foot[n]) v.add(n);
    const s = R.newGame(id), lift = s.units.some(u => u.type === 'thel' || u.type === 'boat') || m.buildings.some(i => s.owner[i] === 0 && 'HA'.includes(m.t[i])); // Start- oder baubarer Transporter
    for (const b of m.buildings) assert.ok(v.has(b) || lift, `${id}: ${b} unerreichbar`);
    assert.ok(m.n > 26 * 16, id + ' ist größer als die bisherigen Karten');
    assert.equal(v.has(m.n - 1 - m.t.indexOf('Q')), !['archipel', 'ozean'].includes(id));
    const H = m.buildings.filter(i => m.t[i] === 'H'), sea = new Set(H.slice(0, 1)); for (const i of sea) for (const n of m.nb[i]) if (m.cost.ship[n]) sea.add(n);
    assert.ok(H.every(i => sea.has(i)), id + ': alle Häfen am selben Meer');
    for (const b of m.buildings) if (!v.has(b)) { const w = new Set([b]); for (const i of w) for (const n of m.nb[i]) if (m.cost.foot[n]) w.add(n); assert.ok(id === 'archipel' || [...w].some(i => m.t[i] === 'b' && m.nb[i].some(n => sea.has(n))), `${id}: kein Landestrand für ${b}`); }
  }
});
test('Neue große Karten: KI besetzt die freien Gebäude zügig', () => {
  const AI = require('../src/ai.js');
  for (const id of ['kanal', 'sicheln', 'krater', 'ozean', 'canyon', 'dschungel', 'wueste', 'laender', 'perlen', 'seen']) {
    const s = R.newGame(id), m = R.getMap(id);
    while (s.winner < 0 && s.round <= 15) { AI.run(s, 'schwer'); R.endTurn(s); }
    const left = m.buildings.filter(i => s.owner[i] < 0).length; assert.ok(left <= m.buildings.length / 4, `${id}: noch ${left} frei`);
  }
});
test('Alte Partie auf einer früheren Karte lässt sich laden und weiterspielen', () => {
  const s = R.load(R.save(R.newGame('bucht', ['voss', 'kade'], { seed: 3 }))); R.endTurn(s); assert.equal(s.turn, 1); assert.throws(() => R.getMap('gibtsnicht'));
});

// Freies Szenario auf Nordmeer: nur die angegebenen Einheiten, kein Geld
const AI = require('../src/ai.js');
function scene() {
  const s = R.newGame('nordmeer', ['brandt', 'falk'], { seed: 1 }), m = R.getMap(s.map);
  s.units = []; s.occ.fill(null); s.money = [0, 0];
  const sea = []; for (let i = 0; i < m.n; i++) if (m.t[i] === '~' || (m.cost.ship[i] && !m.buildings.includes(i))) sea.push(i);
  return { s, m, sea, add: (type, owner, i, o = {}) => Object.assign(R.addUnit(s, type, owner, i), { done: false }, o) };
}
test('KI: beschädigter Bomber landet auf dem Träger, statt in der Luft zu warten', () => {
  const { s, m, sea, add } = scene(), foe = m.buildings.find(i => m.t[i] === 'Q' && s.owner[i] === 1);
  const at = sea.slice().sort((a, b) => R.dist(m, b, foe) - R.dist(m, a, foe))[0], air = m.nb[at][0];
  const car = add('car', 0, at), b = add('bomb', 0, air, { hp: 25 }); add('inf', 1, foe);
  AI.run(s, 'schwer');
  assert.equal(s.units.find(u => u.id === b.id).in, car.id);
});
test('KI: greift lieber den beladenen Träger an als einen Transporter', () => {
  const { s, m, sea, add } = scene();
  const at = sea.find(i => m.nb[i].filter(n => sea.includes(n)).length === 4), [a, b, c] = m.nb[at];
  const car = add('car', 1, a, { hp: 60 }), j = add('bomb', 1, a, { in: car.id }); s.occ[a] = car;
  const boat = add('boat', 1, b); const mine = add('bomb', 0, c);
  AI.run(s, 'schwer');
  assert.ok(!s.units.some(u => u.id === car.id), 'Träger versenkt'); assert.ok(!s.units.some(u => u.id === j.id)); assert.ok(s.units.some(u => u.id === boat.id));
});
test('KI: baut Luftabwehr gegen eine Luftflotte und keine überzähligen Transporthubschrauber', () => {
  const s = R.newGame('archipel', ['brandt', 'brandt'], { seed: 1 }), m = R.getMap(s.map);
  const free = []; for (let i = m.n - 1; i > 0 && free.length < 5; i--) if (!s.occ[i] && m.t[i] === '~') free.push(i);
  for (const i of free) R.addUnit(s, 'bomb', 1, i);
  s.money[0] = 3500; s.round = 12;
  const built = []; AI.run(s, 'schwer', a => { if (a.act === 'build') built.push(a.type); });
  assert.ok(built.some(t => ['jet', 'cru', 'aa'].includes(t)), built.join());
  assert.ok(built.filter(t => t === 'thel').length <= 1, built.join());
});
test('KI: greift Infanterie an statt einen leeren Transporter, aber einen beladenen Transporter zuerst', () => {
  const run = full => {
    const s = blank('steppe'), m = R.getMap(s.map); s.money = [0, 0];
    const i = m.t.findIndex((c, j) => c === '.' && m.nb[j].length === 4 && m.nb[j].every(n => m.t[n] === '.'));
    assert.ok(i >= 0); const [a, b, c] = m.nb[i];
    R.addUnit(s, 'heli', 0, c); const inf = R.addUnit(s, 'inf', 1, a), apc = R.addUnit(s, 'apc', 1, b, false); apc.hp = 50;
    if (full) { const x = R.addUnit(s, 'inf', 1, b); x.in = apc.id; }
    s.occ[b] = apc; let hit = 0; AI.run(s, 'schwer', x => { if (x.act === 'attack') hit = x.target; });
    return hit === inf.id ? 'inf' : hit === apc.id ? 'apc' : 'nichts';
  };
  assert.equal(run(false), 'inf'); assert.equal(run(true), 'apc');
});
test('Bordflugzeuge: nur auf dem Träger, eins je Runde, nur bei freiem Platz und eingeschaltet', () => {
  const s = R.newGame('nordmeer', ['falk', 'falk'], { wing: true }), m = R.getMap(s.map), sea = m.t.findIndex((c, i) => c === '~' && !s.occ[i]);
  const car = R.addUnit(s, 'car', 0, sea); s.money[0] = 9000;
  const field = m.buildings.find(i => m.t[i] === 'A' && s.owner[i] === 0 && !s.occ[i]);
  if (field !== undefined) { assert.ok(!R.canBuild(s, field, 'nav')); assert.ok(R.canBuild(s, field, 'jet')); }
  assert.ok(!R.canLaunch(s, car, 'jet'));
  const a = R.launch(s, car.id, 'nav');
  assert.equal(s.money[0], 8100); assert.equal(a.in, car.id); assert.ok(a.done); assert.equal(s.occ[sea], car);
  assert.throws(() => R.launch(s, car.id, 'torp'));
  R.endTurn(s); assert.ok(!R.canLaunch(s, car, 'nav')); R.endTurn(s); // Zug des Gegners, dann wieder eigener
  assert.ok(!s.units.find(u => u.id === a.id).done); R.launch(s, car.id, 'torp');
  R.endTurn(s); R.endTurn(s); assert.ok(!R.canLaunch(s, car, 'nav'), 'Deck voll');
  R.perform(s, { id: a.id, to: m.nb[sea].find(n => !s.occ[n]), act: 'wait' }); assert.ok(R.canLaunch(s, car, 'nav'));
  s.wing = false; assert.ok(!R.canLaunch(s, car, 'nav'));
  const z = R.load(R.save(s)); assert.equal(z.units.length, s.units.length);
});
test('KI: baut Bordflugzeuge auf ihrem Träger und spielt gültige Partien damit', () => {
  const s = R.newGame('nordmeer', ['falk', 'falk'], { wing: true, seed: 2 }), m = R.getMap(s.map), sea = m.t.map((c, i) => i).filter(i => m.t[i] === '~' && !s.occ[i]);
  R.addUnit(s, 'car', 0, sea[0]); R.addUnit(s, 'car', 1, sea[sea.length - 1]); s.money = [6000, 6000]; let n = 0;
  while (s.winner < 0 && s.round <= 6) { AI.run(s, 'schwer', a => { if (a.deck) n++; }); R.endTurn(s); }
  assert.ok(n > 0);
});

// --- Aufgeben, neue Taktiken, Aufzeichnung ---
const Log = require('../src/partien.js');
test('Aufgeben: der andere gewinnt sofort, danach geht nichts mehr, bleibt beim Speichern erhalten', () => {
  const s = R.newGame('kanal', ['falk', 'falk']); R.resign(s); assert.equal(s.winner, 1); assert.ok(s.quit);
  assert.equal(R.load(R.save(s)).winner, 1); assert.deepEqual(R.endTurn(s), []); R.resign(s); assert.equal(s.winner, 1);
  const z = R.newGame('kanal'); R.endTurn(z); R.resign(z); assert.equal(z.winner, 0);
});
test('KI gibt nur auf, wenn sie drei Züge in Folge weit unterlegen ist', () => {
  const s = R.newGame('kanal', ['falk', 'falk']), m = R.getMap('kanal'), ask = () => { s.turn = 1; return AI.hopeless(s); };
  s.round = 12; for (let k = 0; k < 5; k++) assert.ok(!ask(), 'gleich stark');
  for (const i of m.buildings) if (s.owner[i] < 0) s.owner[i] = 0; s.money = [9000, 0];
  s.round = 5; for (let k = 0; k < 5; k++) assert.ok(!ask(), 'zu früh');
  s.round = 12; assert.ok(!ask()); assert.ok(!ask()); assert.ok(ask());
  s.money = [0, 9000]; assert.ok(!ask()); s.money = [9000, 0]; assert.ok(!ask(), 'zählt wieder von vorn');
  const hq = m.buildings.find(i => m.t[i] === 'Q' && s.owner[i] === 0), u = R.addUnit(s, 'inf', 1, hq); u.cap = 100; for (let k = 0; k < 5; k++) assert.ok(!ask(), 'kurz vor dem Sieg');
});
test('KI: stellt ein Fahrzeug auf ein gegnerisches Werk und blockiert dort den Bau', () => {
  const s = R.newGame('steppe', ['falk', 'falk']), m = R.getMap('steppe'), works = m.buildings.filter(i => 'FAH'.includes(m.t[i]) && s.owner[i] === 1);
  s.units = []; R.rebuild(s); s.money = [0, 5000]; const near = m.nb[works[0]].find(i => m.cost.tread[i]); R.addUnit(s, 'tank', 0, near); R.addUnit(s, 'inf', 1, m.buildings.find(i => m.t[i] === 'Q' && s.owner[i] === 1));
  AI.run(s, 'schwer'); const t = s.units.find(u => u.type === 'tank'); assert.ok(works.includes(t.i), 'steht auf ' + m.t[t.i]); R.endTurn(s); const kind = { F: 'inf', A: 'heli', H: 'cru' }[m.t[t.i]]; assert.ok(!R.canBuild(s, t.i, kind)); const free = R.load(R.save(s)); free.units = free.units.filter(u => u.type !== 'tank'); R.rebuild(free); assert.ok(R.canBuild(free, t.i, kind), 'ohne Blockade ginge es');
});
test('KI: greift den Trupp an, der ihr gerade eine Stadt nimmt', () => {
  const s = R.newGame('steppe', ['falk', 'falk']), m = R.getMap('steppe'); s.units = []; R.rebuild(s); s.money = [0, 0];
  const city = m.buildings.find(i => m.t[i] === 'C' && s.owner[i] === 0), away = m.buildings.find(i => m.t[i] === 'C' && s.owner[i] === 1);
  const thief = R.addUnit(s, 'inf', 1, city); thief.cap = 100; const from = m.t.findIndex((c, i) => c === '.' && R.dist(m, i, city) === 4); R.addUnit(s, 'tank', 0, from); R.addUnit(s, 'inf', 1, away);
  AI.run(s, 'schwer'); const e = s.units.find(u => u.id === thief.id); assert.ok(!e || e.hp < 100);
});
test('KI: Spielstile wechseln von Partie zu Partie, gleicher Stand ergibt gleichen Zug', () => {
  const m = R.getMap('kanal'), names = new Set(), first = new Set();
  for (let seed = 1; seed <= 40; seed++) { const s = R.newGame('kanal', undefined, { seed }); names.add(AI.styleOf(s, m).name); if (seed <= 8) { for (let k = 0; k < 10; k++) { AI.run(s, 'normal'); R.endTurn(s); } first.add(Log.sum(s)); } }
  assert.equal(names.size, AI.STYLES.length); assert.ok(first.size >= 6, 'verschiedene Eröffnungen: ' + first.size);
  for (let seed = 1; seed <= 20; seed++) assert.notEqual(AI.styleOf(R.newGame('steppe', undefined, { seed }), R.getMap('steppe')).name, 'Seemacht');
  const a = R.newGame('kanal', undefined, { seed: 7 }); assert.deepEqual(AI.decide(a, 'normal'), AI.decide(R.load(R.save(a)), 'normal'));
});
test('Aufzeichnung: Partie mit allen Zugarten lässt sich genau nachspielen', () => {
  for (const [id, fog, seed] of [['perlen', false, 4], ['ozean', true, 9], ['laender', false, 21]]) {
    const s = R.newGame(id, ['voss', 'kade'], { fog, weather: true, wing: true, seed }), rec = { start: R.save(s), acts: '' }, add = a => { rec.acts += Log.code(a) + ';'; }, kinds = new Set();
    while (s.winner < 0 && s.round <= 14) { AI.run(s, 'normal', a => { add(a); kinds.add(a.act); }); if (s.winner < 0) { R.endTurn(s); add({ act: 'end' }); } }
    if (s.winner < 0) { R.resign(s); add({ act: 'quit' }); }
    assert.equal(Log.sum(Log.replay(R, rec)), Log.sum(s), id); for (const k of ['wait', 'capture', 'attack', 'build']) assert.ok(kinds.has(k), k);
  }
});

// --- Spielmodi ---
const modes = Object.keys(R.MODES).filter(k => k !== 'klassik'), all = [...R.MAPS, ...R.SPECIAL];
test('Spielmodi: klassisch bleibt unverändert, Startaufstellung auf jeder Karte gültig und gespiegelt', () => {
  assert.equal(R.save(R.newGame('kanal', undefined, { seed: 3, mode: 'klassik' })), R.save(R.newGame('kanal', undefined, { seed: 3 }))); assert.ok(!R.save(R.newGame('kanal')).includes('mode'));
  for (const k of modes) { assert.ok(R.MODES[k].name && R.MODES[k].note && R.MODES[k].rule, k); if (R.MODES[k].map) assert.ok(R.SPECIAL.some(d => d.id === R.MODES[k].map)); }
  for (const { id } of all) for (const mode of modes) { const s = R.newGame(id, undefined, { mode, seed: 5 }), m = R.getMap(id); assert.equal(new Set(s.units.map(u => u.i)).size, s.units.length);
    for (const u of s.units) { assert.ok(m.cost[R.UNITS[u.type].kind][u.i], `${id} ${mode} ${u.type}`); const o = s.occ[m.n - 1 - u.i]; assert.ok(o && o.type === u.type && o.owner !== u.owner, 'gespiegelt'); } assert.equal(R.save(R.load(R.save(s))), R.save(s)); }
  for (const { id } of R.SPECIAL) { const m = R.getMap(id); assert.ok(m.n > 26 * 16); assert.ok(m.rows.every(r => r.length === m.w)); }
});
test('Letztes Aufgebot: kein Bau, auch nicht an Bord; nach Runde 25 gewinnt die stärkere Armee', () => {
  const s = R.newGame('ozean', undefined, { mode: 'armee', wing: true }), m = R.getMap('ozean'); s.money = [9999, 9999];
  assert.ok(s.units.length >= 40); for (const i of m.buildings) for (const t of [...Object.keys(R.UNITS), 'box']) assert.ok(!R.canBuild(s, i, t)); const car = R.addUnit(s, 'car', 0, m.t.findIndex((c, i) => c === '~' && !s.occ[i])); assert.ok(!R.canLaunch(s, car, 'nav')); s.units.pop(); R.rebuild(s);
  while (s.round < 25 || !s.turn) { for (const u of s.units) u.fuel = 99; R.endTurn(s); assert.equal(s.winner, -1); }
  const tie = R.load(R.save(s)); R.endTurn(tie); assert.equal(tie.winner, -1, 'Gleichstand geht weiter'); s.units.find(u => u.owner === 0 && u.type === 'tank').hp = 50; R.endTurn(s); assert.equal(s.winner, 1); assert.equal(s.points.length, 2);
});
test('Entenjagd: Ente schwimmt und läuft, ist nicht zu kaufen, ihr Verlust beendet die Partie', () => {
  const s = R.newGame('teich', undefined, { mode: 'ente' }), m = R.getMap('teich'), mine = s.units.find(u => u.type === 'ente' && !u.owner), his = s.units.find(u => u.type === 'ente' && u.owner); s.money = [9999, 9999];
  for (const i of m.buildings) assert.ok(!R.canBuild(s, i, 'ente')); const shore = m.t.findIndex((c, i) => c === '.' && m.nb[i].some(n => m.t[n] === '~')); s.occ[mine.i] = null; mine.i = shore; R.rebuild(s); const L = R.reach(s, mine).list.map(i => m.t[i]); assert.ok(L.includes('~') && L.includes('.'));
  const at = m.nb[his.i].find(i => !s.occ[i] && m.cost.foot[i]), k = R.addUnit(s, 'inf', 0, at); his.hp = 1; R.perform(s, { id: k.id, to: at, act: 'attack', target: his.id }); assert.equal(s.winner, 0); assert.ok(s.units.some(u => u.owner === 1), 'andere Truppen leben noch');
});
test('Entenjagd: KI erlegt die Ente, wenn sie kann, und bringt ihre eigene in Sicherheit', () => {
  const s = R.newGame('teich', undefined, { mode: 'ente' }), m = R.getMap('teich'), his = s.units.find(u => u.type === 'ente' && u.owner); his.hp = 8; const at = m.nb[his.i].find(i => !s.occ[i] && m.cost.tread[i]); const away = m.t.findIndex((c, i) => c === '.' && !s.occ[i] && m.cost.tread[i] && R.dist(m, i, at) >= 1 && R.dist(m, i, at) <= 2 && i !== at); R.addUnit(s, 'tank', 0, away);
  const c = R.load(R.save(s)); AI.run(c, 'schwer'); assert.equal(c.winner, 0);
  // Angeschlagene eigene Ente, ein schwerer Panzer rollt an: nach dem Zug der KI darf er sie nicht mehr erledigen können
  const z = R.newGame('teich', undefined, { mode: 'ente' }), own = z.units.find(u => u.type === 'ente' && !u.owner), spot = m.t.findIndex((c, i) => m.cost.tread[i] && !z.occ[i] && R.dist(m, i, own.i) === 4 && !R.TILES[c].building); own.hp = 25; const foe = R.addUnit(z, 'htank', 1, spot);
  const shot = s => { const e = s.units.find(u => u.id === foe.id), d = s.units.find(u => u.id === own.id); return e && R.reach(s, e).list.some(i => m.nb[i].includes(d.i)) && R.damage(s, e, d, e.hp) >= d.hp; };
  assert.ok(shot(z), 'Gefahr besteht'); AI.run(z, 'schwer'); R.endTurn(z); assert.ok(!shot(z), 'Ente in Sicherheit');
});
test('Wundertüte: fester Preis, jeder Inhalt kommt vor, wiederholbar, die KI kennt ihn nicht vorher', () => {
  const fresh = seed => { const s = R.newGame('kanal', undefined, { mode: 'tuete', seed }); s.units = s.units.filter(u => u.owner || u.type === 'inf'); s.money = [5000, 5000]; return R.rebuild(s); }, m = R.getMap('kanal');
  for (const [c, cls] of [['F', 'land'], ['A', 'air'], ['H', 'sea']]) { const got = new Set(), B = R.BAGS[cls]; let i; for (let seed = 1; seed <= 300; seed++) { const s = fresh(seed); i = m.buildings.find(b => m.t[b] === c && s.owner[b] === 0 && !s.occ[b]); const t = R.load(R.save(s)), u = R.build(s, i, 'box'); assert.equal(s.money[0], 5000 - B.cost); assert.equal(R.build(t, i, 'box').type, u.type); got.add(u.type); } assert.deepEqual([...got].sort(), Object.keys(B.of).sort()); }
  const s = fresh(1), f = m.buildings.find(b => m.t[b] === 'F' && s.owner[b] === 0); assert.ok(R.canBuild(s, f, 'inf') && !R.canBuild(s, f, 'tank')); assert.ok(!R.canBuild(R.newGame('kanal'), f, 'box'));
  let diff = 0; for (let seed = 1; seed <= 60; seed++) { const a = fresh(seed), acts = AI.decide(a, 'normal'), b = R.load(R.save(a)); let last = null; for (const x of acts) { const r = AI.apply(b, x); if (x.type === 'box') last = r; } if (last) { const c = R.load(R.save(a)); c.luck += 5; assert.deepEqual(AI.decide(c, 'normal').filter(x => x.act !== 'build'), acts.filter(x => x.act !== 'build')); diff++; } } assert.ok(diff > 10);
});
test('Überläufer: Besiegte wechseln genau einmal die Seite, auch beim Gegenschlag', () => {
  const s = R.newGame('steppe', undefined, { mode: 'ueber' }), m = R.getMap('steppe'), a = m.t.findIndex((c, i) => c === '.' && m.t[i + 1] === '.' && !s.occ[i] && !s.occ[i + 1]);
  const t = R.addUnit(s, 'tank', 0, a), e = R.addUnit(s, 'inf', 1, a + 1); e.hp = 10; const r = R.perform(s, { id: t.id, to: a, act: 'attack', target: e.id }); assert.ok(r.flip); assert.equal(e.owner, 0); assert.equal(e.hp, 40); assert.ok(e.done && s.units.includes(e));
  R.endTurn(s); const b = m.nb[e.i].find(i => !s.occ[i] && m.cost.tread[i]), h = R.addUnit(s, 'htank', 1, b); e.hp = 5; const q = R.perform(s, { id: h.id, to: b, act: 'attack', target: e.id }); assert.ok(!q.flip); assert.ok(!s.units.includes(e));
  const weak = R.addUnit(s, 'inf', 1, m.nb[t.i].find(i => !s.occ[i] && m.cost.foot[i])); weak.hp = 3; t.hp = 100; R.perform(s, { id: weak.id, to: weak.i, act: 'attack', target: t.id }); assert.equal(weak.owner, 0);
});
test('Kaffeerausch: drei Felder weiter, jede vierte Runde Kater, mehr Geld', () => {
  const s = R.newGame('steppe', ['falk', 'falk'], { mode: 'kaffee' }), n = R.newGame('steppe', ['falk', 'falk']), u = s.units.find(u => u.type === 'inf'), v = n.units.find(u => u.type === 'inf');
  assert.equal(R.moveOf(s, u), R.moveOf(n, v) + 3); s.round = 4; assert.equal(R.moveOf(s, u), R.moveOf(n, v) - 1); assert.equal(R.income(s, 0), R.income(n, 0) * 1.5);
});
test('Spielmodi: KI spielt überall gültige Partien, die sich genau nachspielen lassen', () => {
  for (const [mode, id, fog, seed] of [['armee', 'feld', false, 2], ['armee', 'perlen', true, 3], ['ente', 'teich', true, 4], ['tuete', 'ozean', false, 5], ['tuete', 'laender', true, 6], ['ueber', 'krater', true, 7], ['kaffee', 'sicheln', true, 8]]) {
    const s = R.newGame(id, ['voss', 'kade'], { mode, fog, weather: fog, wing: true, seed }), rec = { start: R.save(s), acts: '' }, add = a => { rec.acts += Log.code(a) + ';'; };
    while (s.winner < 0 && s.round <= 16) { AI.hopeless(s); AI.run(s, 'normal', add); if (s.winner < 0) { R.endTurn(s); add({ act: 'end' }); } }
    assert.equal(Log.sum(Log.replay(R, rec)), Log.sum(s), mode + ' ' + id);
  }
});
