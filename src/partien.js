// Spielverläufe: zeichnet Partien gegen die KI Zug für Zug auf dem Gerät auf, damit sich ihre Fehler auswerten lassen.
// Gespeichert werden nur Startaufstellung und Züge. Es wird nie etwas verschickt: Der Knopf im Startmenü kopiert den Text in die Zwischenablage, mehr nicht.
(function (root) {
  const HEAD = 'Stahlküste-Spielverlauf für die KI-Auswertung:\n', KEEP = 10, MAX = 1.5e6, LETTER = { wait: 'w', capture: 'c', attack: 'a', load: 'l', merge: 'm', supply: 's', unload: 'u' }, WORD = Object.fromEntries(Object.entries(LETTER).map(([a, b]) => [b, a]));
  // Zug <-> kurzer Text, zum Beispiel "12.345.a.17"
  const code = a => a.act === 'end' ? 'e' : a.act === 'quit' ? 'q' : a.act === 'power' ? 'p' : a.act === 'build' ? ['b', a.i, a.type, a.deck || 0].join('.')
    : [a.id, a.to, LETTER[a.act], a.act === 'attack' ? a.target : a.drops ? a.drops.map(d => d.id + ':' + d.to).join(',') : ''].join('.');
  function parse(t) {
    const p = t.split('.'); if (p.length === 1) return { act: { e: 'end', q: 'quit', p: 'power' }[t] };
    if (p[0] === 'b') return { act: 'build', i: +p[1], type: p[2], ...(+p[3] ? { deck: +p[3] } : {}) };
    const a = { id: +p[0], to: +p[1], act: WORD[p[2]] };
    if (a.act === 'attack') a.target = +p[3]; if (a.act === 'unload') a.drops = p[3].split(',').map(d => { const [id, to] = d.split(':'); return { id: +id, to: +to }; });
    return a;
  }
  function step(R, s, a) {
    if (a.act === 'end') return R.endTurn(s); if (a.act === 'quit') return R.resign(s); if (a.act === 'power') return R.usePower(s);
    if (a.act === 'build') return a.deck ? R.launch(s, a.deck, a.type) : R.build(s, a.i, a.type);
    return R.perform(s, a);
  }
  // Spielt eine Aufzeichnung nach; look(s, a) sieht den Stand vor jedem Zug
  function replay(R, rec, look = () => {}) { const s = R.load(rec.start); for (const t of rec.acts.split(';')) if (t) { const a = parse(t); look(s, a); step(R, s, a); } return s; }
  const sum = s => [s.round, s.turn, s.winner, s.units.length, s.units.reduce((n, u) => n + u.hp * (u.id % 97 + 1), 0), ...s.money, s.owner.reduce((n, o, i) => (n * 3 + (o + 1) * i) % 1e9, 0)].join('_');

  let rec = null;
  const box = { get() { try { return JSON.parse(localStorage.getItem('stahlkueste-partien')) || []; } catch (e) { return []; } }, set(v) { try { localStorage.setItem('stahlkueste-partien', JSON.stringify(v)); } catch (e) { /* kein Platz: Partie nicht merken */ } } };
  const Log = { code, parse, replay, sum,
    begin(R, s, level) { rec = level === 'two' ? null : { id: Math.random().toString(36).slice(2, 10), level, map: s.map, start: R.save(s), acts: '' }; },
    resume(r) { rec = r || null; }, // Spielstände von früher haben keine Aufzeichnung
    now: () => rec,
    add(a) { if (rec) rec.acts += code(a) + ';'; },
    done(s) {
      if (!rec) return; const list = [...box.get().filter(r => r.id !== rec.id), { ...rec, winner: s.winner, quit: !!s.quit, round: s.round, sum: sum(s) }].slice(-KEEP); rec = null;
      while (list.length > 1 && JSON.stringify(list).length > MAX) list.shift();
      box.set(list);
    },
    count: () => { const l = box.get(); return { fresh: l.filter(r => !r.sent).length, all: l.length }; },
    // Text zum Kopieren: alle noch nicht kopierten Partien, sonst noch einmal alle. Nur Karte, Einstellungen und Züge, nichts über die Person.
    // Verkürzt gepackt, wenn der Browser das kann (ab iOS 16.4). Auspacken: test/auswertung.js
    async text() {
      const all = box.get(), neu = all.filter(r => !r.sent), raw = JSON.stringify({ partien: (neu.length ? neu : all).map(({ sent, ...r }) => r) });
      if (typeof CompressionStream === 'undefined') return HEAD + raw;
      const buf = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
      let b = ''; for (let n = 0; n < buf.length; n += 8192) b += String.fromCharCode(...buf.subarray(n, n + 8192));
      return HEAD + 'z' + btoa(b);
    },
    copied() { box.set(box.get().map(r => ({ ...r, sent: true }))); }
  };
  if (typeof module !== 'undefined') module.exports = Log; else root.Log = Log;
})(this);
