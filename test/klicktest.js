// Im Browser nach dem Laden der Seite einfügen: spielt eine ganze Partie über echte Klicks. Ergebnis in window.KT
(async () => {
  const q = window.KTopt || {}, real = window.setTimeout, nap = ms => new Promise(r => real(r, ms)), KT = window.KT = { acts: {}, errs: [], mismatch: [], done: false };
  addEventListener('error', e => KT.errs.push(e.message)); addEventListener('unhandledrejection', e => KT.errs.push(String(e.reason && e.reason.stack || e.reason)));
  window.setTimeout = (f, ms, ...a) => real(f, (ms || 0) / 30, ...a); window.requestAnimationFrame = f => real(() => f(performance.now()), 4);
  AI.LEVELS.brutal.search = 8;
  let S; const pn = Rules.powerNeed; Rules.powerNeed = (s, p) => { S = s; return pn(s, p); }; // ruft nur die Oberfläche auf, nicht die KI
  const $ = id => document.getElementById(id), pop = () => [...document.querySelectorAll('#pop button, #bord button')];
  const press = t => { const b = pop().find(b => b.textContent.startsWith(t) && !b.disabled); if (!b) throw Error('Knopf fehlt: ' + t + ' / ' + pop().map(b => b.textContent)); b.click(); };
  const hit = i => { const c = $('map'), b = c.getBoundingClientRect(), m = Rules.getMap(S.map); c.dispatchEvent(new MouseEvent('click', { clientX: b.left + (i % m.w + 0.5) * b.width / m.w, clientY: b.top + ((i / m.w | 0) + 0.5) * b.height / m.h, bubbles: true })); };
  const until = async f => { for (let n = 0; n < 4000; n++) { if (f()) return; await nap(3); } throw Error('Zeitüberschreitung: ' + f); };
  if (/Kampfszenen an/.test($('scenes').textContent) !== !!q.scenes) $('scenes').click();
  if (/Effekte an/.test($('sound').textContent)) $('sound').click();
  if (q.mode) { $('mode').click(); [...$('modelist').children][q.mode].click(); }
  [...$('maps').children][q.map || 0].click(); [...$('levels').children][q.level || 0].click(); ['fog', 'weather', 'edge', 'wing'].forEach((k, i) => { const b = $('extras').children[i]; if ((b.getAttribute('aria-pressed') === 'true') !== !!q[k]) b.click(); }); $(q.resume ? 'resume' : 'start').click();
  try {
    while (S.winner < 0 && S.round <= (q.rounds || 40)) {
      await until(() => S.winner >= 0 || (!$('end').disabled && S.turn === 0)); if (S.winner >= 0) break;
      let todo = AI.decide(S, 'schwer');
      while (todo.length) {
        const a = todo.shift();
        KT.acts[a.act] = (KT.acts[a.act] || 0) + 1;
        if (a.act === 'power') { document.querySelector('#chief button').click(); document.querySelector('#chief button').click(); await until(() => S.active[0] && !$('end').disabled); continue; }
        if (a.act === 'build' && a.deck) { hit(a.i); const b = pop().find(b => b.dataset.make === a.type); if (!b || b.disabled) throw Error('Bau an Bord fehlt'); b.click(); KT.decks = (KT.decks || 0) + 1; hit(a.i); continue; }
        if (a.act === 'build') { hit(a.i); press(a.type === 'box' ? 'Wundertüte' : Rules.UNITS[a.type].name); if (S.mode === 'tuete') todo = AI.decide(S, 'schwer'); continue; }
        const u = S.units.find(o => o.id === a.id), e = a.target && S.units.find(o => o.id === a.target), f = e && Rules.forecast(S, u, e, a.to), hp = e && e.hp, n = S.units.length, own = e && e.owner;
        hit(u.i); if (u.in) { const b = pop().find(b => +b.dataset.id === u.id); if (!b) throw Error('Startknopf fehlt'); b.click(); KT.launch = (KT.launch || 0) + 1; } const cls = Rules.UNITS[u.type].cls;
        hit(a.to); await until(() => pop().some(b => b.textContent.startsWith('Zurück')) || (u.done && !$('end').disabled));
        if (u.done) { KT.ambush = (KT.ambush || 0) + 1; todo = AI.decide(S, 'schwer'); continue; }
        if (e) { hit(e.i); if (!u.done && pop().length) hit(e.i); } else if (a.act === 'unload') { press('Absetzen'); hit(a.drops[0].to); await nap(5); if (!u.done && pop().length) press('Absetzen abschließen'); }
        else press({ wait: 'Warten', capture: 'Einnehmen', load: cls === 'air' ? 'Landen' : 'Einsteigen', merge: 'Zusammenlegen', supply: 'Nachbarn' }[a.act]);
        await until(() => (u.done || !S.units.includes(u)) && (S.winner >= 0 || !$('end').disabled));
        if (e && e.owner !== own) KT.flips = (KT.flips || 0) + 1; else if (e && hp - e.hp !== f.hit && e.hp > 0) KT.mismatch.push([u.type, e.type, hp, e.hp, f.hit]);
        if (S.winner >= 0) break;
        if (S.fog) todo = AI.decide(S, 'schwer');
      }
      if (S.winner >= 0) break; $('end').click(); if (!$('end').disabled) $('end').click();
    }
  } catch (x) { KT.errs.push(String(x.stack)); }
  Object.assign(KT, { winner: S.winner, round: S.round, units: S.units.length, done: true, state: S });
})();
