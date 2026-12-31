// Wertet aufgezeichnete Partien aus: node test/auswertung.js datei.txt [weitere Dateien], darin der im Startmenü kopierte Text
// Spielt jede Partie nach und sucht Schwächen der KI (Seite 1): Wendepunkte, verschenkte Treffer, verlorene Gebäude, brachliegendes Geld.
const fs = require('fs'), R = require('../src/rules.js'), AI = require('../src/ai.js'), Log = require('../src/partien.js'), U = R.UNITS, ME = 1;
// Kopierter Text, mit oder ohne Packung; Text davor und Zeilenumbrüche stören nicht
const read = t => { const j = t.indexOf('{"partien"'); if (j >= 0) return JSON.parse(t.slice(j, t.lastIndexOf('}') + 1)); return JSON.parse(require('zlib').inflateRawSync(Buffer.from(t.split('KI-Auswertung:').pop().replace(/[^A-Za-z0-9+/=]/g, '').slice(1), 'base64')).toString()); };
const seen = new Set(), games = process.argv.slice(2).flatMap(f => read(fs.readFileSync(f, 'utf8')).partien).filter(g => !seen.has(g.id) && seen.add(g.id));
const total = {}, count = (k, n = 1) => { total[k] = (total[k] || 0) + n; };
const army = (s, p) => s.units.reduce((n, u) => n + (u.owner === p ? U[u.type].cost * u.hp / 100 : 0), 0), own = (s, p) => s.owner.filter(o => o === p).length;
for (const g of games) {
  const m = R.getMap(g.map), xy = i => `${i % m.w},${i / m.w | 0}`, turns = [], lost = {}, killed = {}, notes = []; let round = 0, before = null, spare = 0, idle = new Map(), end;
  const look = (s, a) => {
    if (!s.turn && s.round !== round) { round = s.round; turns.push({ r: round, v: AI.evaluate({ ...s, winner: -1 }, ME), a: army(s, ME), b: army(s, 0), g: own(s, ME), h: own(s, 0) }); }
    if (a.act === 'attack') { // Gegenrechnung: wer verliert was
      const u = s.units.find(x => x.id === a.id), e = s.units.find(x => x.id === a.target), f = R.forecast(s, u, e, a.to), mine = u.owner === ME ? f.back : f.hit, his = u.owner === ME ? f.hit : f.back, M = u.owner === ME ? u : e, H = u.owner === ME ? e : u;
      lost[M.type] = (lost[M.type] || 0) + Math.min(mine, M.hp) / 100 * U[M.type].cost; killed[M.type] = (killed[M.type] || 0) + Math.min(his, H.hp) / 100 * U[H.type].cost;
    }
    if (a.act === 'capture' && s.turn === 0 && s.owner[a.to] === ME) { const u = s.units.find(x => x.id === a.id); if ((a.to === u.i ? u.cap : 0) + u.hp >= R.capNeed(m, a.to)) { count('Gebäude an den Spieler verloren'); if (m.t[a.to] !== 'C') notes.push(`R${s.round}: ${R.TILES[m.t[a.to]].name} ${xy(a.to)} verloren`); } }
    if (a.act === 'end' && s.turn === ME) {
      for (const e of s.units) if (e.owner === 0 && e.cap && s.owner[e.i] === ME) { // Eindringling hat überlebt: hätte noch jemand schießen können?
        const u = s.units.find(x => x.owner === ME && !x.done && !x.in && U[x.type].max && R.reach(s, x).list.some(i => R.canStop(s, x, i) && R.targets(s, x, i).includes(e))); if (u) { count('Eindringling nicht angegriffen, obwohl möglich'); notes.push(`R${s.round}: ${U[u.type].name} ließ ${U[e.type].name} auf ${xy(e.i)} einnehmen`); } }
      const free = m.buildings.filter(i => R.TILES[m.t[i]].builds && s.owner[i] === ME && !s.occ[i]).length; if (free && s.money[ME] > 2500) { spare++; count('Züge mit über 2500 ungenutztem Geld'); }
      count('Werke der KI vom Spieler blockiert (Züge)', m.buildings.filter(i => R.TILES[m.t[i]].builds && s.owner[i] === ME && s.occ[i] && s.occ[i].owner === 0).length);
      count('Werke des Spielers von der KI blockiert (Züge)', m.buildings.filter(i => R.TILES[m.t[i]].builds && s.owner[i] === 0 && s.occ[i] && s.occ[i].owner === ME).length);
      for (const u of s.units) if (u.owner === ME && !u.in && U[u.type].max && !U[u.type].captures) { const o = idle.get(u.id); if (o && o.i === u.i && o.ammo === u.ammo && u.hp > 60) { if (++o.n === 5) count('Kampfeinheit steht 5 Züge untätig'); } else idle.set(u.id, { i: u.i, ammo: u.ammo, n: 0 }); }
    }
  };
  try { end = Log.replay(R, g, look); } catch (e) { console.log(`\n${m.name}: Nachspielen brach ab (${e.message}) – andere Regelfassung?`); continue; }
  console.log(`\n== ${m.name}, ${R.MODES[end.mode || 'klassik'].name}, ${AI.LEVELS[g.level].name}, ${g.round} Runden: ${end.winner === ME ? 'KI gewinnt' : end.winner === 0 ? 'Spieler gewinnt' : 'offen'}${end.quit ? ' durch Aufgabe' : ''}${g.sum && g.sum !== Log.sum(end) ? '  ACHTUNG: Endstand weicht ab' : ''}`);
  count(end.winner === ME ? 'Siege KI' : 'Siege Spieler');
  console.log('Runde: Armee KI:Spieler, Gebäude KI:Spieler'); console.log(turns.filter((t, i) => i % 3 === 0 || i === turns.length - 1).map(t => `R${t.r} ${Math.round(t.a)}:${Math.round(t.b)} ${t.g}:${t.h}`).join(' | '));
  const falls = turns.slice(1).map((t, i) => [t.v - turns[i].v, turns[i].r]).sort((a, b) => a[0] - b[0]).slice(0, 3); console.log('Schlechteste Runden der KI: ' + falls.map(([d, r]) => `R${r} (${Math.round(d)})`).join(', '));
  console.log('Tauschwert je Einheit der KI (Schaden angerichtet / erlitten): ' + Object.keys({ ...lost, ...killed }).map(t => `${U[t].name} ${Math.round(killed[t] || 0)}/${Math.round(lost[t] || 0)}`).join(', '));
  if (notes.length) console.log(notes.slice(0, 12).join('\n'));
}
console.log(`\n== Summe über ${games.length} Partien`); for (const k in total) console.log(`${k}: ${total[k]}`);
