// KI-Turnier: node test/turnier.js [stufeA] [stufeB] [karte] [partie 0-3], NEBEL=1 WETTER=1 VORSPRUNG=1 (Seite 1) schalten zu – beide Seiten werden getauscht
const R = require('../src/rules.js'), AI = require('../src/ai.js');
const [A = 'schwer', B = 'normal', only, nr] = process.argv.slice(2), cos = Object.keys(R.COS);
AI.LEVELS.brutal.search = +process.env.SUCHE || 60; // ohne Zeitlimit gerechnet, daher kleiner als im Spiel
const res = { [A + ' (A)']: 0, [B + ' (B)']: 0, offen: 0 }, seat = [0, 0]; let slow = 0;
for (const m of R.MAPS) if (!only || only === m.id) for (let g = 0; g < 4; g++) if (nr === undefined || +nr === g) {
  const swap = g % 2, lv = swap ? [B, A] : [A, B], s = R.newGame(m.id, [cos[g], cos[(g + 1 + (g >> 1)) % 4]], { fog: !!process.env.NEBEL, weather: !!process.env.WETTER, edge: !!process.env.VORSPRUNG, seed: g * 37 + 5 }), built = {};
  while (s.winner < 0 && s.round <= 36) {
    const t = Date.now(), who = s.turn;
    AI.run(s, lv[who], a => { if (a.act === 'build') built[a.type] = (built[a.type] || 0) + 1; }); slow = Math.max(slow, Date.now() - t);
    R.endTurn(s);
  }
  let w = s.winner; const pts = p => AI.evaluate(s, p);
  if (w < 0) res.offen++; else { res[(w === 0) !== !!swap ? A + ' (A)' : B + ' (B)']++; seat[w]++; }
  console.log(m.id, lv.join('-'), 'Sieger', w < 0 ? `offen (${Math.round(pts(0))})` : lv[w] + '@' + w, 'Runde', s.round, JSON.stringify(built));
}
console.log(res, 'Siege nach Seite', seat, 'längster Zug ms', slow);
