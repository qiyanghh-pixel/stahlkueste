// Eigene Einheitengrafik. Alles wird aus Formen auf ein Pixelraster gezeichnet,
// dadurch gibt es dieselbe Einheit scharf in Kartengröße (48) und in Kampfgröße (144).
(function (root) {
  const TEAM = [
    { name: 'Nordküste', L: '#8fd8ff', M: '#3b8fe0', D: '#2461b0', X: '#173f7d', flag: '#3b8fe0' },
    { name: 'Rotes Kap', L: '#ffb59a', M: '#e2473f', D: '#a82a38', X: '#6f1a30', flag: '#e2473f' },
  ];
  const INK = '#141824', G1 = '#d5dbe2', G2 = '#98a2ae', G3 = '#5f6977', G4 = '#363d4a', TIRE = '#262b36',
    GL = '#d2f4ff', GD = '#5fa9cc', SKIN = '#f2c19a', SKD = '#c98c68', BOOT = '#3a3440', GOLD = '#ffd45e', WHITE = '#f5f7fa';

  class Pix {
    constructor(w, h, k = 1, oy = 0) { this.oy = Math.round(oy * k); this.w = Math.round(w * k); this.h = Math.round(h * k); this.k = k; this.b = new Array(this.w * this.h).fill(null); }
    set(x, y, c) { y += this.oy; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.b[y * this.w + x] = c; }
    rect(x, y, w, h, c) {
      const k = this.k, x0 = Math.round(x * k), y0 = Math.round(y * k), x1 = Math.round((x + w) * k), y1 = Math.round((y + h) * k);
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) this.set(i, j, c);
      return this;
    }
    fill(test, x0, y0, x1, y1, c) {
      const k = this.k;
      for (let j = Math.floor(y0 * k); j <= Math.ceil(y1 * k); j++) for (let i = Math.floor(x0 * k); i <= Math.ceil(x1 * k); i++)
        if (test((i + 0.5) / k, (j + 0.5) / k)) this.set(i, j, c);
      return this;
    }
    shade(fn) { // fn(x, y) -> Farbe oder null, für Boden und Himmel
      for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) { const c = fn((i + 0.5) / this.k, (j + 0.5) / this.k); if (c) this.set(i, j, c); }
      return this;
    }
    ell(cx, cy, rx, ry, c) { return this.fill((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, cx - rx, cy - ry, cx + rx, cy + ry, c); }
    poly(p, c) {
      const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
      return this.fill((x, y) => {
        let r = false;
        for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r;
        return r;
      }, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), c);
    }
    line(x1, y1, x2, y2, w, c) {
      const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy || 1, r = w / 2;
      return this.fill((x, y) => { const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l)); return (x - x1 - t * dx) ** 2 + (y - y1 - t * dy) ** 2 <= r * r; },
        Math.min(x1, x2) - r, Math.min(y1, y2) - r, Math.max(x1, x2) + r, Math.max(y1, y2) + r, c);
    }
    round(x, y, w, h, r, c) { // abgerundetes Rechteck
      return this.fill((a, b) => { const dx = Math.max(x + r - a, a - (x + w - r), 0), dy = Math.max(y + r - b, b - (y + h - r), 0); return a >= x && a <= x + w && b >= y && b <= y + h && dx * dx + dy * dy <= r * r; }, x, y, x + w, y + h, c);
    }
    outline(c = INK) {
      const t = Math.max(1, Math.round(this.k)), src = this.b.slice();
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        if (src[y * this.w + x]) continue;
        scan: for (let j = -t; j <= t; j++) for (let i = -t; i <= t; i++) {
          if (Math.abs(i) + Math.abs(j) > t) continue;
          const a = x + i, b = y + j;
          if (a >= 0 && b >= 0 && a < this.w && b < this.h && src[b * this.w + a]) { this.b[y * this.w + x] = c; break scan; }
        }
      }
      return this;
    }
    canvas(flip) {
      const c = document.createElement('canvas'); c.width = this.w; c.height = this.h;
      const g = c.getContext('2d'), im = g.createImageData(this.w, this.h), memo = {};
      this.b.forEach((col, i) => {
        if (!col) return;
        const v = memo[col] || (memo[col] = [1, 3, 5].map(j => parseInt(col.slice(j, j + 2), 16)));
        const x = i % this.w, y = (i / this.w) | 0, o = (y * this.w + (flip ? this.w - 1 - x : x)) * 4;
        im.data[o] = v[0]; im.data[o + 1] = v[1]; im.data[o + 2] = v[2]; im.data[o + 3] = 255;
      });
      g.putImageData(im, 0, 0);
      return c;
    }
  }

  // --- Bausteine ---
  function tracks(p, x, y, w, h, n, f) { // Kette mit Laufrollen, f = Animationsphase
    p.round(x, y, w, h, h / 2, TIRE);
    p.round(x + 1, y + 1, w - 2, h - 2, h / 2 - 1, G4);
    const r = (h - 3) / 2, step = (w - h) / (n - 1);
    for (let i = 0; i < n; i++) { const cx = x + h / 2 + i * step; p.ell(cx, y + h / 2, r, r, TIRE); p.ell(cx, y + h / 2, r - 1, r - 1, G3); p.ell(cx - 0.3, y + h / 2 - 0.3, r - 2.2, r - 2.2, G2); }
    for (let i = 0; i < w - 6; i += 4) { p.rect(x + 3 + (i + f * 2) % (w - 6), y, 2, 1, G3); p.rect(x + 3 + (i + 2 - f * 2 + w) % (w - 6), y + h - 1, 2, 1, G3); }
  }
  const wheel = (p, x, y, r) => p.ell(x, y, r, r, TIRE).ell(x, y, r - 1.6, r - 1.6, G3).ell(x - 0.3, y - 0.3, r - 2.8, r - 2.8, G1);
  function soldier(p, x, y, T, f, dark) { // x,y = linke obere Ecke, ca. 16 breit, 33 hoch
    const M = dark ? T.D : T.M, L = dark ? T.M : T.L, D = dark ? T.X : T.D, s = f ? 1 : 0;
    p.poly([[x + 4, y + 21], [x + 9, y + 21], [x + 7 - s, y + 31], [x + 2 - s, y + 31]], D).poly([[x + 8, y + 21], [x + 13, y + 21], [x + 15 + s, y + 31], [x + 10 + s, y + 31]], M);
    p.round(x + 1 - s, y + 29, 7, 4, 1.5, BOOT).round(x + 10 + s, y + 29, 7, 4, 1.5, BOOT);
    p.round(x - 1, y + 11, 6, 10, 2, G4).rect(x, y + 13, 3, 2, G3);             // Rucksack
    p.round(x + 3, y + 10, 11, 13, 3, M).rect(x + 4, y + 11, 3, 8, L).rect(x + 3.5, y + 19, 10, 2, G4).rect(x + 8, y + 19, 2, 2, GOLD);
    p.ell(x + 9, y + 6.5, 4.6, 4.8, SKIN).rect(x + 6, y + 8, 3, 3, SKD).rect(x + 11, y + 6, 1.2, 2, INK);
    p.fill((a, b) => ((a - x - 8.3) / 6.6) ** 2 + ((b - y - 5) / 6) ** 2 <= 1 && b < y + 5.2, x, y - 2, x + 16, y + 6, M);
    p.rect(x + 2, y + 4, 13.5, 1.6, D).rect(x + 5, y + 0.6, 4, 1.5, L);
  }
  // Wasserlinie unter Schiffen
  function wake(p, x, w, y, f) { for (let i = 0; i < w; i += 5) { p.rect(x + i + f, y + (i / 5 % 2), 4, 1, '#eaf8ff'); } p.rect(x + 3 - f, y + 2, w - 8, 1, '#9fd6f2'); }

  // Jede Funktion zeichnet auf 48×48, Blick nach rechts.
  const DRAW = {
    inf(p, T, f) {
      soldier(p, 6, 8, T, f, true);
      soldier(p, 20, 11, T, f, false);
      p.line(24, 31, 42, 24, 2.6, G4).line(33, 27, 44, 22.6, 1.4, G2).line(31, 30, 32, 34, 2.2, G4).line(23, 32, 20, 34, 3.2, BOOT); // Gewehr
      p.line(26, 24, 31, 30, 3.4, T.D).ell(31.5, 29.5, 1.8, 1.8, SKIN).ell(37, 26.6, 1.8, 1.8, SKIN);
    },
    at(p, T, f) {
      soldier(p, 14, 13, T, f, false);
      p.line(6, 21, 38, 11, 7, G4).line(6, 20, 38, 10, 4.5, '#6f7f58').line(8, 18.6, 36, 9.8, 1.4, '#a9ba86'); // Raketenrohr
      p.line(4, 22, 7, 21, 9, G4).poly([[37, 6], [46, 7.5], [40, 15]], '#d9543f').poly([[38, 7.5], [44, 8], [40, 10]], '#ffb36b');
      p.rect(22, 9, 5, 4, G4).rect(23, 10, 3, 2, GL);
      p.line(20, 26, 27, 20, 3.6, T.D).ell(28, 18.6, 2, 2, SKIN).line(27, 27, 33, 18, 3.2, T.M).ell(33.4, 16.6, 2, 2, SKIN);
    },
    spz(p, T, f) {
      p.line(9, 8, 11, 20, 1, G3);
      p.poly([[3, 24], [8, 20], [34, 20], [45, 28], [45, 34], [3, 34]], T.M).poly([[8, 20], [34, 20], [37, 22.5], [5, 22.5]], T.L).rect(3, 31, 42, 3, T.D);
      p.poly([[33, 21.5], [37, 21.5], [42, 26], [33, 26]], GD).poly([[34, 22], [37, 22], [38, 23.5], [34, 23.5]], GL);
      p.poly([[13, 20], [16, 13], [27, 13], [30, 20]], T.D).poly([[16, 13], [27, 13], [28, 15.4], [15, 15.4]], T.M).rect(17, 11.5, 6, 2, G3);
      p.line(28, 16.5, 41, 15.5, 2, G4).line(29, 16, 40, 15.2, 0.9, G2);
      p.rect(12, 25, 9, 4, T.D).rect(13, 26, 3, 1.4, T.L).rect(43, 28.5, 2, 2, GOLD);
      for (const x of [9.5, 21, 36.5]) { wheel(p, x, 35.5, 5.6); p.rect(x + (f ? -1 : 0), 31.6 + (f ? 6 : 0), 1.4, 1.4, G1); }
    },
    apc(p, T, f) {
      p.poly([[4, 16], [33, 13], [44, 24], [44, 32], [4, 32]], T.M).poly([[4, 16], [33, 13], [36, 16], [4, 19]], T.L).rect(4, 29, 40, 3, T.D);
      p.poly([[34, 17], [37, 17], [42, 23], [34, 23]], GD).rect(34.5, 17.5, 2.5, 1.5, GL);
      p.round(9, 20, 17, 9, 1, WHITE).rect(16, 21.5, 3, 6, '#3f9b5c').rect(14.5, 23, 6, 3, '#3f9b5c');  // Versorgungszeichen
      p.rect(27.5, 20, 1, 10, T.D).rect(4, 20, 1.5, 10, T.X).rect(10, 11.6, 9, 3, T.D).rect(11, 11, 6, 1.4, T.M).line(29, 13, 29, 6, 1, G3);
      tracks(p, 2, 30, 43, 11, 6, f);
    },
    tank(p, T, f) {
      p.poly([[3, 25], [9, 22], [39, 22], [45, 28], [43, 32], [3, 32]], T.M).poly([[9, 22], [39, 22], [41, 24], [5, 24]], T.L).rect(4, 28.5, 39, 3.5, T.D);
      p.line(29, 16.5, 46, 14.5, 3.4, G4).line(29, 15.8, 45, 13.9, 1.4, G2).rect(43, 12.4, 3.6, 4.6, G4).rect(43.4, 13, 2.8, 1.2, G2); // Kanone
      p.poly([[10, 22], [12, 13], [17, 10.5], [27, 10.5], [32, 15], [31, 22]], T.M).poly([[12, 13], [17, 10.5], [27, 10.5], [29, 12.6], [12.4, 13.4]], T.L).poly([[10, 22], [10.6, 18.5], [31.4, 18.5], [31, 22]], T.D);
      p.round(16, 7.5, 8, 3.6, 1.2, T.D).rect(17, 7.6, 4, 1.2, T.L).line(12, 12, 8, 3, 1, G3).rect(20, 14.5, 7, 2, WHITE);
      tracks(p, 2, 29, 43, 12, 6, f);
    },
    htank(p, T, f) {
      p.poly([[1, 23], [6, 19], [41, 19], [47, 26], [46, 31], [1, 31]], T.M).poly([[6, 19], [41, 19], [43, 21.4], [3.6, 21.4]], T.L);
      p.line(29, 12.5, 46, 10.5, 5, G4).line(29, 11.4, 45, 9.6, 1.8, G2).rect(41.5, 7.2, 5.5, 7, G4).rect(42, 8, 4.4, 1.6, G2).rect(43.6, 7.2, 1, 7, INK);
      p.poly([[5, 19], [6, 10], [12, 6], [29, 6], [35, 11], [34, 19]], T.D).poly([[6, 10], [12, 6], [29, 6], [32, 8.6], [7, 10.6]], T.L).poly([[6.6, 10.6], [32.4, 8.8], [34, 11.4], [33.8, 15], [6, 15]], T.M);
      for (const x of [9, 15, 21]) p.round(x, 11.4, 5, 5.4, 0.8, T.X).rect(x + 0.6, 12, 3.6, 1.3, T.L);  // Zusatzpanzerung
      p.round(12, 3, 9, 3.6, 1, T.D).rect(13, 3, 5, 1.2, T.L).line(23, 5, 30, 3, 1.8, G4);
      tracks(p, 0.5, 28, 47, 14, 6, f);
      for (let i = 0; i < 5; i++) p.round(2 + i * 9, 24, 8.4, 8.6, 1, T.D).rect(2.8 + i * 9, 24.8, 6.6, 1.6, T.M); // Kettenschürze
    },
    art(p, T, f) {
      p.line(20, 20, 43, 3.6, 5, G4).line(20, 18.6, 42, 3, 2, G2).line(40, 5.8, 45, 2.2, 6.4, G4).line(40.6, 4.4, 44, 2, 1.8, G1); // langes Rohr
      p.poly([[3, 27], [6, 23], [38, 23], [45, 29], [44, 32], [3, 32]], T.M).poly([[6, 23], [38, 23], [40, 25], [4.6, 25]], T.L).rect(4, 29, 40, 3, T.D);
      p.poly([[6, 23], [7, 14], [14, 11], [23, 13], [27, 23]], T.M).poly([[7, 14], [14, 11], [23, 13], [23.6, 14.8], [7, 16]], T.L).poly([[6, 23], [6.5, 19.5], [25.6, 19.5], [27, 23]], T.D);
      p.ell(20, 20, 4.2, 4.2, G4).ell(19.6, 19.6, 2.6, 2.6, G2).poly([[4, 27], [0.5, 36], [3, 38], [7, 30]], G3).rect(0, 36, 5, 2.6, G4).rect(33, 25.6, 5, 2.4, T.X);
      tracks(p, 3, 30, 41, 11, 6, f);
    },
    aa(p, T, f) {
      for (const d of [6, 0]) { p.line(22 + d, 17, 32 + d, 2.6, 2.8, G4).line(21.6 + d, 16, 31.4 + d, 2.8, 1, G1).line(31 + d, 4.4, 32.6 + d, 2, 4, G4); } // Zwillingsrohre
      p.poly([[3, 26], [8, 23], [39, 23], [45, 28], [43, 32], [3, 32]], T.M).poly([[8, 23], [39, 23], [41, 25], [5, 25]], T.L).rect(4, 29, 39, 3, T.D);
      p.poly([[9, 23], [10, 14], [27, 14], [33, 17], [33, 23]], T.M).poly([[10, 14], [27, 14], [30, 15.6], [10, 16]], T.L).rect(10, 20, 23, 3, T.D);
      p.line(12, 14, 12, 9, 2, G4).ell(10.5, 7, 6.2, 5.4, G3).ell(9.6, 6.4, 4.8, 4.2, G1).ell(9, 6, 2.6, 2.4, WHITE).line(9, 6, 16, 3.4, 1.2, G4).ell(16, 3.2, 1.4, 1.4, '#ff6b4a'); // Radar
      p.ell(24.6, 18, 3.6, 3.6, G4).ell(24.3, 17.7, 2, 2, G2);
      tracks(p, 2, 30, 43, 11, 6, f);
    },
    heli(p, T, f) {
      const y = f;
      p.line(4, 18 + y, 21, 22 + y, 4, T.D).line(4, 17 + y, 21, 20.6 + y, 1.6, T.M).poly([[1, 9 + y], [6, 9 + y], [8, 19 + y], [3, 20 + y]], T.M).rect(1.6, 9.5 + y, 3.4, 2, T.L);
      p.ell(4, 13 + y, f ? 1.4 : 4.6, f ? 4.6 : 1.4, G1).ell(4, 13 + y, 1, 1, INK);
      p.poly([[17, 18 + y], [23, 14 + y], [34, 14 + y], [42, 20 + y], [46, 26 + y], [43, 30 + y], [23, 30 + y], [17, 25 + y]], T.M).poly([[17, 18 + y], [23, 14 + y], [32, 14 + y], [32, 16 + y], [19, 19.6 + y]], T.L).poly([[19, 26.6 + y], [45, 27 + y], [43, 30 + y], [23, 30 + y]], T.D);
      p.poly([[33, 15.4 + y], [40, 20 + y], [44, 25 + y], [34, 24 + y]], GD).poly([[34, 16.6 + y], [38, 19.4 + y], [39, 21 + y], [34, 20.4 + y]], GL).rect(36.6, 16 + y, 1, 9, T.D);
      p.line(42, 31 + y, 47, 32 + y, 1.6, G4).ell(41, 31 + y, 2, 1.6, G3);
      p.poly([[21, 23 + y], [32, 23 + y], [30, 26 + y], [20, 26 + y]], T.X).round(18, 26 + y, 15, 5, 2, G3).rect(20, 27 + y, 11, 1.4, G1).ell(32.6, 28.5 + y, 1.6, 2, '#d9543f'); // Raketen
      p.rect(26, 9 + y, 3, 5, G4).ell(27.5, 9 + y, 3, 1.8, G3);
      p.rect(f ? 9 : 4, 7.6 + y, f ? 37 : 43, 1.6, G2).rect(f ? 9 : 27, 7.6 + y, f ? 14 : 20, 0.9, WHITE);
      p.line(22, 34 + y, 38, 34 + y, 1.4, G4).line(26, 30 + y, 25, 34 + y, 1, G4).line(35, 30 + y, 36, 34 + y, 1, G4);
    },
    thel(p, T, f) {
      const y = f;
      p.poly([[2, 14 + y], [6, 9 + y], [13, 9 + y], [15, 16 + y], [36, 17 + y], [44, 22 + y], [46, 28 + y], [42, 32 + y], [6, 32 + y], [2, 26 + y]], T.M);
      p.poly([[2.6, 14 + y], [6, 9 + y], [13, 9 + y], [15, 16 + y], [36, 17 + y], [38, 18.6 + y], [13, 18.4 + y], [11, 12 + y]], T.L).poly([[2.4, 27 + y], [46, 28 + y], [42, 32 + y], [6, 32 + y]], T.D);
      p.poly([[37, 19 + y], [42, 22 + y], [44.6, 26 + y], [37, 26 + y]], GD).poly([[38, 20 + y], [41, 22 + y], [41.6, 23.4 + y], [38, 23 + y]], GL);
      for (const x of [12, 18, 24, 30]) p.round(x, 21 + y, 4, 4, 1.4, INK).rect(x + 0.8, 21.6 + y, 2, 1.4, GL);
      p.rect(8, 5 + y, 3, 5, G4).rect(36, 11 + y, 3, 7, G4).ell(9.5, 5 + y, 2.6, 1.6, G3).ell(37.5, 11 + y, 2.6, 1.6, G3);
      p.rect(f ? 3 : 0, 3.6 + y, f ? 14 : 22, 1.5, G2).rect(f ? 3 : 10, 3.6 + y, f ? 6 : 10, 0.9, WHITE).rect(f ? 30 : 26, 9.6 + y, f ? 14 : 22, 1.5, G2).rect(f ? 36 : 26, 9.6 + y, 9, 0.9, WHITE);
      wheel(p, 10, 34 + y, 3).ell(37, 34 + y, 3, 3, TIRE).ell(37, 34 + y, 1.4, 1.4, G2);
    },
    jet(p, T, f) { // schräg von oben, Pfeilflügel
      if (f) p.poly([[4, 21], [-1, 23], [4, 25]], '#ffb347'); p.poly([[5, 21.4], [1, 23], [5, 24.6]], '#fff0a8');
      p.poly([[16, 19], [11, 7], [15, 7], [30, 19]], T.D).poly([[8, 19], [5, 12], [8.4, 12], [14, 19]], T.D);
      p.poly([[17, 26], [7, 43], [13, 43], [34, 26]], T.M).poly([[30, 26], [12, 40], [13, 43], [34, 26]], T.L).poly([[8, 26], [3, 34], [7, 34], [15, 26]], T.M);
      p.line(12, 40, 21, 40, 1.8, WHITE).poly([[20, 39], [24, 40], [20, 41.2]], '#d9543f').line(13, 9, 21, 9, 1.4, G1);
      p.poly([[4, 19], [30, 18], [40, 20], [47, 23], [40, 26], [30, 28], [4, 27]], T.M).poly([[4, 19], [30, 18], [40, 20], [47, 23], [30, 21], [4, 21]], T.L).poly([[4, 25], [30, 26], [40, 24.6], [40, 26], [30, 28], [4, 27]], T.D);
      p.poly([[42, 20.8], [47, 23], [42, 25.2]], G2).round(3, 19, 4, 8, 1, G4).poly([[7, 20], [3, 11], [7, 11], [15, 20]], T.M).rect(4.4, 12, 3, 2, WHITE);
      p.ell(31, 21.6, 6, 2.8, INK).ell(31, 21.4, 5, 2, GD).ell(32.6, 20.8, 2.4, 0.9, GL);
    },
    bomb(p, T, f) { // breite, gerade Flügel mit vier Triebwerken
      p.poly([[19, 20], [16, 2], [23, 2], [31, 20]], T.D);
      for (const [x, y] of [[21, 5], [23.5, 12]]) p.round(x, y, 9, 4, 1.8, G3).rect(x + 1, y + 0.6, 6, 1.2, G1).rect(x + 9, y - (f ? 1.5 : 0.4), 1, f ? 7 : 4.8, WHITE);
      p.poly([[17, 26], [11, 46], [19, 46], [32, 26]], T.M).poly([[29, 26], [17, 46], [19, 46], [32, 26]], T.L);
      for (const [x, y] of [[21.5, 30], [18, 38]]) p.round(x, y, 10, 4.6, 2, G3).rect(x + 1, y + 0.7, 7, 1.3, G1).rect(x + 10, y - (f ? 1.5 : 0.2), 1, f ? 7.6 : 5, WHITE);
      p.poly([[5, 20], [2, 10], [7, 10], [13, 20]], T.D).poly([[5, 26], [1, 35], [6, 35], [13, 26]], T.M);
      p.round(1.5, 18, 45, 10.4, 5, T.M).round(3, 18.4, 40, 3, 1.5, T.L).poly([[2, 25], [46, 25], [42, 28.4], [6, 28.4]], T.D);
      p.poly([[37, 19], [42, 19.6], [45, 22.4], [37, 22.4]], GD).rect(38, 19.6, 3, 1.4, GL).rect(39.6, 19, 0.9, 3.4, T.X);
      p.poly([[6, 21], [1, 12], [6, 12], [13, 21]], T.X).poly([[6, 21], [2, 13], [5, 13], [11, 21]], T.M).round(15, 23.4, 17, 3.4, 1.2, INK).rect(17, 24.2, 4, 1.8, G2).rect(23, 24.2, 4, 1.8, G2); // Bombenschacht
    },
    nav(p, T, f) { // kurzer Deltaflügler mit Doppelleitwerk und Fanghaken
      if (f) p.poly([[6, 21], [0, 23.4], [6, 26]], '#ffb347'); p.poly([[7, 21.6], [3, 23.4], [7, 25.4]], '#fff0a8');
      p.poly([[12, 20], [16, 9], [20, 9], [33, 20]], T.D).poly([[16, 9], [20, 9], [22, 11], [15.4, 11]], GOLD);
      p.poly([[9, 26], [11, 41], [17, 41], [35, 26]], T.M).poly([[30, 26], [15, 39], [17, 41], [35, 26]], T.L).poly([[11, 38], [18.6, 38], [17, 41], [11.4, 41]], GOLD);
      p.round(6, 18.6, 30, 9.4, 3.6, T.M).round(7, 19, 28, 2.8, 1.4, T.L).poly([[7, 25.4], [36, 25.4], [33, 28], [9, 28]], T.D).poly([[34, 19.4], [46, 23.6], [34, 27.4]], WHITE).poly([[42, 22.2], [46, 23.6], [42, 25]], '#d9543f');
      p.poly([[7, 20], [3, 10], [8, 10], [15, 20]], T.M).poly([[8, 24], [4, 15], [8.6, 15], [15, 24]], T.L).rect(4, 11, 4.4, 2, WHITE).rect(5, 16, 4, 2, WHITE);
      p.ell(28, 21.4, 5.6, 2.8, INK).ell(28, 21.2, 4.6, 2, GD).ell(29.4, 20.6, 2.2, 0.9, GL).line(9, 28, 3, 33, 1.4, G1).line(3, 33, 5, 34, 1.2, G1);
    },
    torp(p, T, f) { // Propellerflugzeug von der Seite, Torpedo unter dem Rumpf
      p.poly([[20, 18], [14, 8], [21, 8], [31, 18]], T.D).rect(15, 8, 6, 1.6, GOLD);
      p.poly([[3, 17], [1, 6], [7, 6], [13, 17]], T.M).rect(1.6, 7.4, 6, 2.2, WHITE).poly([[2, 19], [0, 24], [7, 24], [12, 20]], T.D);
      p.poly([[2, 17], [14, 14.6], [36, 14.6], [42, 17], [42, 25], [36, 27], [16, 26.4], [3, 21]], T.M).poly([[2, 17], [14, 14.6], [36, 14.6], [42, 17], [3, 18.6]], T.L).poly([[4, 21.4], [42, 23.4], [42, 25], [36, 27], [16, 26.4]], T.D);
      p.round(17, 9.6, 15, 6, 3, INK).round(18, 10.4, 6, 4.2, 1.6, GD).round(25, 10.4, 6, 4.2, 1.6, GD).rect(19, 11, 3.6, 1.2, GL).rect(26, 11, 3.6, 1.2, GL);
      p.round(38, 15.6, 5, 10.6, 2, G4).ell(44, 21, 1.8, 2.4, GOLD).rect(44, f ? 9 : 14, 1.6, f ? 24 : 14, f ? G1 : G2);
      p.poly([[16, 22], [32, 22], [24, 34], [12, 34]], T.M).poly([[29, 22], [32, 22], [24, 34], [20.6, 34]], T.L).poly([[13.6, 31], [26, 31], [24, 34], [12, 34]], GOLD);
      p.round(13, 36, 27, 5, 2.5, G3).round(14, 36.4, 24, 1.6, 0.8, G1).round(35, 36, 5.6, 5, 2.4, '#d9543f').poly([[13, 38.4], [8, 34.6], [10.6, 34.6], [16, 38]], G4).poly([[13, 38.6], [8, 42.6], [10.6, 42.6], [16, 39]], G4).rect(20, 33, 1.6, 4, G4).rect(29, 26, 1.6, 11, G4);
    },
    boat(p, T, f) {
      p.poly([[2, 24], [42, 24], [47, 20], [45, 33], [40, 38], [6, 38]], T.M).poly([[2, 24], [42, 24], [47, 20], [46.6, 23], [42, 26.4], [2.6, 26.4]], T.L).poly([[4, 32], [45, 32], [40, 38], [6, 38]], T.X);
      p.poly([[42, 24], [47, 19], [48, 21], [44, 33], [42, 33]], G3).line(43, 24, 46, 21, 1, G1);                    // Bugklappe
      p.rect(17, 20, 24, 4, G4).round(19, 15, 9, 7, 1, '#7c8a5a').rect(20, 16, 7, 1.6, '#aab985').round(30, 16.5, 8, 5.5, 1, '#b18a55').rect(31, 17.4, 6, 1.4, '#dcb87c'); // Ladung
      p.rect(4, 12, 12, 12, G1).rect(4, 12, 12, 2.4, WHITE).rect(5, 16, 10, 3, INK).rect(6, 16.6, 3, 1.4, GL).rect(10.6, 16.6, 3, 1.4, GL).rect(6, 8, 7, 4, T.M).rect(6, 8, 7, 1.4, T.L).line(9, 8, 9, 2, 1, G3).rect(9.6, 2.4, 5, 2.6, T.M);
      for (const x of [10, 20, 30]) p.ell(x, 29, 1.6, 1.6, G4);
      wake(p, 4, 40, 38, f);
    },
    cru(p, T, f) {
      p.poly([[2, 27], [38, 27], [47, 23], [42, 36], [38, 39], [6, 39]], T.M).poly([[2, 27], [38, 27], [47, 23], [46, 26], [38, 29.6], [2.8, 29.6]], T.L).poly([[5, 34], [43, 34], [38, 39], [6, 39]], T.X);
      p.rect(13, 19, 19, 8, G2).rect(13, 19, 19, 2, G1).rect(19, 12, 9, 7, G1).rect(19, 12, 9, 1.6, WHITE).rect(20, 14.6, 9, 2, INK).rect(21, 15, 6, 1, GL);
      p.line(23, 12, 23, 2, 1.6, G4).line(19, 5.4, 27, 5.4, 1.4, G3).ell(23, 8.6, 4, 2, G1).ell(23, 2.4, 1.3, 1.3, '#ff6b4a').rect(12, 14, 5, 6, G3).rect(12, 14, 5, 1.6, T.M);
      p.line(8, 22, 1.6, 14, 2.2, WHITE).line(11, 22, 5, 13.6, 2.2, WHITE).ell(1.8, 14, 1.4, 1.4, '#d9543f').ell(5.2, 13.6, 1.4, 1.4, '#d9543f').round(5, 22, 8, 5, 1, G4); // Raketenwerfer
      p.round(33, 22, 7, 5, 2, G3).rect(34, 22.4, 4, 1.4, G1).line(38, 23.4, 46, 19.6, 1.8, G4);
      for (const x of [16, 21, 26]) p.rect(x, 23, 2.4, 2, INK);
      wake(p, 4, 38, 39, f);
    },
    sub(p, T, f) {
      p.round(3, 26, 42, 12, 6, '#46505f').round(5, 26.6, 37, 3.6, 1.8, '#7c8898').poly([[4, 33], [45, 33], [41, 38], [8, 38]], '#2a313d');
      p.poly([[4, 30], [0, 22], [5, 22], [10, 28]], T.D).rect(1, 22, 3.6, 1.6, T.L);
      p.poly([[17, 27], [18.4, 15], [30, 15], [32.6, 27]], T.M).poly([[18.4, 15], [30, 15], [30.4, 17], [18.2, 17]], T.L).poly([[17, 27], [17.4, 23.6], [32, 23.6], [32.6, 27]], T.D).rect(26, 18.4, 4, 2, GL);
      p.poly([[13, 20], [19, 19], [19, 22], [13, 22]], T.D).line(22, 15, 22, 5, 1.8, G3).line(22, 5.4, 26, 5.4, 2, G3).rect(25.4, 4.6, 1.6, 1.8, GL).line(27, 15, 27, 9, 1.2, G4);
      p.rect(34, 30, 6, 1.4, T.M).rect(9, 30, 6, 1.4, T.M).ell(43, 31.4, 1.2, 1.6, '#aab4c0');
      wake(p, 2, 44, 36, f);
      p.rect(2 + f, 39, 40, 1, '#9fd6f2');
    },
    bat(p, T, f) {
      p.poly([[0, 26], [39, 26], [48, 21], [43, 37], [39, 41], [5, 41]], T.M).poly([[0, 26], [39, 26], [48, 21], [47, 24.6], [39, 28.8], [1, 28.8]], T.L).poly([[3.4, 35.6], [43.4, 35.6], [39, 41], [5, 41]], T.X);
      p.rect(12, 17, 17, 9, G2).rect(12, 17, 17, 2, G1).poly([[15, 17], [16, 8], [24, 8], [25, 17]], G1).rect(16, 8, 8, 2, WHITE).rect(17, 11.4, 8, 2, INK).rect(18, 11.8, 5, 1, GL).rect(15, 5, 10, 3, G3).line(20, 5, 20, 0.6, 1.6, G4).rect(20.6, 1, 5, 2.6, T.M);
      p.rect(10, 11, 4.4, 7, G3).rect(10, 11, 4.4, 2, INK);
      const gun = (x, y, dir) => { for (const d of [0, 2.6]) p.line(x, y - 1 + d, x + dir * 12, y - 4.6 + d, 2.1, G4).line(x, y - 1.6 + d, x + dir * 11.6, y - 5.2 + d, 0.8, G1); p.round(x - 4.6, y - 3, 9.2, 6, 2, T.D).rect(x - 3.4, y - 2.8, 6.6, 1.6, T.L); };
      gun(29, 19, 1); gun(34.6, 24.4, 1); gun(7, 24, -1);  // drei Zwillingstürme
      for (const x of [9, 15, 21, 27, 33]) p.ell(x, 32.2, 1.2, 1.2, INK);
      wake(p, 3, 40, 41, f);
    },
    car(p, T, f) {
      p.poly([[3, 29], [45, 29], [41, 41], [7, 41]], T.M).poly([[5.6, 36.4], [42.6, 36.4], [41, 41], [7, 41]], T.X).rect(4, 30, 40, 1.4, T.D);
      for (const x of [9, 17, 25, 33]) p.rect(x, 32.4, 5, 2.4, INK).rect(x, 32.4, 5, 0.8, T.L);
      p.poly([[0, 25], [40, 25], [48, 21.4], [48, 25], [42, 29.6], [1.4, 29.6]], G3).poly([[0, 25], [40, 25], [48, 21.4], [48, 23], [40.4, 26.8], [0, 26.8]], G1);  // langes Flachdeck mit Startrampe
      for (const x of [3, 9, 15, 21, 27, 33]) p.rect(x, 27.6, 3.4, 1, GOLD);
      p.rect(29, 14, 8, 11, G2).rect(29, 14, 8, 1.8, G1).rect(30, 17.2, 6.4, 2, INK).rect(30.4, 17.6, 4.6, 0.9, GL).rect(29, 21.4, 8, 1.6, T.M).rect(31, 10.6, 4, 3.4, G3);
      p.line(33, 10.6, 33, 4, 1.4, G4).line(30, 8.6, 36, 8.6, 1.1, G4).rect(33.6, 4, 5, 2.6, T.M);
      for (const x of [1, 14.6]) {  // zwei startbereite Jäger mit Leitwerk, Kanzel und Fahrwerk
        p.rect(x + 3, 22.6, 1.2, 2.4, INK).rect(x + 9, 22.6, 1.2, 2.4, INK);
        p.poly([[x, 14.6], [x + 2.6, 14.6], [x + 5.4, 19.4], [x + 0.8, 19.4]], T.D);
        p.poly([[x, 19], [x + 7, 18.4], [x + 10, 19.2], [x + 13, 21.4], [x + 10, 22.8], [x, 22.8]], T.L).poly([[x + 2.6, 21], [x + 8, 21], [x + 5, 23.2], [x + 0.6, 23.2]], T.D).poly([[x + 7, 18.4], [x + 8.2, 17], [x + 9.8, 17.2], [x + 10.8, 19.6], [x + 7.4, 19.6]], GD);
      }
      wake(p, 3, 40, 41, f);
    },
    ente(p, T, f) { // riesige Gummiente mit Halstuch in Teamfarbe
      const Y = '#ffd93b', L = '#fff08a', D = '#e8a81e', O = '#ff8a2b', y = f;
      p.poly([[2, 23 + y], [10, 27 + y], [8, 35 + y]], D).ell(21, 32 + y, 18, 10, Y).ell(21, 37 + y, 15, 5, D).ell(19, 28.5 + y, 13, 4.4, L);
      p.ell(15, 32 + y, 8.6, 5.6, D).ell(15.6, 30.6 + y, 8, 4.6, Y).line(9, 31 + y, 18, 33 + y, 1.2, D); // Flügel
      p.ell(31, 15 + y, 10, 9.6, Y).ell(28.6, 11.4 + y, 5, 3.6, L).poly([[25, 5 + y], [28, 1 + y], [31, 6 + y]], Y);
      p.poly([[38, 13 + y], [47, 15.4 + y], [38, 17 + y]], O).poly([[38, 17 + y], [45, 17.6 + y], [38, 20 + y]], '#d9601c');
      p.ell(34, 12.6 + y, 2.4, 2.8, WHITE).ell(34.8, 12.8 + y, 1.4, 1.8, INK).rect(34.6, 11.8 + y, 0.8, 0.8, WHITE);
      p.poly([[22, 22 + y], [38, 22 + y], [37, 26 + y], [23, 26 + y]], T.M).rect(22.4, 22 + y, 15, 1.2, T.L).poly([[23, 25 + y], [29, 25 + y], [24, 33 + y]], T.D); // Halstuch
    },
  };

  const memo = {};
  function unit(type, team, frame = 0, k = 1, flip = team === 1) {
    const key = [type, team, frame, k, flip].join();
    if (memo[key]) return memo[key];
    const p = new Pix(48, 48, k);
    DRAW[type](p, TEAM[team], frame);
    return memo[key] = p.outline().canvas(flip);
  }
  root.Art = { TEAM, Pix, unit, DRAW, C: { INK, G1, G2, G3, G4, GL, GD, SKIN, SKD, BOOT, GOLD, WHITE } };
})(this);
