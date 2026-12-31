// Oberfläche: Karte zeichnen, Eingaben, Ablauf, Ton, Menü
(function () {
  const R = Rules, U = R.UNITS, $ = id => document.getElementById(id), K = 2, T = 48 * K;
  const cv = $('map'), g = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, txt, cls) => { const e = document.createElement(tag); if (txt != null) e.textContent = txt; if (cls) e.className = cls; return e; };
  const pic = (type, team = 0, k = 2) => { const c = document.createElement('canvas'), a = Art.unit(type, team, 0, k); c.width = a.width; c.height = a.height; c.getContext('2d').drawImage(a, 0, 0); return c; };
  const store = { get(k) { try { return JSON.parse(localStorage.getItem('stahlkueste-' + k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('stahlkueste-' + k, JSON.stringify(v)); } catch (e) { /* ohne Speicher weiterspielen */ } } };

  const opt = { map: R.MAPS[0].id, level: 'schwer', cos: ['brandt', 'falk'], scenes: true, sound: true, music: 2, fog: false, weather: false, edge: false, wing: true, yield: true, mode: 'klassik', ...(store.get('opt') || {}) };
  if (!R.MODES[opt.mode]) opt.mode = 'klassik';
  const mapsFor = k => [...R.SPECIAL.filter(d => d.id === R.MODES[k].map), ...R.MAPS]; // manche Modi haben eine eigene Karte
  if (!mapsFor(opt.mode).some(d => d.id === opt.map)) opt.map = R.MAPS[0].id; // gemerkte Karte gibt es nicht mehr
  let s = R.newGame(opt.map, opt.cos), m = R.getMap(s.map), level = opt.level, game = 0, busy = false, thinking = false;
  let sel = null, area = null, dest = null, drop = null, shop = -1, deck = null, foeView = null, cur = 0, hot = null, aim = null, armed = null, fx = [], moving = null;

  // --- Ton ---
  let ac;
  function tone(f, to, len, type = 'square', vol = 0.05) {
    if (!opt.sound) return;
    try { ac = ac || Music.ctx(); const t = ac.currentTime, o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(v).connect(ac.destination); o.start(); o.stop(t + len); } catch (e) { /* kein Ton verfügbar */ }
  }
  function noise(len, freq, vol, delay = 0) {
    if (!opt.sound) return;
    try { ac = ac || new AudioContext(); const n = ac.sampleRate * len | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const q = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); q.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; v.gain.value = vol; q.connect(f).connect(v).connect(ac.destination); q.start(ac.currentTime + delay); } catch (e) { /* kein Ton verfügbar */ }
  }
  function sfx(kind, style) {
    if (kind === 'boom') noise(0.5, 500, 0.5);
    else if (style === 'mg' || style === 'flak') for (let i = 0; i < 5; i++) noise(0.06, 2600, 0.25, i * 0.07);
    else if (style === 'rocket' || style === 'torpedo') noise(0.4, 1500, 0.22); else noise(0.2, 1000, 0.45);
  }

  // --- Sicht im Nebel: der Mensch sieht nur, was seine Seite sieht; beim Weitergeben des Geräts nichts ---
  let vis = null, curtain = false;
  const viewer = () => level === 'two' ? s.turn : 0;
  function scan() { vis = !s.fog || s.winner >= 0 ? null : curtain ? new Uint8Array(m.n) : viewer() === s.turn ? s.view : R.vision(s, viewer()); }
  const lit = i => !vis || vis[i] > 0;
  const shown = u => !vis || (!curtain && (u.owner === viewer() || R.spots(s, vis, u)));
  const look = i => { scan(); const o = s.occ[i]; return o && shown(o) ? o : null; };

  // --- Karte zeichnen ---
  const grounds = document.createElement('canvas'), layer = document.createElement('canvas'), gray = new Map();
  let layerKey = '';
  function setMap() {
    m = R.getMap(s.map);
    for (const c of [cv, grounds, layer]) { c.width = m.w * T; c.height = m.h * T; }
    const q = grounds.getContext('2d');
    for (let i = 0; i < m.n; i++) q.drawImage(World.ground(m, i, K).canvas(), X(i), Y(i));
    layerKey = ''; fit();
  }
  const X = i => i % m.w * T, Y = i => (i / m.w | 0) * T;
  function drawLayer() {
    const key = s.map + s.owner.join(); if (key === layerKey) return; layerKey = key;
    const q = layer.getContext('2d'); q.drawImage(grounds, 0, 0);
    for (let i = 0; i < m.n; i++) { const o = World.object(m.t[i], s.owner[i], i, K); if (o) q.drawImage(o, X(i), Y(i) - World.OY * K); }
  }
  function sprite(u, f) {
    const a = Art.unit(u.type, u.owner, f, K);
    if (!u.done) return a;
    if (!gray.has(a)) { const c = document.createElement('canvas'); c.width = c.height = T; const q = c.getContext('2d'); q.drawImage(a, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(48,54,72,.36)'; q.fillRect(0, 0, T, T); gray.set(a, c); }
    return gray.get(a);
  }
  function drawUnit(u, x, y, now, walk) {
    const C = U[u.type], f = calm ? 0 : C.cls === 'air' ? (now / 90 | 0) % 2 : walk ? (now / 90 | 0) % 2 : C.kind === 'foot' || C.cls === 'sea' ? (now / 600 + u.id * 0.4 | 0) % 2 : 0;
    const lift = C.cls === 'air' && !calm ? Math.round(Math.sin(now / 380 + u.id) * 2.5) - 4 : 0;
    if (C.cls !== 'sea') { g.fillStyle = 'rgba(20,24,36,.28)'; g.beginPath(); g.ellipse(x + T / 2, y + T * 0.88, T * 0.36, T * 0.08, 0, 0, 7); g.fill(); }
    g.drawImage(sprite(u, f), Math.round(x), Math.round(y + lift));
    if (u.hp < 100) {
      g.fillStyle = Art.C.INK; g.fillRect(x + 12, y + T - 13, T - 24, 12);
      g.fillStyle = u.hp > 60 ? '#6fd36b' : u.hp > 30 ? '#ffd45e' : '#ff5f4d'; g.fillRect(x + 14, y + T - 11, (T - 28) * u.hp / 100, 8);
    }
    const tags = [];
    if (u.cap) tags.push(['⚑', '#fff']); if (C.carry && R.cargoOf(s, u).length) tags.push([C.slots > 1 ? '' + R.cargoOf(s, u).length : '▣', '#fff']);
    if (u.owner === s.turn && ((C.ammo && !u.ammo) || u.fuel <= (C.upkeep || 1) * 3)) tags.push(['!', '#ffd45e']);
    g.font = '800 24px system-ui'; g.textAlign = 'center';
    tags.forEach(([t, c], n) => { g.fillStyle = Art.C.INK; g.fillRect(x + 4 + n * 30, y + 2, 28, 28); g.fillStyle = c; g.fillText(t, x + 18 + n * 30, y + 25); });
  }
  const tint = (i, a, b) => { g.fillStyle = a; g.fillRect(X(i) + 2, Y(i) + 2, T - 4, T - 4); g.strokeStyle = b; g.lineWidth = 3; g.strokeRect(X(i) + 3.5, Y(i) + 3.5, T - 7, T - 7); };
  // Schussfeld von Fernkampf-Einheiten: rot = jetzt möglich, gelb = erst im nächsten Zug von dort
  const far = u => U[u.type].min > 1;
  function ring(u, from, col) {
    const C = U[u.type], on = k => { const d = R.dist(m, from, k); return d >= C.min && d <= C.max; }, a = 4;
    g.strokeStyle = col; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath();
    for (let k = 0; k < m.n; k++) if (on(k)) {
      const x = X(k), y = Y(k), cx = k % m.w; g.fillStyle = col; g.globalAlpha = 0.2; g.fillRect(x, y, T, T); g.globalAlpha = 1;
      if (k < m.w || !on(k - m.w)) { g.moveTo(x, y + a); g.lineTo(x + T, y + a); } if (k + m.w >= m.n || !on(k + m.w)) { g.moveTo(x, y + T - a); g.lineTo(x + T, y + T - a); }
      if (!cx || !on(k - 1)) { g.moveTo(x + a, y); g.lineTo(x + a, y + T); } if (cx === m.w - 1 || !on(k + 1)) { g.moveTo(x + T - a, y); g.lineTo(x + T - a, y + T); }
    }
    g.stroke();
  }
  let last = 0, whole = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - last < 30 || $('menu').open) return; last = now;
    g.save();
    if (now - whole > 600) whole = now;
    else { const b = $('board'), q = m.w * T / cv.clientWidth, e = T * 2; g.beginPath(); g.rect((b.scrollLeft - cv.offsetLeft) * q - e, (b.scrollTop - cv.offsetTop) * q - e, b.clientWidth * q + e * 2, b.clientHeight * q + e * 2); g.clip(); }
    drawLayer(); g.drawImage(layer, 0, 0); scan();
    if (vis) { g.fillStyle = 'rgba(16,22,44,.52)'; for (let i = 0; i < m.n; i++) if (!vis[i]) g.fillRect(X(i), Y(i), T, T); }
    if (!calm) { g.fillStyle = 'rgba(233,248,255,.55)'; for (let i = 0; i < m.n; i++) if (m.t[i] === '~') { const p = (now / 2600 + World.hash(i, 1)) % 1, w = Math.sin(p * Math.PI) * 26; g.fillRect(X(i) + 20 + World.hash(i, 2) * 40 - w / 2, Y(i) + 22 + World.hash(i, 3) * 50, w, 3); } }
    if (foeView) for (const i of foeView) tint(i, 'rgba(255,80,66,.3)', 'rgba(255,170,150,.6)');
    if (drop) for (const d of drop.free) tint(d.to, 'rgba(255,212,94,.5)', '#fff');
    else if (area && dest === null) for (const i of area.list) tint(i, 'rgba(120,205,255,.36)', 'rgba(225,246,255,.65)');
    if (sel && !busy && !drop && far(sel)) { const to = dest !== null ? dest : area.cost[cur] !== 99 && !look(cur) ? cur : sel.i; ring(sel, to, to === sel.i ? '#ff5f4d' : '#ffd45e'); }
    if (area && dest === null && !busy && area.cost[cur] !== 99) { const p = R.pathTo(s, sel, cur, area); g.strokeStyle = '#fff'; g.lineWidth = 12; g.lineJoin = g.lineCap = 'round'; g.globalAlpha = 0.85; g.beginPath(); p.forEach((i, n) => g[n ? 'lineTo' : 'moveTo'](X(i) + T / 2, Y(i) + T / 2)); g.stroke(); g.globalAlpha = 1; }
    for (const u of s.units.filter(u => !u.in || (u === sel && dest !== null)).sort((a, b) => a.i - b.i)) {
      if ((moving && moving.id === u.id) || !shown(u)) continue;
      const i = u === sel && dest !== null ? dest : u.i; drawUnit(u, X(i), Y(i), now);
    }
    if (moving) { const u = s.units.find(u => u.id === moving.id); if (u && ((!curtain && u.owner === viewer()) || lit(Math.round(moving.y) * m.w + Math.round(moving.x)))) drawUnit(u, moving.x * T, moving.y * T, now, true); }
    if (sel && !busy && !drop) for (const e of R.targets(s, sel, dest === null ? sel.i : dest)) corners(e.i, e === hot ? '#fff' : '#ff5f4d', 2);
    if (!busy) corners(cur, '#fff3b0', calm ? 0 : (now / 260 | 0) % 2 * 3);
    sky(now); fx = fx.filter(e => now < e.end);
    for (const e of fx) {
      const p = 1 - (e.end - now) / e.len, x = X(e.i) + T / 2, y = Y(e.i) + T / 2;
      if (e.text) { g.font = '800 34px "Avenir Next", system-ui'; g.textAlign = 'center'; g.lineWidth = 8; g.strokeStyle = Art.C.INK; g.strokeText(e.text, x, y - 14 - p * 34); g.fillStyle = e.col; g.fillText(e.text, x, y - 14 - p * 34); }
      else for (let n = 0; n < 12; n++) { const a = n * 2.4, d = (1 - (1 - p) ** 2) * (22 + n * 13 % 24); g.fillStyle = ['#fff3b0', '#ff9d3c', '#e2562f', '#5b5560'][Math.min(3, p * 4 + n % 2 | 0)]; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, (1 - p) * 17, 0, 7); g.fill(); }
    }
    g.restore();
  }
  function sky(now) { // Regen, Schnee, Sturm über der Karte
    const k = s.sky || 'sun', w = cv.width, h = cv.height; if (k === 'sun') return;
    g.fillStyle = { rain: 'rgba(40,62,110,.16)', snow: 'rgba(235,244,255,.22)', storm: 'rgba(28,34,62,.26)' }[k]; g.fillRect(0, 0, w, h);
    const t = calm ? 0 : now, H = World.hash;
    if (k === 'snow') { g.fillStyle = '#ffffff'; for (let n = 0; n < 170; n++) { const z = 4 + H(n, 3) * 6; g.fillRect((H(n, 1) * w + Math.sin(t / 900 + n) * 26 + w) % w, (H(n, 2) * h + t * (0.05 + H(n, 4) * 0.05)) % h, z, z); } return; }
    const lean = k === 'storm' ? 1.1 : 0.25, len = k === 'storm' ? 54 : 38, v = k === 'storm' ? 1.5 : 1;
    g.strokeStyle = 'rgba(214,234,255,.55)'; g.lineWidth = 3; g.beginPath();
    for (let n = 0; n < 190; n++) { const y = (H(n, 2) * h + t * v * (0.8 + H(n, 4) * 0.4)) % h, x = ((H(n, 1) * w - y * lean) % w + w) % w; g.moveTo(x, y); g.lineTo(x - len * lean, y + len); }
    g.stroke();
    if (k === 'storm' && !calm && now % 5200 < 90) { g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 0, w, h); }
  }
  function corners(i, col, grow) {
    const a = X(i) + 3 - grow, b = Y(i) + 3 - grow, z = T - 6 + grow * 2; g.strokeStyle = col; g.lineWidth = 5; g.beginPath();
    for (const [x, y, dx, dy] of [[a, b, 1, 1], [a + z, b, -1, 1], [a, b + z, 1, -1], [a + z, b + z, -1, -1]]) { g.moveTo(x + dx * 22, y); g.lineTo(x, y); g.lineTo(x, y + dy * 22); }
    g.stroke();
  }

  // --- Seitenleiste ---
  const human = () => level === 'two' || s.turn === 0;
  const strong = t => Object.keys(U).map(e => [R.weapon({ type: t, ammo: 9 }, e)[0], e]).filter(a => a[0] >= 50).sort((a, b) => b[0] - a[0]).slice(0, 4).map(a => U[a[1]].name).join(', ');
  function info() {
    const box = $('info'), t = R.TILES[m.t[cur]], o = s.owner[cur], u = sel && (dest === cur || (sel.in && dest === null && cur === sel.i)) ? sel : s.occ[cur] === sel && dest !== null ? null : look(cur);
    box.replaceChildren(); box.scrollTop = 0;
    if (sel && dest === null && !busy && !drop) box.append(el('p', far(sel) ? 'Roter Rahmen: schießen · Blau: fahren' : 'Blau: ziehen · Einheit nochmal: Aktionen', 'tip'));
    if (vis && !vis[cur] && !u) box.append(el('p', 'Im Nebel: Hier können sich Gegner verbergen.', 'how'));
    if (u) {
      const C = U[u.type], row = el('div', null, 'row'), d = el('div'); d.append(el('h2', C.name), el('small', Art.TEAM[u.owner].name), el('small', `Stärke ${u.hp} %`)); row.append(pic(u.type, u.owner), d); box.append(row);
      box.append(el('small', `Bewegung ${R.moveOf(s, u)}${s.fog ? ` · Sicht ${C.see}` : ''}${C.max > 1 ? ` · Reichweite ${C.min}–${C.max}` : ''} · Treibstoff ${u.fuel}${C.ammo ? ` · Munition ${u.ammo}` : ''}`), el('p', C.info));
      const c = R.cargoOf(s, u); if (c.length) box.append(el('p', 'An Bord: ' + c.map(x => `${U[x.type].name} (${x.hp} %)`).join(', ')));
      if (far(u)) { const n = R.targets(s, u, u.i).length; box.append(el('p', u.owner !== s.turn ? 'Fernkampf: kann direkt daneben nicht zurückschießen. Geh nah ran.' : u.done ? 'Kann im nächsten Zug wieder schießen.' : n ? `${n} ${n > 1 ? 'Ziele' : 'Ziel'} in Reichweite: Einheit antippen, dann den rot markierten Gegner.` : 'Kein Gegner im roten Schussfeld. Fahr in Stellung und schieß im nächsten Zug.', 'how')); }
      if (strong(u.type)) box.append(el('small', 'Stark gegen ' + strong(u.type)));
      if (u.cap) box.append(el('p', `Einnahme ${u.cap} von ${R.capNeed(m, u.i)}`));
    }
    const h = el('h2', t.name + (t.building ? ` · ${o < 0 ? 'neutral' : Art.TEAM[o].name}` : '')); if (u) h.style.marginTop = '10px'; box.append(h);
    box.append(el('small', `Deckung ${t.cover} %${t.building ? ` · ${R.rent(s, s.owner[cur])} Geld pro Zug` : ''}`));
  }
  function forecast() { // Wetter jetzt und in der nächsten Runde
    const now = R.SKIES[s.sky], b = el('span', `Wetter: ${now.name}, danach ${R.SKIES[R.skyAt(s.wx, s.round + 1)].name}`); b.onclick = () => say(now.name, now.info, 1800); return b;
  }
  const rules = () => R.MODES[s.mode || 'klassik'];
  function refresh() {
    scan(); $('rule').hidden = !s.mode; if (s.mode) $('rule').textContent = `${rules().name}: ${rules().rule}`;
    document.documentElement.style.setProperty('--team', Art.TEAM[s.turn].M);
    const money = el('span', 'Geld '), hide = s.fog && !human(); money.append(el('b', hide ? '?' : s.money[s.turn]), hide ? '' : ` +${R.income(s, s.turn)}`);
    $('status').replaceChildren(el('span', Art.TEAM[s.turn].name), el('span', `Runde ${s.round}${rules().limit ? ' von ' + rules().limit : ''}`), ...(R.buzz(s) < 0 ? [el('span', 'Kater')] : []), ...(s.wx ? [forecast()] : []), ...(s.edge ? [el('span', 'Gegner +25 %')] : []), money);
    const c = R.co(s, s.turn), need = R.powerNeed(s, s.turn), box = $('chief'), d = el('div'), bar = el('div', null, 'meter'), fill = el('i');
    fill.style.width = Math.min(100, s.active[s.turn] ? 100 : s.meter[s.turn] / need * 100) + '%'; bar.append(fill);
    const b = el('button', null, R.canPower(s) && human() ? (armed === 'power' ? 'ask' : 'main') : ''); d.className = 'txt';
    d.append(armed === 'power' ? 'Nochmal tippen' : c.title); if (s.active[s.turn]) d.append(' aktiv');
    b.append(World.portrait(s.cos[s.turn]), d, bar); b.disabled = busy || !human() || !R.canPower(s);
    b.onclick = () => { if (sure('power')) power(); else say(c.title, c.power, 1500); };
    box.replaceChildren(b);
    const ready = s.units.filter(u => u.owner === s.turn && !u.done && !u.in).length;
    $('end').replaceChildren(thinking ? 'Gegner plant …' : armed === 'end' ? 'Wirklich beenden?' : 'Zug beenden', el('small', human() ? (ready ? `${ready} Einheit${ready > 1 ? "en" : ""} noch bereit` : 'Alle Einheiten fertig') : 'Bitte warten'));
    $('end').className = armed === 'end' ? 'main ask' : 'main';
    $('end').disabled = busy || s.winner >= 0 || !human();
    $('scenes').textContent = 'Kampfszenen ' + (opt.scenes ? 'an' : 'aus'); $('music').textContent = 'Musik ' + ['aus', 'leise', 'an'][opt.music]; $('sound').textContent = 'Effekte ' + (opt.sound ? 'an' : 'aus');
    $('quit').replaceChildren(armed === 'quit' ? 'Wirklich aufgeben?' : 'Aufgeben', el('small', busy || !human() ? 'Geht nur in deinem Zug' : armed === 'quit' ? 'Nochmal tippen, dann gewinnt der Gegner' : 'Partie sofort beenden, der Gegner gewinnt')); $('quit').disabled = busy || s.winner >= 0 || !human();
    $('quit').className = armed === 'quit' ? 'ask' : '';
    info(); popup();
    if (game && !busy && !curtain && s.winner < 0 && human()) store.set('save', { level, state: R.save(s), log: Log.now() }); // Handys beenden Seiten im Hintergrund
  }
  // Folgenreiche Knöpfe wollen zweimal getippt werden
  function sure(k) {
    if (armed === k) { armed = null; return true; }
    armed = k; refresh(); setTimeout(() => { if (armed === k) { armed = null; refresh(); } }, 3000); return false;
  }
  const aboard = tr => U[tr.type].carry === 'air' ? R.cargoOf(s, tr).filter(c => !c.done) : [];
  // Baut dieser Träger gerade noch ein Bordflugzeug?
  const yard = tr => !!s.wing && U[tr.type].carry === 'air' && tr.owner === s.turn && tr.made !== s.round && R.cargoOf(s, tr).length < U[tr.type].slots;
  function popup() {
    // Solange auf der Karte noch ein Feld zu wählen ist (Träger, Absetzen), steht die Auswahl in der Seitenleiste und verdeckt nichts.
    const side = drop || (deck && dest === null), p = $(side ? 'bord' : 'pop');
    for (const q of [$('pop'), $('bord')]) { q.replaceChildren(); q.hidden = true; } $('pop').className = 'sheet'; $('board').style.paddingBottom = ''; hot = aim;
    if (busy || s.winner >= 0) return;
    const add = (label, note, fn, cls) => { const b = el('button', label, cls); if (note) b.append(el('small', note)); b.onclick = fn; p.append(b); return b; };
    let at = null;
    if (drop) {
      if (!drop.list.length) return;
      at = drop.to; add('Absetzen abschließen', null, () => act({ act: 'unload', drops: drop.list }), 'main');
      for (const id of new Set(drop.free.map(d => d.id))) add('Auch absetzen: ' + U[s.units.find(u => u.id === id).type].name, null, () => { drop.id = id; drop.free = drop.free.filter(d => d.id === id); p.hidden = true; });
    } else if (deck && dest === null) {
      at = deck.i; p.append(el('h2', 'An Bord'), el('p', deck.done ? 'Der Träger ist fertig, an Bord geht es noch weiter.' : 'Auf der Karte ein Feld für den Träger wählen oder hier ein Flugzeug. Neu gebaute starten nächste Runde.'));
      for (const c of aboard(deck)) { const b = add('Starten: ' + U[c.type].name, `Stärke ${c.hp} %`, () => { clear(); sel = c; area = R.reach(s, c); cur = c.i; tone(420, 620, 0.1); refresh(); cv.focus({ preventScroll: true }); }, 'main'); b.dataset.id = c.id; }
      if (yard(deck)) { for (const t in U) if (U[t].deck) { const tr = deck, b = add('Bauen: ' + U[t].name, `${U[t].cost} Geld · ${t === 'nav' ? 'gegen Flugzeuge' : 'gegen Schiffe'}`, () => { R.launch(s, tr.id, t); Log.add({ act: 'build', i: tr.i, type: t, deck: tr.id }); tone(240, 620, 0.18); refresh(); cv.focus({ preventScroll: true }); }); b.dataset.make = t; b.disabled = !R.canLaunch(s, tr, t); } }
      else if (s.wing) p.append(el('p', deck.made === s.round ? 'Diese Runde wurde hier schon gebaut.' : 'Kein Platz für ein weiteres Flugzeug.'));
      add('Schließen', null, cancel);
    } else if (sel && dest !== null) {
      at = dest; const o = s.occ[dest];
      if (o && o !== sel) add(R.canLoad(s, sel, dest) ? (U[sel.type].cls === 'air' ? 'Landen' : 'Einsteigen') : 'Zusammenlegen', R.canLoad(s, sel, dest) ? U[o.type].name : `Danach ${Math.min(100, o.hp + sel.hp)} % Stärke`, () => act({ act: R.canLoad(s, sel, dest) ? 'load' : 'merge' }), 'main');
      else {
        for (const e of R.targets(s, sel, dest).sort((a, b) => (b === aim) - (a === aim))) { const f = R.forecast(s, sel, e, dest), b = add('Angriff: ' + U[e.type].name, `Schaden ${f.hit} %${f.hit >= e.hp ? ' (zerstört)' : ''} · Konter ${f.back} %`, () => act({ act: 'attack', target: e.id }), 'main'); b.onpointerdown = () => { hot = e; }; }
        if (R.canCapture(s, sel, dest)) { const c = (dest === sel.i ? sel.cap : 0) + sel.hp, n = R.capNeed(m, dest); add('Einnehmen', c >= n ? 'Gehört danach dir' : `Fortschritt ${c} von ${n}`, () => act({ act: 'capture' }), 'main'); }
        const free = R.drops(s, sel, dest);
        for (const id of new Set(free.map(d => d.id))) add('Absetzen: ' + U[s.units.find(u => u.id === id).type].name, 'Danach Feld wählen', () => { drop = { to: dest, list: [], id, free: free.filter(d => d.id === id) }; refresh(); });
        if (R.supplyList(s, sel, dest).length) add('Nachbarn versorgen', 'Treibstoff und Munition auffüllen', () => act({ act: 'supply' }));
        if (far(sel) && !R.targets(s, sel, dest).length) p.append(el('p', dest !== sel.i ? 'Nach dem Fahren kann diese Einheit nicht schießen. Gelb: Schussfeld im nächsten Zug.' : `Kein Gegner im Abstand von ${U[sel.type].min}–${U[sel.type].max} Feldern.`));
        add('Warten', null, () => act({ act: 'wait' }));
      }
      add('Zurück', null, cancel);
    } else if (shop >= 0) {
      at = shop; p.className = 'sheet shop'; const cls = R.TILES[m.t[shop]].builds;
      const buy = t => { const u = R.build(s, shop, t); Log.add({ act: 'build', i: shop, type: t }); tone(240, 620, 0.18); if (t === 'box') float(shop, U[u.type].name + '!', '#ffd45e'); shop = -1; refresh(); cv.focus({ preventScroll: true }); };
      if (s.mode === 'tuete') { const B = R.BAGS[cls], b = el('button'), d = el('span', 'Wundertüte'), q = el('canvas'); q.width = q.height = 96; const c = q.getContext('2d'); c.font = '800 72px system-ui'; c.textAlign = 'center'; c.fillStyle = '#ffd45e'; c.fillText('?', 48, 74); d.append(el('small', 'Kann sein: ' + Object.keys(B.of).map(t => U[t].name).join(', '))); b.append(q, d, el('b', B.cost)); b.disabled = !R.canBuild(s, shop, 'box'); b.dataset.box = 1; b.onclick = () => buy('box'); p.append(b); }
      for (const t in U) if (U[t].cls === cls && !U[t].deck && !U[t].only && (s.mode !== 'tuete' || t === 'inf')) { const b = el('button'), d = el('span', U[t].name); d.append(el('small', U[t].info)); b.append(pic(t, s.turn), d, el('b', U[t].cost)); b.disabled = !R.canBuild(s, shop, t); b.onclick = () => buy(t); p.append(b); }
      add('Schließen', null, cancel);
    }
    if (at === null) return;
    p.hidden = false; p.scrollTop = 0;
    $('board').style.paddingBottom = under() + 'px'; see(at);
  }

  // --- Kamera ---
  let z = 50, ride = 0, touched = -1e9;
  const board = $('board');
  // So viel der Karte verdeckt das Auswahlblatt unten (im Querformat liegt es daneben)
  const under = () => { const q = [$('pop'), $('bord')].find(q => !q.hidden); if (!q) return 0; const a = q.getBoundingClientRect(), b = board.getBoundingClientRect(); return a.left >= b.right - 4 ? 0 : Math.max(0, b.bottom - a.top); };
  function see(i, ms = 200) { // Feld i ins Bild holen
    const w = board.clientWidth, h = board.clientHeight - under(), e = z * 0.7, x = cv.offsetLeft + i % m.w * z, y = cv.offsetTop + (i / m.w | 0) * z;
    const x0 = board.scrollLeft, y0 = board.scrollTop, far = (a, o, n) => a - e < o || a + z + e > o + n;
    let x1 = far(x, x0, w) ? x + z / 2 - w / 2 : x0, y1 = far(y, y0, h) ? y + z / 2 - h / 2 : y0;
    x1 = Math.max(0, Math.min(x1, board.scrollWidth - w)); y1 = Math.max(0, Math.min(y1, board.scrollHeight - board.clientHeight));
    const id = ++ride; if (Math.abs(x1 - x0) + Math.abs(y1 - y0) < 2) return Promise.resolve();
    if (calm || !ms) { board.scrollLeft = x1; board.scrollTop = y1; return Promise.resolve(); }
    return new Promise(done => { const t0 = performance.now(), step = () => { const p = Math.min(1, (performance.now() - t0) / ms), k = p * (2 - p); if (id !== ride) return done(); board.scrollLeft = x0 + (x1 - x0) * k; board.scrollTop = y0 + (y1 - y0) * k; if (p < 1) requestAnimationFrame(step); else done(); }; step(); });
  }
  // Dem Geschehen folgen, außer du schaust dich gerade selbst um
  const follow = i => performance.now() - touched < 2500 ? Promise.resolve() : see(i);
  const least = () => Math.min(board.clientWidth / m.w, board.clientHeight / m.h, 50);
  function zoom(n, px, py) { // Größe eines Feldes setzen; der Punkt (px, py) bleibt unter dem Finger
    const b = board.getBoundingClientRect(); if (px === undefined) { px = b.left + b.width / 2; py = b.top + b.height / 2; }
    const a = cv.getBoundingClientRect(), fx = (px - a.left) / a.width, fy = (py - a.top) / a.height;
    z = Math.max(least(), Math.min(n, 120)); cv.style.width = m.w * z + 'px'; cv.style.height = m.h * z + 'px';
    const c = cv.getBoundingClientRect(); board.scrollLeft += c.left + fx * c.width - px; board.scrollTop += c.top + fy * c.height - py;
    $('zoom').textContent = z > least() * 1.05 ? '−' : '+';
  }

  // --- Ablauf ---
  const wait = ms => new Promise(r => setTimeout(r, ms)), next = () => new Promise(r => requestAnimationFrame(r));
  const clear = () => { sel = area = dest = drop = foeView = deck = aim = null; shop = -1; };
  function cancel() { if (busy) return; if (drop) drop = null; else if (dest !== null) dest = aim = null; else clear(); tone(260, 180, 0.07); refresh(); }
  async function slide(u, path) {
    if (!path || path.length < 2 || calm) return;
    scan(); if (vis && u.owner !== viewer() && !path.some(lit)) return;
    if (!human()) await follow(path[path.length - 1]);
    const step = U[u.type].cls === 'air' ? 55 : 75, t0 = performance.now(), n = path.length - 1; noise(Math.min(1, n * step / 1000), U[u.type].kind === 'foot' ? 260 : 420, 0.12);
    for (let p = 0; p < n;) { p = Math.min(n, (performance.now() - t0) / step); const a = path[Math.min(n - 1, p | 0)], b = path[Math.min(n, (p | 0) + 1)], q = p >= n ? 1 : p % 1; moving = { id: u.id, x: a % m.w + (b % m.w - a % m.w) * q, y: (a / m.w | 0) + ((b / m.w | 0) - (a / m.w | 0)) * q }; await next(); }
  }
  const float = (i, text, col = '#ff9a86') => (scan(), lit(i)) && fx.push({ i, text, col, len: 1000, end: performance.now() + 1000 });
  const blast = i => { scan(); if (lit(i)) fx.push({ i, len: 460, end: performance.now() + 460 }); sfx('boom'); };
  // Weg bis zum Ziel oder bis vor einen verborgenen Gegner
  function route(u, to, r) { const p = R.pathTo(s, u, to, r), t = R.trap(s, u, to, r); return t === null || !p ? p : p.slice(0, p.indexOf(t) + 1); }
  const perform = a => { const r = R.perform(s, a); Log.add(a); return r; }; // ausführen und aufzeichnen
  async function execute(a) { // Aktion zeigen und ausführen
    const w = s.units.find(e => e.id === a.id);
    if (R.trap(s, w, a.to) !== null) { const r = perform(a); moving = null; float(r.at, 'Hinterhalt!', '#ffd45e'); tone(300, 110, 0.35, 'sawtooth'); refresh(); await wait(700); return r; }
    const u = w, e = a.target && s.units.find(x => x.id === a.target);
    if (e) {
      if (!human()) await follow(e.i);
      const f = R.forecast(s, u, e, a.to), L = u.owner === 0 ? u : e, Q = u.owner === 0 ? e : u, i = e.i, su = u.hp, se = e.hp;
      if (opt.scenes) {
        const after = x => x === u ? su - f.back : se - f.hit;
        $('arena').hidden = false; Music.duck(true);
        await Battle.play($('battle'), { type: [L.type, Q.type], hp: [L.hp, Q.hp], after: [after(L), after(Q)], first: u.owner, counter: f.back > 0, ch: m.t[i], sfx }, calm ? 4 : 1);
        $('arena').hidden = true; Music.duck(false);
      }
      perform(a); moving = null;
      const flip = x => s.units.includes(x); // steht auf der anderen Seite wieder auf
      if (!opt.scenes || f.hit >= se) blast(i); float(i, f.hit >= se && flip(e) ? 'Übergelaufen!' : '−' + f.hit, f.hit >= se && flip(e) ? '#ffd45e' : undefined); if (f.back) { const gone = f.back >= su; float(a.to, gone && flip(u) ? 'Übergelaufen!' : '−' + f.back, gone && flip(u) ? '#ffd45e' : undefined); if (gone) blast(a.to); }
      await wait(opt.scenes ? 260 : 520);
    } else {
      const r = perform(a); moving = null; scan(); if (!lit(a.to)) return r;
      if (a.act === 'capture') { float(a.to, r.captured ? 'Erobert!' : Math.round(u.cap / R.capNeed(m, a.to) * 100) + ' %', '#fff3b0'); tone(r.captured ? 440 : 330, r.captured ? 880 : 380, 0.25); await wait(380); }
      else if (a.act === 'supply') float(a.to, 'Versorgt', '#bff3b4'); else if (a.act === 'wait') tone(300, 260, 0.05);
      if (r.ambush) float(r.at, 'Besetzt!', '#ffd45e');
      return r;
    }
    return {};
  }
  async function act(a) {
    if (busy) return;
    const id = game; a = { id: sel.id, to: dest, ...a }; busy = true; cur = dest; const keep = { id: sel.id, x: dest % m.w, y: dest / m.w | 0 }; clear(); moving = keep; refresh();
    await execute(a); if (id !== game) return;
    busy = false; refresh(); finish(); cv.focus({ preventScroll: true });
  }
  async function say(text, sub, ms = 1100) { const b = $('banner'); b.replaceChildren(text, el('small', sub || '')); b.hidden = false; await wait(ms); b.hidden = true; }
  async function power(byAI) {
    if ((busy && byAI !== true) || !R.canPower(s)) return;
    const c = R.co(s, s.turn), id = game; busy = true; clear(); R.usePower(s); Log.add({ act: 'power' }); tone(220, 880, 0.5, 'sawtooth'); refresh(); await say(c.title, `${c.name}: ${c.power}`, 1500);
    if (id !== game) return; if (human()) { busy = false; refresh(); }
  }
  function finish() {
    if (s.winner < 0) return false;
    clear(); store.set('save', null); Log.done(s); refresh(); Music.play(null); (level === 'two' || s.winner === 0 ? [262, 330, 392, 523] : [392, 330, 262, 196]).forEach((f, i) => setTimeout(() => tone(f, f, 0.25), i * 150));
    const id = game, won = level === 'two' ? Art.TEAM[s.winner].name + ' siegt!' : s.winner === 0 ? 'Sieg!' : 'Niederlage';
    const how = s.points ? `Nach Runde ${s.round} zählt die stärkere Armee: ${s.points[0]} zu ${s.points[1]}` : s.mode === 'ente' && s.units.filter(u => u.type === 'ente').length < 2 ? `Ente erlegt in Runde ${s.round}` : !s.quit ? `Entschieden in Runde ${s.round}` : `${level !== 'two' && s.winner === 1 ? 'Du hast' : Art.TEAM[1 - s.winner].name + ' hat'} in Runde ${s.round} aufgegeben`;
    document.documentElement.style.setProperty('--team', Art.TEAM[s.winner].D);
    say(won, how, 3200).then(() => { if (id === game) menu(`${won} ${how}. Lust auf eine Revanche?`); });
    return true;
  }
  let home = null; // wohin die Kamera nach dem Gegnerzug zurückkehrt
  async function begin() { // Beginn eines Zuges ansagen, KI spielen lassen
    const id = game;
    for (;;) {
      busy = true; clear(); refresh(); Music.play(s.cos[s.turn]);
      if (human()) store.set('save', { level, state: R.save(s), log: Log.now() });
      if (s.fog && level === 'two') { // Gerät weitergeben, ohne etwas zu verraten
        curtain = true; refresh(); $('whose').textContent = Art.TEAM[s.turn].name + ' ist dran'; $('pass').showModal();
        await new Promise(r => { $('ready').onclick = r; }); $('pass').close(); if (id !== game) return; curtain = false; refresh(); }
      const news = s.wx && s.turn === 0 && s.round > 1 && s.sky !== R.skyAt(s.wx, s.round - 1) ? R.SKIES[s.sky] : null;
      const kater = s.turn === 0 && R.buzz(s) < 0; if (s.mode && s.round === 1 && s.turn === 0) { await say(rules().name, rules().rule, 2600); if (id !== game) return; }
      await say(kater ? 'Kaffeekater' : Art.TEAM[s.turn].name, kater ? 'Diese Runde sind alle ein Feld langsamer' : news ? `Runde ${s.round} · ${news.name}: ${news.info}` : `Runde ${s.round}`, news || kater ? 1900 : 900); if (id !== game) return;
      if (human()) { busy = false; refresh(); if (home !== null) { const i = home; home = null; follow(i); } return; }
      if (opt.yield && AI.hopeless(s)) { R.resign(s); Log.add({ act: 'quit' }); finish(); busy = false; return; }
      thinking = true; refresh();
      const plan = async max => {
        const t0 = performance.now(), gen = AI.think(s, level, () => performance.now() - t0 > max); let r, slot = performance.now();
        do { r = gen.next(); if (performance.now() - slot > 14) { await wait(0); if (id !== game) return []; slot = performance.now(); } } while (!r.done);
        return r.value;
      };
      AI.remember(s); let acts = await plan(level === 'brutal' ? 7000 : 3000), looks = 0; if (id !== game) return;
      thinking = false; refresh();
      for (let n = 0; n < acts.length; n++) {
        if (!AI.valid(s, acts[n])) { acts = await plan(1500); if (id !== game) return; n = -1; continue; }
        const a = acts[n], before = AI.seen(s); let r = null;
        if (a.act === 'power') { await power(true); }
        else if (a.act === 'build') { const u = AI.apply(s, a); Log.add(a); if (lit(a.i)) { tone(240, 520, 0.12); if (a.type === 'box') { float(a.i, U[u.type].name + '!', '#ffd45e'); await wait(450); } else await wait(120); } }
        else { const u = s.units.find(e => e.id === a.id); await slide(u, route(u, a.to)); if (id !== game) return; r = await execute(a); }
        if (id !== game) return;
        busy = true; refresh(); await wait(s.fog ? 15 : 60); AI.remember(s);
        if (s.fog && s.winner < 0 && ((r && r.ambush) || (AI.seen(s) > before && looks++ < 3))) { acts = await plan(1500); n = -1; if (id !== game) return; } // neu planen
      }
      if (finish()) { busy = false; return; }
      pass();
      if (finish()) { busy = false; return; }
    }
  }
  function giveUp() { if (busy || s.winner >= 0 || !human() || !sure('quit')) return; $('opts').close(); R.resign(s); Log.add({ act: 'quit' }); finish(); }
  function pass() { const lost = R.endTurn(s); Log.add({ act: 'end' }); for (const u of lost) { blast(u.i); float(u.i, 'Kein Treibstoff'); } }
  function endTurn() { if (busy || s.winner >= 0 || !human()) return;
    if (s.units.some(u => u.owner === s.turn && !u.done && !u.in) && !sure('end')) return;
    home = level === 'two' ? null : cur; clear(); pass(); if (!finish()) begin(); }

  async function pick(i) {
    if (busy || s.winner >= 0) return;
    cur = i; const o = look(i);
    if (drop) {
      const d = drop.free.find(d => d.to === i); if (!d) return cancel();
      const list = [...drop.list, d], used = new Set(list.flatMap(x => [x.to, 'u' + x.id])), free = R.drops(s, sel, drop.to).filter(x => !used.has(x.to) && !used.has('u' + x.id));
      if (!free.length) return act({ act: 'unload', drops: list });
      drop = { ...drop, list, free }; return refresh();
    }
    if (sel) {
      const from = dest === null ? sel.i : dest, e = R.targets(s, sel, from).find(t => t === o);
      if (e && aim !== e) { aim = e; dest = from; tone(420, 520, 0.06); return refresh(); } // erst Vorschau, nochmal tippen greift an
      if (e) { dest = from; return act({ act: 'attack', target: e.id }); }
      if (o && o.owner !== s.turn && far(sel)) { // sagen, warum der Schuss nicht geht
        const C = U[sel.type], d = R.dist(m, from, i);
        float(i, from !== sel.i ? 'Erst nächsten Zug' : !sel.ammo ? 'Keine Munition' : d < C.min ? 'Zu nah' : d > C.max ? 'Zu weit weg' : 'Kein mögliches Ziel', '#ffd45e'); return refresh();
      }
      if (dest !== null) return cancel();
      if (area.cost[i] !== 99 && (R.canStop(s, sel, i) || R.canLoad(s, sel, i) || R.canMerge(s, sel, i))) {
        const id = game, u = sel, stop = R.trap(s, u, i, area); busy = true; await slide(u, route(u, i, area)); if (id !== game) return;
        if (stop !== null) { clear(); await execute({ id: u.id, to: i, act: 'wait' }); if (id !== game) return; busy = false; refresh(); return; }
        busy = false; moving = null; dest = i; return refresh();
      }
      clear();
    } else if (deck) clear(); else { const same = foeView && foeView.of === o; clear(); if (same) return refresh(); }
    if (o && o.owner === s.turn && (aboard(o).length || yard(o))) deck = o;
    if (o && o.owner === s.turn && !o.done) { sel = o; area = R.reach(s, o); tone(420, 520, 0.06); }
    else if (o && o.owner !== s.turn) { // Gefahrenbereich des Gegners
      const C = U[o.type], out = new Set();
      if (C.max) for (const j of C.min > 1 ? [o.i] : R.reach(s, o).list) for (let k = 0; k < m.n; k++) { const d = R.dist(m, j, k); if (d >= C.min && d <= C.max) out.add(k); }
      foeView = out; foeView.of = o;
    } else if (!o && R.TILES[m.t[i]].builds && s.owner[i] === s.turn && s.mode !== 'armee') { shop = i; tone(350, 420, 0.06); }
    refresh();
  }

  // --- Menü ---
  let clip = ''; // Text liegt schon bereit, denn Safari erlaubt das Kopieren nur direkt beim Tippen
  function share(done) {
    const { fresh, all } = Log.count(), n = fresh || all; $('share').hidden = !all; clip = ''; $('share').disabled = true; Log.text().then(t => { clip = t; $('share').disabled = false; }, () => {});
    $('share').textContent = done ? 'Kopiert, jetzt im Chat mit Claude einfügen' : `Spielverlauf kopieren (${n})`;
  }
  function copyText(t) { // Ersatzweg für ältere Browser
    const a = el('textarea', t); a.readOnly = true; a.style.cssText = 'position:fixed;opacity:0'; $('menu').append(a); a.select(); a.setSelectionRange(0, t.length); const ok = document.execCommand('copy'); a.remove(); return ok;
  }
  function menu(lead) {
    share();
    if (lead) $('lead').textContent = lead;
    Music.play('menu');
    const choose = (box, items, now, make, set) => { box.replaceChildren(...items.map(k => { const b = make(k); b.setAttribute('aria-pressed', k === now()); b.onclick = () => { set(k); store.set('opt', opt); [...box.children].forEach((c, n) => c.setAttribute('aria-pressed', items[n] === now())); label(); }; return b; })); };
    const label = () => { for (const n of [2, 4]) if ($('extras').children[n]) $('extras').children[n].disabled = opt.level === 'two'; $('co0').textContent = opt.level === 'two' ? 'Kommandeur Nordküste' : 'Dein Kommandeur'; $('co1').textContent = opt.level === 'two' ? 'Kommandeur Rotes Kap' : 'Kommandeur des Gegners'; };
    const mode = () => { const M = R.MODES[opt.mode], t = el('span', 'Modus: ' + M.name); t.append(el('small', M.note)); $('mode').replaceChildren(t, el('i', '›')); };
    $('mode').onclick = () => {
      $('modelist').replaceChildren(...Object.keys(R.MODES).map(k => { const M = R.MODES[k], b = el('button', M.name); b.append(el('small', M.note + (M.map ? '. Mit eigener Karte' : ''))); b.setAttribute('aria-pressed', k === opt.mode);
        b.onclick = () => { const own = R.MODES[k].map; if (k !== opt.mode) { if (own) { if (!R.SPECIAL.some(d => d.id === opt.map)) opt.last = opt.map; opt.map = own; } else if (R.SPECIAL.some(d => d.id === opt.map)) opt.map = R.MAPS.some(d => d.id === opt.last) ? opt.last : R.MAPS[0].id; } opt.mode = k; store.set('opt', opt); $('modes').close(); cards(); mode(); }; return b; }));
      $('modes').onclick = e => { if (e.target === $('modes')) $('modes').close(); }; $('modes').showModal();
    };
    const cards = () => { choose($('maps'), mapsFor(opt.mode).map(d => d.id), () => opt.map, id => {
      const M = R.getMap(id), c = document.createElement('canvas'), z = 8, q = c.getContext('2d'); c.width = M.w * z; c.height = M.h * z;
      const col = { '.': '#93cb66', t: '#3f8f4e', m: '#9a8577', r: '#66b7ea', '#': '#8d929f', '=': '#c6cbd4', '~': '#3f8dd0', o: '#77859a', b: '#f3e0a4' }, st = R.newGame(id);
      M.t.forEach((t, i) => { q.fillStyle = col[t] || (st.owner[i] < 0 ? '#ffffff' : Art.TEAM[st.owner[i]].M); q.fillRect(i % M.w * z, (i / M.w | 0) * z, z, z); });
      const b = el('button'); b.append(c, M.name, el('small', M.note)); return b;
    }, k => { opt.map = k; }); const q = $('maps'), b = q.querySelector('[aria-pressed=true]'); if (b) q.scrollLeft = b.offsetLeft - q.offsetLeft - (q.clientWidth - b.offsetWidth) / 2; };
    cards(); mode();
    const LV = { normal: ['Normal', 'Zum Einsteigen'], schwer: ['Schwer', 'Plant mit deinen Gegenangriffen'], brutal: ['Brutal', 'Rechnet viele Züge durch'], two: ['Zu zweit', 'Abwechselnd an einem Gerät'] };
    choose($('levels'), Object.keys(LV), () => opt.level, k => { const b = el('button', LV[k][0]); b.append(el('small', LV[k][1])); return b; }, k => { opt.level = k; });
    document.querySelectorAll('.cos').forEach(box => { const side = +box.dataset.side; choose(box, Object.keys(R.COS), () => opt.cos[side], k => { const b = el('button'), d = el('span', R.COS[k].name); d.append(el('small', R.COS[k].info)); b.append(World.portrait(k), d); return b; }, k => { opt.cos[side] = k; }); });
    const EXTRA = { fog: ['Nebel des Krieges', 'Du siehst nur, was deine Truppen sehen'], weather: ['Wetter', 'Regen, Schnee und Sturm bremsen Truppen'], edge: ['Vorsprung für den Gegner', 'Die KI bekommt 25 % mehr Geld'], wing: ['Bordflugzeuge', 'Träger bauen eigene Flugzeuge an Bord'], yield: ['KI darf aufgeben', 'Sie ergibt sich, wenn sie keine Chance mehr hat'] };
    $('extras').replaceChildren(...Object.keys(EXTRA).map(k => { const b = el('button'), set = () => { b.replaceChildren(`${EXTRA[k][0]}: ${opt[k] ? 'an' : 'aus'}`, el('small', EXTRA[k][1])); b.setAttribute('aria-pressed', !!opt[k]); }; b.onclick = () => { opt[k] = !opt[k]; store.set('opt', opt); set(); }; set(); return b; }));
    label(); $('resume').disabled = !store.get('save');
    if (!$('menu').open) $('menu').showModal();
    document.querySelectorAll('.cards [aria-pressed=true]').forEach(b => { const q = b.parentNode; q.scrollLeft = b.offsetLeft - q.offsetLeft - (q.clientWidth - b.offsetWidth) / 2; }); $('menu').scrollTop = 0;
  }
  function launch(state, lv, log) { game++; s = state; level = lv; if (log === undefined) Log.begin(R, s, lv); else Log.resume(log); busy = thinking = curtain = false; moving = null; fx = []; $('banner').hidden = $('arena').hidden = true; clear(); $('menu').close(); setMap(); cur = m.buildings.find(i => m.t[i] === 'Q' && s.owner[i] === s.turn) || 0; zoom(50); see(cur, 0); home = null; begin(); cv.focus({ preventScroll: true }); }
  $('start').onclick = () => launch(R.newGame(opt.map, opt.cos.slice(), { fog: opt.fog, weather: opt.weather, wing: opt.wing, edge: opt.edge && opt.level !== 'two', mode: opt.mode, seed: Math.random() * 1e6 | 0 }), opt.level);
  $('resume').onclick = () => { const v = store.get('save'); if (v) launch(R.load(v.state), v.level, v.log || null); };
  $('share').onclick = async () => {
    if (!clip) return; let ok = false;
    try { await navigator.clipboard.writeText(clip); ok = true; } catch (e) { ok = copyText(clip); }
    if (ok) { Log.copied(); share(true); } else $('share').textContent = 'Kopieren ging nicht, bitte nochmal tippen';
  };
  $('more').onclick = () => $('opts').showModal(); $('back').onclick = () => $('opts').close(); $('new').onclick = () => { $('opts').close(); menu(); }; $('end').onclick = endTurn; $('quit').onclick = giveUp; $('close').onclick = () => $('book').close();
  $('scenes').onclick = () => { opt.scenes = !opt.scenes; store.set('opt', opt); refresh(); };
  $('sound').onclick = () => { opt.sound = !opt.sound; store.set('opt', opt); refresh(); };
  $('pass').oncancel = e => e.preventDefault();
  $('music').onclick = () => { opt.music = (opt.music + 2) % 3; Music.setVolume(opt.music / 2); store.set('opt', opt); refresh(); };
  $('codex').onclick = () => {
    $('opts').close();
    $('units').replaceChildren(...Object.keys(U).map(t => { const C = U[t], d = el('div'), b = el('span', C.name); b.append(el('small', `${C.only ? 'Nur im Modus Entenjagd' : C.cost + ' Geld'} · Bewegung ${C.move}${C.max ? ` · Reichweite ${C.min === C.max ? C.max : C.min + '–' + C.max}` : ''}`), el('small', C.info)); if (strong(t)) b.append(el('small', 'Stark gegen ' + strong(t))); d.append(pic(t), b); return d; }));
    $('book').showModal();
  };

  // --- Eingabe ---
  const cell = e => { const b = cv.getBoundingClientRect(), x = Math.max(0, Math.min(m.w - 1, (e.clientX - b.left) / b.width * m.w | 0)), y = Math.max(0, Math.min(m.h - 1, (e.clientY - b.top) / b.height * m.h | 0)); return y * m.w + x; };
  const fingers = new Map(); let drag = null, pinch = null, swiped = false;
  const spread = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  board.onpointerdown = e => {
    if (e.button) return; if (!fingers.size) swiped = false; ride++; touched = performance.now(); // hält auch den Schwung an
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) { pinch = { ...spread(), z }; drag = null; swiped = true; } else if (fingers.size === 1) drag = { x: e.clientX, y: e.clientY, vx: 0, vy: 0, t: e.timeStamp };
  };
  board.onpointermove = e => {
    const f = fingers.get(e.pointerId);
    if (!f) { if (e.pointerType === 'mouse') { const c = cell(e); if (c !== cur && !busy && dest === null) { cur = c; info(); } } return; }
    f.x = e.clientX; f.y = e.clientY; touched = performance.now();
    if (pinch && fingers.size === 2) { const n = spread(); board.scrollLeft -= n.x - pinch.x; board.scrollTop -= n.y - pinch.y; pinch.x = n.x; pinch.y = n.y; zoom(pinch.z * n.d / pinch.d, n.x, n.y); return; }
    if (!drag) return;
    const dx = f.x - drag.x, dy = f.y - drag.y; if (!swiped && Math.hypot(dx, dy) < 10) return;
    if (!swiped) { swiped = true; drag.x = f.x; drag.y = f.y; drag.t = e.timeStamp; if (e.pointerType === 'mouse') board.setPointerCapture(e.pointerId); return; }
    const dt = Math.max(1, e.timeStamp - drag.t); drag.vx = drag.vx * 0.6 + dx / dt * 0.4; drag.vy = drag.vy * 0.6 + dy / dt * 0.4;
    board.scrollLeft -= dx; board.scrollTop -= dy; drag.x = f.x; drag.y = f.y; drag.t = e.timeStamp;
  };
  const lift = e => {
    if (!fingers.delete(e.pointerId)) return; pinch = null;
    if (fingers.size) { const f = [...fingers.values()][0]; drag = { x: f.x, y: f.y, vx: 0, vy: 0, t: e.timeStamp }; return; }
    const d = drag; drag = null; if (!d || !swiped || calm || e.timeStamp - d.t > 60) return;
    const id = ++ride; let t = performance.now(), { vx, vy } = d; // Schwung
    const glide = () => { if (id !== ride) return; const n = performance.now(), dt = n - t; t = n; board.scrollLeft -= vx * dt; board.scrollTop -= vy * dt; const k = 0.996 ** dt; vx *= k; vy *= k; if (Math.hypot(vx, vy) > 0.03) requestAnimationFrame(glide); };
    requestAnimationFrame(glide);
  };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  cv.onclick = e => {
    if (swiped) { swiped = false; return; }
    if (z < 30) return zoom(50, e.clientX, e.clientY); // zu klein zum Treffen: erst heranholen
    pick(cell(e));
  };
  board.onwheel = e => { e.preventDefault(); zoom(z * (e.deltaY < 0 ? 1.12 : 0.89), e.clientX, e.clientY); };
  document.addEventListener('gesturestart', e => e.preventDefault());
  $('zoom').onclick = () => { if (z > least() * 1.05) zoom(least()); else { zoom(50); see(cur, 0); } };
  $('arena').onclick = e => { if (e.target !== $('battle')) $('battle').click(); };
  cv.oncontextmenu = e => { e.preventDefault(); cancel(); };
  document.onkeydown = e => {
    if ($('pass').open || $('menu').open || $('book').open || $('opts').open || e.metaKey || e.ctrlKey || e.altKey) return;
    const d = { ArrowUp: -m.w, ArrowDown: m.w, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === 'Escape') cancel(); else if (e.key === 'e' || e.key === 'E') endTurn();
    else if (document.activeElement !== cv) return;
    else if (d) { const n = cur + d; if (n >= 0 && n < m.n && !(Math.abs(d) === 1 && (n / m.w | 0) !== (cur / m.w | 0))) { cur = n; info(); } e.preventDefault(); }
    else if (e.key === 'Enter' || e.key === ' ') { pick(cur); e.preventDefault(); }
  };
  function fit() { zoom(z); popup(); }
  new ResizeObserver(fit).observe(board);
  $('menu').onclose = () => { if (s.winner < 0) Music.play(s.cos[s.turn]); };
  Music.setVolume(opt.music / 2); setMap(); refresh(); requestAnimationFrame(frame); menu();
})();
