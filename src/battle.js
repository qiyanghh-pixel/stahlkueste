// Kampfszene: ein gemeinsames Panorama, beide Verbände fahren aufeinander zu und schießen.
(function (root) {
  const W = 960, H = 420, K = 3, S = 48 * K;
  const ease = t => 1 - (1 - t) ** 3, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const back = {};
  function scenery(ch) { // Hintergrund je Gelände, halbe Auflösung mit klaren Kanten
    const kind = '~o'.includes(ch) ? 'sea' : ch === 'H' || ch === 'b' ? 'coast' : 'CFAQ'.includes(ch) ? 'city' : ch === 'm' ? 'hill' : ch === 't' ? 'wood' : 'land';
    if (back[kind]) return back[kind];
    const p = new Art.Pix(480, 210, 2), h = World.hash;
    p.shade((x, y) => y < 34 ? '#6fc0f0' : y < 60 ? '#8bd0f5' : y < 84 ? '#ade0f8' : '#cdeefb');
    for (const [x, y, r] of [[70, 40, 16], [96, 36, 20], [120, 42, 13], [330, 28, 14], [352, 25, 18], [375, 31, 12], [230, 62, 9], [244, 60, 12]]) p.ell(x, y, r * 1.5, r * 0.7, '#ffffff');
    const ridge = (y0, amp, f, c) => p.shade((x, y) => y > y0 + Math.sin(x / f) * amp + Math.sin(x / f * 2.3 + 1) * amp * 0.5 && y < 130 ? c : null);
    if (kind === 'sea') { p.rect(0, 96, 480, 114, '#3f8dd0').rect(0, 96, 480, 3, '#8fd0f2'); for (let n = 0; n < 130; n++) { const y = 102 + h(n, 1) * 106; p.rect(h(n, 2) * 480, y, 5 + (y - 96) / 7, 1 + (y - 96) / 70, n % 3 ? '#5fb0e6' : '#357fc2'); } }
    else {
      ridge(84, 9, 34, '#8fb7c9'); ridge(96, 7, 21, '#6fa679');
      if (kind === 'hill') for (const [x, w, t] of [[90, 90, 46], [250, 120, 34], [400, 80, 52]]) p.poly([[x - w, 124], [x, t], [x + w, 124]], '#9a8577').poly([[x, t], [x + w, 124], [x + 12, 124]], '#75645f').poly([[x, t], [x + w * 0.24, t + 21], [x + 4, t + 15], [x - w * 0.24, t + 21]], '#f5f7fa');
      if (kind === 'city') for (let n = 0; n < 17; n++) { const w = 20 + h(n, 3) * 14, t = 44 + h(n, 4) * 46, x = n * 29 - 6; p.rect(x, t, w, 86, n % 2 ? '#c9d2dd' : '#b0bccb').rect(x, t, w, 4, '#8794a8'); for (let b = t + 9; b < 114; b += 9) for (let a = x + 3; a < x + w - 4; a += 7) p.rect(a, b, 4, 5, h(a | 0, b | 0) < 0.3 ? '#ffe9a0' : '#7fa9c6'); }
      const coast = kind === 'coast'; p.rect(0, 112, 480, 98, coast ? '#f0dc9f' : '#92c964');
      if (coast) p.rect(0, 100, 480, 14, '#3f8dd0').rect(0, 113, 480, 2, '#e9f8ff');
      for (let n = 0; n < 170; n++) { const y = 114 + h(n, 5) * 94; p.rect(h(n, 6) * 480, y, 3 + (y - 112) / 11, 1 + (y - 112) / 60, coast ? '#dcc387' : n % 3 ? '#7fb655' : '#a9da7c'); }
      if (!coast) p.poly([[0, 150], [480, 150], [480, 196], [0, 196]], '#b69b6d').rect(0, 150, 480, 2, '#d3ba8b').rect(0, 193, 480, 3, '#957d55');
      if (kind === 'wood') for (let n = 0; n < 24; n++) { const x = n * 21, r = 13 + h(n, 7) * 7; p.rect(x - 2, 110, 4, 13, '#7a5136').ell(x, 101, r, r + 4, '#2f7d46').ell(x - 3, 97, r * 0.75, r * 0.8, '#48a055').ell(x - 5, 91, r * 0.35, r * 0.3, '#8dd173'); }
    }
    return back[kind] = p.canvas();
  }

  // o = {type:[links,rechts], hp:[vorher], after:[nachher], first: 0|1, counter, ch, names, sfx}
  function play(cv, o, speed = 1) {
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), bg = scenery(o.ch), U = Rules.UNITS;
    const count = (t, hp) => hp <= 0 ? 0 : U[t].only ? 1 : Math.ceil(hp / (U[t].cls === 'land' ? 25 : 50));
    const n0 = [0, 1].map(e => Math.max(1, count(o.type[e], o.hp[e]))), n1 = [0, 1].map(e => count(o.type[e], o.after[e]));
    const spot = (e, i) => { const land = U[o.type[e]].cls === 'land', dx = land ? [250, 120, 200, 60][i] : [215, 85][i], y = land ? [262, 262, 206, 206][i] : [250, 190][i]; return { x: e ? W - dx - S * 0.62 : dx - S * 0.38, y: U[o.type[e]].cls === 'air' ? y - 95 : y }; };
    const T = { inn: 380, a: 460, hitA: 820, b: 1500, hitB: 1860 }, end = o.counter ? 2650 : 1750;
    const shots = [{ from: o.first, t: T.a, hit: T.hitA }]; if (o.counter) shots.push({ from: 1 - o.first, t: T.b, hit: T.hitB });
    const fired = new Set(); let start = null, skip = false;
    const style = t => ['inf', 'spz', 'ente'].includes(t) ? 'mg' : ['at', 'heli', 'jet', 'nav', 'cru'].includes(t) ? 'rocket' : t === 'bomb' ? 'bomb' : t === 'sub' || t === 'torp' ? 'torpedo' : t === 'aa' || t === 'car' ? 'flak' : 'shell';
    const boom = (x, y, p, r) => { if (p < 0 || p > 1) return; for (let i = 0; i < 14; i++) { const a = i * 2.4 + r, d = ease(p) * (22 + (i * 37 % 40)), z = (1 - p) * (30 - i % 5 * 4); g.fillStyle = p < 0.2 ? '#ffffff' : ['#ffe27a', '#ff9d3c', '#e2562f', '#5b5560'][Math.min(3, (p * 4 + i % 2) | 0)]; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8 - p * 22, Math.max(0, z), 0, 7); g.fill(); } };
    function frame(t) {
      const shake = shots.some(s => t > s.hit && t < s.hit + 180) ? (t % 40 < 20 ? 5 : -5) : 0;
      g.imageSmoothingEnabled = false; g.setTransform(1, 0, 0, 1, shake, 0); g.drawImage(bg, 0, 0, W, H);
      const hpNow = [...o.hp];
      for (const s of shots) { const v = 1 - s.from; hpNow[v] = o.hp[v] + (o.after[v] - o.hp[v]) * clamp((t - s.hit) / 350, 0, 1); }
      for (const e of [0, 1]) {
        const slide = (1 - ease(clamp(t / T.inn, 0, 1))) * 420 * (e ? 1 : -1), hit = shots.find(s => s.from !== e), type = o.type[e];
        for (const i of [2, 3, 1, 0]) {
          if (i >= n0[e]) continue;
          const dies = i >= n1[e], dt = hit ? t - hit.hit - i * 70 : -1, p = spot(e, i), x = p.x + slide;
          if (!(dies && dt > 160)) {
            const f = (t / (U[type].cls === 'air' ? 60 : 130) | 0) % 2 * (t < T.inn || U[type].cls !== 'land' ? 1 : 0), kick = shots.some(s => s.from === e && t > s.t && t < s.t + 90) ? (e ? 7 : -7) : 0;
            g.fillStyle = 'rgba(20,24,36,.22)'; g.beginPath(); g.ellipse(x + S / 2, p.y + (U[type].cls === 'air' ? S + 82 : S * 0.86), S * 0.4, 9, 0, 0, 7); if (U[type].cls !== 'sea') g.fill();
            g.drawImage(Art.unit(type, e, f, K), Math.round(x + kick), Math.round(p.y + (U[type].cls === 'land' ? 0 : Math.sin(t / 220 + i) * 5)));
          }
          if (hit && dt > 0) boom(p.x + S / 2, p.y + S * 0.6, dt / (dies ? 620 : 380), i);
        }
      }
      for (const s of shots) {
        const e = s.from, st = style(o.type[e]), n = e === o.first ? n0[e] : Math.max(1, n1[e]), p = (t - s.t) / (s.hit - s.t);
        if (p < 0 || p > 1) continue;
        for (let i = 0; i < n; i++) {
          const a = spot(e, i), b = spot(1 - e, i % n0[1 - e]), x0 = a.x + (e ? 6 : S - 6), y0 = a.y + S * (st === 'mg' ? 0.52 : 0.3), x1 = b.x + S / 2, y1 = b.y + S * 0.6;
          if (p < 0.3) { g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(x0, y0, 17 * (1 - p * 3), 0, 7); g.fill(); g.fillStyle = '#ff9d3c'; g.beginPath(); g.arc(x0 + (e ? -10 : 10), y0, 10 * (1 - p * 3), 0, 7); g.fill(); }
          const at = q => ({ x: x0 + (x1 - x0) * q, y: st === 'bomb' ? y0 + (y1 - y0) * q * q : y0 + (y1 - y0) * q - (st === 'shell' ? Math.sin(q * Math.PI) * 70 : 0) });
          const reps = st === 'mg' || st === 'flak' ? 5 : 1;
          for (let r = 0; r < reps; r++) {
            const q = p * 1.35 - r * 0.09 - i * 0.04; if (q < 0 || q > 1) continue;
            const c = at(q), d = at(Math.max(0, q - 0.05));
            g.strokeStyle = st === 'torpedo' ? '#eaf8ff' : st === 'rocket' ? '#ffffff' : '#ffe27a'; g.lineWidth = reps > 1 ? 4 : 8; g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(c.x, c.y); g.stroke();
            if (reps === 1) { g.fillStyle = '#363d4a'; g.beginPath(); g.arc(c.x, c.y, 6, 0, 7); g.fill(); }
          }
        }
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      for (const e of [0, 1]) { // Anzeigen
        const x = e ? W - 330 : 0; g.fillStyle = '#141824'; g.beginPath(); g.moveTo(x + (e ? 26 : 0), 0); g.lineTo(x + 330, 0); g.lineTo(x + (e ? 330 : 304), 62); g.lineTo(x, 62); g.fill();
        g.fillStyle = Art.TEAM[e].M; g.fillRect(e ? x + 24 : x, 0, e ? 306 : 306, 5);
        g.fillStyle = '#fff'; g.font = '700 20px system-ui, sans-serif'; g.textAlign = e ? 'right' : 'left'; g.fillText(U[o.type[e]].name, e ? W - 16 : 16, 30);
        g.fillText(Math.ceil(hpNow[e]) + ' %', e ? W - 212 : 262, 53); g.fillStyle = '#3a4152'; g.fillRect(e ? W - 196 : 16, 40, 180, 13);
        g.fillStyle = hpNow[e] > 60 ? '#6fd36b' : hpNow[e] > 30 ? '#ffd45e' : '#ff5f4d'; const w = 180 * hpNow[e] / 100; g.fillRect(e ? W - 16 - w : 16, 40, w, 13);
      }
    }
    cv.onclick = () => { skip = true; };
    return new Promise(done => {
      const step = now => {
        if (start === null) start = now;
        const t = (now - start) * speed;
        for (const s of shots) { if (t > s.t && !fired.has(s.t)) { fired.add(s.t); o.sfx('shot', style(o.type[s.from])); } if (t > s.hit && !fired.has(s.hit)) { fired.add(s.hit); o.sfx('boom'); } }
        frame(Math.min(t, end));
        if (skip || t > end) { cv.onclick = null; done(); } else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
  root.Battle = { play, scenery };
})(this);
