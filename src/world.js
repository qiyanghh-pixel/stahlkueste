// Gelände, Gebäude und Kommandeur-Porträts (eigene Grafik, per Code gezeichnet)
(function (root) {
  const { Pix, TEAM, C } = Art, { INK, G1, G2, G3, G4, GL, GD, GOLD, WHITE } = C;
  const NEUTRAL = { L: '#f4f5f7', M: '#c6cbd4', D: '#979eac', X: '#6c7384' };
  const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483629) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const OY = 14; // Überstand hoher Objekte nach oben
  const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function ground(m, i, k) {
    const p = new Pix(48, 48, k), X = i % m.w, Y = (i / m.w) | 0, c = m.t[i], sea = '~o'.includes(c);
    const N = (dx, dy) => { const x = X + dx, y = Y + dy; return x < 0 || y < 0 || x >= m.w || y >= m.h ? (sea || c === 'b' ? '~' : c === 'r' ? 'r' : '.') : m.t[y * m.w + x]; };
    const around = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) around.push([dx, dy, N(dx, dy)]);
    const near = (x, y, ok) => { let d = 99; for (const [dx, dy, t] of around) if (ok(t)) d = Math.min(d, Math.hypot(Math.max(dx * 48 - x, x - dx * 48 - 48, 0), Math.max(dy * 48 - y, y - dy * 48 - 48, 0))); return d; };
    const wob = (x, y) => Math.sin((x + X * 48) / 5) * 0.9 + Math.sin((y + Y * 48) / 4.3) * 0.9;
    const water = (x, y) => { const v = Math.sin((x + X * 48) / 19 + Math.sin((y + Y * 48) / 23) * 1.7) + Math.sin((y + Y * 48) / 15); return v > 1.1 ? '#4a9bdc' : v < -1.2 ? '#357fc2' : '#3f8dd0'; };
    if (sea) {
      p.shade((x, y) => {
        const w = wob(x, y), a = near(x, y, t => !'~ob'.includes(t)) + w, b = near(x, y, t => t === 'b') + w;
        if (a < 3) return '#e6d49a'; if (a < 5 || b < 1.5) return '#e9f8ff'; if (a < 11 || b < 9) return '#66b7ea';
        return water(x, y);
      });
      if (c === 'o') for (const [x, y, r] of [[13, 15, 6], [32, 12, 5], [25, 28, 7], [11, 36, 4.5], [38, 35, 5.5]]) {
        p.ell(x, y + 2, r + 3, r * 0.8 + 1.6, '#d8f2ff').ell(x, y + 1, r + 0.8, r * 0.8, '#54505f').ell(x - 0.5, y - 0.5, r, r * 0.75, '#8a8492').ell(x - 1.6, y - 2, r * 0.5, r * 0.3, '#bdb7c0');
      }
      return p;
    }
    const light = (X + Y) % 2, base = light ? '#93cb66' : '#8bc45f';
    p.rect(0, 0, 48, 48, base);
    for (let n = 0; n < 13; n++) { const x = hash(i, n, 1) * 46, y = hash(i, n, 2) * 46; p.rect(x, y, 2.5, 1, n % 3 ? '#7cb453' : '#abdb7d'); if (n % 3 === 1) p.rect(x + 0.8, y - 1.4, 1, 1.5, '#7cb453'); }
    if (c === '.' && hash(i, 9) < 0.3) for (let n = 0; n < 3; n++) { const x = 6 + hash(i, n, 5) * 34, y = 6 + hash(i, n, 6) * 34; p.rect(x, y, 2, 2, n % 2 ? '#fff3c4' : '#ffd1dc').rect(x + 0.5, y + 0.5, 1, 1, '#f0a93c'); }
    if (c === 'b') p.shade((x, y) => {
      const w = wob(x, y), s = near(x, y, t => '~o'.includes(t)) + w, g = near(x, y, t => !'~ob'.includes(t)) + w * 1.4;
      if (g < 5 && s > 6) return null; if (s < 3) return '#e9f8ff'; if (s < 5) return '#9fd6ef'; if (s < 11) return '#dcc081';
      return hash((x * 2) | 0, (y * 2) | 0, i) < 0.05 ? '#d9c188' : '#f3e0a4';
    });
    const link = set => DIR.filter(([dx, dy]) => set.includes(N(dx, dy)));
    const seg = (x, y, dirs) => { let d = Math.hypot(x - 24, y - 24); for (const [a, b] of dirs) { const t = Math.max(0, Math.min(1, ((x - 24) * a + (y - 24) * b) / 24)); d = Math.min(d, Math.hypot(x - 24 - a * 24 * t, y - 24 - b * 24 * t)); } return d; };
    const wet = (dx, dy) => 'r=~'.includes(N(dx, dy));
    const river = dirs => p.shade((x, y) => { const h = x < 24 ? -1 : 1, v = y < 24 ? -1 : 1, d = (wet(h, 0) && wet(0, v) && wet(h, v) ? 0 : seg(x, y, dirs)) + wob(x, y) * 0.7; return d < 10.5 ? water(x, y) : d < 12.5 ? '#8fd0f2' : d < 15.5 ? '#d9c88c' : null; });
    const roadSet = '#=CFAHQ';
    if (c === 'r') river(link('r=~b'));
    if (c === '=') river(link('r~b'));
    if (c === '#' || c === '=') {
      const dirs = link(roadSet), straight = dirs.length === 2 && dirs[0][0] === -dirs[1][0] && dirs[0][1] === -dirs[1][1];
      if (c === '=') { const hor = dirs.some(d => d[0]); p.rect(...(hor ? [0, 11, 48, 27] : [11, 0, 26, 48]), INK).rect(...(hor ? [0, 12, 48, 24] : [12, 0, 24, 48]), G2).rect(...(hor ? [0, 12, 48, 2] : [12, 0, 2, 48]), WHITE).rect(...(hor ? [0, 34, 48, 2] : [34, 0, 2, 48]), G3); }
      p.shade((x, y) => { const d = seg(x, y, dirs); if (d >= 11) return null; if (d > 9.6) return '#6d7280'; const along = Math.abs(x - 24) > Math.abs(y - 24) ? x : y; return d < 0.9 && dirs.length === 2 && (straight || Math.hypot(x - 24, y - 24) > 7) && along % 12 < 7 ? '#f7e7a6' : '#8d929f'; });
    }
    if ('CFAQ'.includes(c)) p.round(2, 10, 44, 36, 5, '#a9ae9f').round(3, 11, 42, 34, 4, '#c5c9ba');
    if (c === 'H') p.shade((x, y) => { const d = near(x, y, t => '~ob'.includes(t)); return d < 4 ? '#e9f8ff' : d < 6 ? INK : d < 9 ? '#7d8390' : '#b9bec7'; });
    return p;
  }

  const OBJ = {
    t(p, T, i) {
      const tree = (x, y, r, pine) => {
        p.rect(x - 1.5, y, 3, 6, '#7a5136');
        if (pine) p.poly([[x, y - r * 2.5], [x + r * 1.1, y + 2], [x - r * 1.1, y + 2]], '#2f7a4c').poly([[x, y - r * 2.5], [x + r * 0.2, y + 1], [x - r * 1.1, y + 2]], '#4ba05f').poly([[x, y - r * 2.5], [x - r * 0.4, y - r], [x - r * 0.75, y - r * 0.4]], '#86cf7b');
        else p.ell(x, y - r * 0.7, r, r, '#2f7d46').ell(x - r * 0.18, y - r * 0.9, r * 0.8, r * 0.76, '#48a055').ell(x - r * 0.35, y - r * 1.15, r * 0.42, r * 0.34, '#8dd173');
      };
      const v = hash(i, 3) < 0.5;
      tree(12, 13, 8, v); tree(35, 15, 9, !v); tree(23, 25, 9.5, false); tree(9, 36, 8, !v); tree(38, 37, 8.6, v); tree(24, 42, 6.6, true);
    },
    m(p) {
      p.poly([[22, 8], [34, -8], [47, 32], [20, 32]], '#8d7a70').poly([[34, -8], [47, 32], [35, 32]], '#66575a').poly([[34, -8], [38.4, 4], [35, 2], [32, 6], [28.6, 0]], WHITE);
      p.poly([[1, 43], [17, 2], [36, 43]], '#ab9582').poly([[17, 2], [36, 43], [21, 43], [18, 22]], '#7d6a66').poly([[17, 2], [24, 17], [20, 14], [17, 19], [13.6, 14], [10.8, 17.6]], WHITE).poly([[17, 2], [24, 17], [20, 14], [18, 12]], '#cfd9e6');
      p.line(12, 26, 8, 36, 1.4, '#c4b09b').line(15, 30, 13, 38, 1.4, '#c4b09b').poly([[2, 43], [10, 38], [40, 38], [46, 43]], '#6f9a4c');
    },
    C(p, T) {
      const house = (x, y, w, h) => {
        p.rect(x, y, w, h, '#f1ebdc').rect(x + w * 0.68, y, w * 0.32, h, '#cdc4b2').rect(x - 1, y - 3, w + 2, 4, T.M).rect(x - 1, y - 3, w + 2, 1.4, T.L).rect(x + w * 0.68, y - 1.6, w * 0.32 + 1, 2.6, T.D);
        for (let b = y + 4; b < y + h - 5; b += 5) for (let a = x + 1.8; a < x + w - 2.4; a += 4) p.rect(a, b, 2.4, 3, a > x + w * 0.62 ? '#3f7fa6' : GD).rect(a, b, 2.4, 1, GL);
      };
house(18, -9, 13, 30); house(31, 3, 13, 36); house(4, 0, 14, 38); house(17, 18, 15, 24); p.rect(4, 38, 40, 4, '#8b93a3').rect(22, 34, 5, 8, G4).ell(13, 39, 4, 3.4, '#48a055').ell(37, 39.4, 4, 3.4, '#48a055').line(24, -12, 24, -14, 1, G3);
    },
    F(p, T) {
      for (const x of [31, 38]) p.rect(x, -8, 5, 30, '#c98166').rect(x + 3, -8, 2, 30, '#99574b').rect(x, -8, 5, 3, WHITE).rect(x, -2, 5, 2, WHITE);
      p.outline();
      for (let n = 0; n < 3; n++) p.poly([[3 + n * 14, 20], [3 + n * 14, 9], [17 + n * 14, 18], [17 + n * 14, 21]], T.M).poly([[3 + n * 14, 9], [17 + n * 14, 18], [17 + n * 14, 20], [3 + n * 14, 11.6]], T.L).rect(3 + n * 14, 12, 2, 8, GL);
      p.rect(3, 20, 42, 22, '#dfe2e6').rect(3, 20, 42, 3, T.D).rect(38, 23, 7, 19, '#b7bcc6').rect(9, 28, 20, 14, G4).rect(11, 30, 16, 12, '#2b313d');
      for (let n = 0; n < 5; n++) p.poly([[9 + n * 4, 28], [11 + n * 4, 28], [9 + n * 4, 25.4], [7 + n * 4, 25.4]].map(([a, b]) => [Math.max(9, a + 2), b]), GOLD);
      p.rect(33, 27, 4, 4, GD).rect(33, 34, 4, 4, GD).ell(19, 38, 4, 3, G2);
    },
    A(p, T) {
      p.poly([[1, 32], [47, 26], [47, 38], [1, 45]], '#666c7b'); for (let n = 0; n < 4; n++) p.poly([[5 + n * 11, 37.6 - n * 1.5], [11 + n * 11, 36.8 - n * 1.5], [11 + n * 11, 38.6 - n * 1.5], [5 + n * 11, 39.4 - n * 1.5]], WHITE);
      p.fill((x, y) => ((x - 33) / 13) ** 2 + ((y - 26) / 15) ** 2 <= 1 && y < 26, 20, 10, 46, 26, T.M).fill((x, y) => ((x - 31) / 10) ** 2 + ((y - 24) / 12) ** 2 <= 1 && y < 17, 20, 10, 46, 18, T.L)
        .fill((x, y) => ((x - 33) / 9.4) ** 2 + ((y - 26) / 10.4) ** 2 <= 1 && y < 26, 20, 10, 46, 26, G4).rect(32.4, 16, 1.2, 10, G3);
      p.rect(8, 5, 8, 26, '#eceff2').rect(13, 5, 3, 26, '#c1c7d0').poly([[3, -5], [21, -5], [18.6, 5], [5.4, 5]], GD).poly([[3, -5], [12, -5], [10, 1], [4.4, 1]], GL).rect(3, -7, 18, 3, T.M).rect(3, -7, 18, 1.2, T.L).rect(11.4, -5, 1.2, 10, G4).line(12, -7, 12, -12.4, 1.2, G4).ell(12, -12.4, 1.2, 1.2, '#ff5a45');
    },
    H(p, T) {
      p.rect(4, 14, 20, 20, '#eceff2').rect(18, 14, 6, 20, '#c1c7d0').poly([[2, 15], [7, 5], [21, 5], [26, 15]], T.M).poly([[2, 15], [7, 5], [21, 5], [22, 7.6], [8, 7.6], [4.6, 15]], T.L).rect(8, 23, 8, 11, G4).rect(8, 25, 8, 1, G3).rect(8, 28, 8, 1, G3);
      p.rect(31, 4, 3, 32, '#f0b23c').rect(38, 4, 3, 32, '#c4852a').line(32, 34, 39.6, 24, 1.2, '#f0b23c').line(39.6, 24, 32, 14, 1.2, '#f0b23c').poly([[22, -6], [47, -1], [47, 4], [22, -1.6]], '#f0b23c').poly([[22, -3], [47, 2.4], [47, 4], [22, -1.6]], '#c4852a').line(25, -2, 25, 9, 1, G4).rect(22, 9, 6, 5, '#d9604a').rect(22, 9, 6, 1.4, '#ff9b80');
      p.round(9, 36, 9, 6, 1, '#4f9a6c').rect(9, 36, 9, 1.6, '#83c79a').round(20, 37, 8, 5, 1, '#d08a44').rect(20, 37, 8, 1.4, '#f0b877');
    },
    Q(p, T) {
      p.line(38, 20, 38, -12, 1.6, G4).poly([[38, -12], [48, -9], [38, -3]], T.M).poly([[38, -12], [48, -9], [38, -9.4]], T.L);
      p.rect(13, -4, 20, 28, '#e4e7eb').rect(26, -4, 7, 28, '#b6bcc7').rect(11, -7, 24, 5, T.M).rect(11, -7, 24, 1.6, T.L).rect(26, -5, 9, 3, T.D).rect(14, 1, 18, 4, INK).rect(15, 1.8, 7, 1.6, GL).rect(24, 1.8, 6, 1.6, GD);
      p.poly([[17, 13], [22, 9], [27, 13], [27, 17], [22, 13], [17, 17]], T.M).line(17, -7, 14, -13, 1.2, G3).ell(13.4, -11, 4, 2.2, G1);
      p.poly([[2, 26], [8, 20], [40, 20], [46, 26], [46, 41], [2, 41]], '#cdd2d9').poly([[2, 26], [8, 20], [40, 20], [46, 26]], WHITE).rect(2, 26, 44, 3, T.M).rect(36, 29, 10, 12, '#a3aab7').rect(19, 30, 11, 11, G4).rect(24, 30, 1, 11, G2);
      for (let n = 0; n < 4; n++) { p.ell(5 + n * 3.6, 41.4, 2.6, 1.8, '#c9ae78').ell(33 + n * 3.6, 41.4, 2.6, 1.8, '#c9ae78'); }
      for (const x of [6, 12, 32, 38]) p.rect(x, 32, 4, 3, INK).rect(x, 32, 4, 1, GD);
    },
  };
  const memo = {};
  // Objekt über dem Boden (oder null). Höhe 48 + OY.
  function object(ch, owner, seed, k) {
    if (!OBJ[ch]) return null;
    const key = [ch, owner, ch === 't' ? (hash(seed, 3) < 0.5) : 0, k].join();
    if (!memo[key]) { const p = new Pix(48, 48 + OY, k, OY); OBJ[ch](p, owner < 0 ? NEUTRAL : TEAM[owner], seed); memo[key] = p.outline(ch === 't' ? '#1f4a38' : INK).canvas(); }
    return memo[key];
  }

  // --- Porträts 64×64 ---
  const FACE = {
    brandt: { bg: ['#f3b75f', '#e08f45'], skin: ['#f4c8a2', '#d99c78'], hair: ['#b5532c', '#8a3920'], coat: ['#6f7f4a', '#525f36'], style: 'zopf', cap: 'barett' },
    voss:   { bg: ['#7cc3e8', '#4b93c9'], skin: ['#eebf9d', '#c9906f'], hair: ['#e6e8ec', '#b4bac6'], coat: ['#24365e', '#182544'], style: 'bart', cap: 'marine' },
    kade:   { bg: ['#b9a3e6', '#8a72c4'], skin: ['#b9784f', '#935a39'], hair: ['#2a2230', '#18131d'], coat: ['#8a5f3c', '#66442a'], style: 'locken', cap: 'brille' },
    falk:   { bg: ['#9fd08a', '#6fa95f'], skin: ['#f0c4a4', '#cd9474'], hair: ['#6b5a4c', '#4d4037'], coat: ['#8c8f98', '#686b76'], style: 'schnauz', cap: 'helm' },
  };
  function portrait(id, k = 2) {
    const F = FACE[id], p = new Pix(64, 64, k), [S, s] = F.skin, [H, h] = F.hair, [A, a] = F.coat;
    p.poly([[8, 64], [12, 51], [25, 45], [39, 45], [52, 51], [56, 64]], A).poly([[40, 46], [52, 51], [56, 64], [44, 64]], a).rect(26, 40, 12, 9, s).poly([[24, 46], [32, 55], [40, 46], [42, 50], [32, 61], [22, 50]], WHITE).poly([[30, 54], [34, 54], [35, 64], [29, 64]], F.bg[1]);
    p.rect(12, 53, 9, 2.4, GOLD).rect(43, 53, 9, 2.4, GOLD);
    if (F.style === 'zopf') p.ell(32, 24, 17, 18, h).poly([[46, 26], [54, 32], [52, 48], [45, 44]], H).poly([[50, 32], [54, 32], [52, 48], [49, 46]], h);
    if (F.style === 'locken') for (const [x, y] of [[16, 22], [48, 22], [14, 31], [50, 31], [17, 39], [47, 39], [22, 13], [32, 9], [42, 13]]) p.ell(x, y, 7, 7, x > 30 ? h : H);
    p.ell(17.6, 30, 3, 4.4, s).ell(46.4, 30, 3, 4.4, s).fill((x, y) => ((x - 32) / 14.4) ** 2 + ((y - 28) / 17) ** 2 <= 1, 17, 10, 47, 46, S).fill((x, y) => ((x - 32) / 14.4) ** 2 + ((y - 28) / 17) ** 2 <= 1 && x > 40 - (y - 28) * 0.2, 17, 10, 47, 46, s);
    for (const x of [25, 37]) p.ell(x, 29, 3.2, 2.8, WHITE).ell(x + 0.7, 29.2, 1.8, 2.3, INK).rect(x + 0.4, 28, 1, 1, WHITE).line(x - 3.6, 24.4, x + 3.2, 23.8, 1.8, h);
    p.poly([[31, 29], [34, 35.6], [30, 35.6]], s).line(27.6, 39.6, 36, 39.2, 1.5, '#8c3f3a');
    if (F.style === 'bart') p.fill((x, y) => ((x - 32) / 15) ** 2 + ((y - 31) / 17) ** 2 <= 1 && y > 34 && !(y < 41 && y > 38 && Math.abs(x - 32) < 5), 16, 34, 48, 49, H).ell(32, 36.6, 6, 1.8, WHITE);
    if (F.style === 'schnauz') p.poly([[23, 39], [28, 35.4], [36, 35.4], [41, 39], [36, 39.4], [32, 37.6], [28, 39.4]], h);
    if (F.cap === 'barett') p.fill((x, y) => ((x - 30) / 19) ** 2 + ((y - 14) / 9) ** 2 <= 1, 10, 4, 50, 24, '#7d2f3a').ell(26, 10.6, 12, 3.6, '#a8434d').rect(17, 18, 30, 3, INK).ell(40, 15, 2.6, 2.6, GOLD);
    if (F.cap === 'marine') p.poly([[12, 13], [20, 4], [46, 4], [53, 13], [47, 19], [17, 19]], WHITE).poly([[40, 4], [46, 4], [53, 13], [47, 19], [42, 19]], '#cbd3df').rect(17, 17, 30, 4, '#182544').poly([[15, 21], [49, 21], [44, 25], [20, 25]], INK).ell(32, 14, 4, 3.4, GOLD);
    if (F.cap === 'brille') p.round(17, 13, 30, 9, 4, '#4a3326').ell(25, 17.4, 6, 4, G2).ell(39, 17.4, 6, 4, G2).ell(25, 17.4, 4.8, 3, GD).ell(39, 17.4, 4.8, 3, GD).ell(23.6, 16.4, 2, 1, GL).ell(37.6, 16.4, 2, 1, GL);
    if (F.cap === 'helm') p.fill((x, y) => ((x - 32) / 18) ** 2 + ((y - 19) / 15) ** 2 <= 1 && y < 20, 13, 3, 51, 20, '#6b7a4c').ell(26, 10, 7, 3, '#93a46c').rect(12.6, 18.6, 38.8, 3.2, '#4c5836').line(18, 21, 22, 43, 1.2, '#4c5836');
    p.outline();
    const back = new Pix(64, 64, k); back.shade((x, y) => (((x + y) / 7 | 0) % 2 ? F.bg[0] : F.bg[1]));
    back.b.forEach((_, i) => { if (p.b[i]) back.b[i] = p.b[i]; });
    return back.canvas();
  }
  root.World = { ground, object, portrait, OY, hash };
})(this);
