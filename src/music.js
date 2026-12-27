// Musik: fünf eigens für dieses Spiel geschriebene Stücke, live mit WebAudio erzeugt (keine Tondateien)
const Music = (() => {
  // Melodie: Ton:Länge in Achteln, r = Pause, | = Takt. Zuerst Teil A, dann Teil B.
  const SONGS = {
    menu: { bpm: 104, bar: 8, lead: 'sawtooth', arp: [0, 2, 1, 2, 0, 2, 1, 2], kick: '10001000', snare: '00100011', hat: '10101010', bass: '10010010',
      chords: 'Dm Bb F C Dm Bb Gm A F C Gm Dm Bb F Gm A',
      tune: 'D4:3 F4:1 A4:4 | Bb4:3 A4:1 F4:4 | A4:2 G4:1 F4:1 C5:4 | G4:3 E4:1 G4:2 C5:2 | D5:3 C5:1 A4:4 | Bb4:2 D5:2 C5:2 Bb4:2 | Bb4:3 A4:1 G4:2 D4:2 | A4:2 C#5:2 A4:4 | C5:3 A4:1 F4:2 A4:2 | G4:3 C5:1 E5:4 | D5:3 Bb4:1 G4:2 Bb4:2 | A4:3 F4:1 D4:4 | Bb4:2 C5:2 D5:4 | C5:2 A4:2 F4:4 | G4:2 A4:2 Bb4:2 D5:2 | C#5:6 A4:2' },
    brandt: { bpm: 132, bar: 8, lead: 'square', arp: [0, 0, 2, 0, 1, 0, 2, 0], kick: '10001010', snare: '00100010', hat: '11111111', bass: '11111111',
      chords: 'Em Em C D Em G C B C D Em Em C D B B',
      tune: 'E4:1 E4:1 G4:2 B4:2 A4:1 G4:1 | E4:2 G4:1 A4:1 B4:4 | C5:2 B4:1 A4:1 G4:2 E4:2 | F#4:2 A4:2 D5:4 | E5:3 D5:1 B4:2 G4:2 | D5:3 B4:1 G4:2 B4:2 | C5:2 E5:2 D5:1 C5:1 B4:1 A4:1 | B4:3 A4:1 F#4:2 D#4:2 | G4:2 C5:2 E5:4 | F#5:3 E5:1 D5:4 | E5:2 B4:2 G4:2 B4:2 | E5:6 r:2 | E5:1 D5:1 C5:2 G4:2 C5:2 | D5:1 C5:1 A4:2 F#4:2 A4:2 | B4:2 D#5:2 F#5:4 | F#5:2 D#5:2 B4:4' },
    voss: { bpm: 152, bar: 6, lead: 'triangle', arp: [0, 1, 2, 0, 1, 2], kick: '100000', snare: '000100', hat: '001001', bass: '100100',
      chords: 'G C G D G C D G Em C G D Em C D G',
      tune: 'G4:2 B4:1 D5:3 | E5:2 D5:1 C5:3 | B4:2 D5:1 G4:3 | A4:2 B4:1 A4:3 | G4:2 B4:1 D5:3 | E5:2 G5:1 E5:3 | D5:2 C5:1 A4:2 F#4:1 | G4:5 r:1 | E5:2 B4:1 G4:3 | E4:2 G4:1 C5:3 | D5:2 B4:1 G4:2 B4:1 | A4:3 F#4:3 | G4:2 B4:1 E5:3 | G5:2 E5:1 C5:3 | F#5:2 E5:1 D5:2 A4:1 | G4:5 r:1' },
    kade: { bpm: 144, bar: 8, lead: 'sawtooth', arp: [0, 1, 2, 1, 0, 1, 2, 1], kick: '10010010', snare: '00100010', hat: '01110111', bass: '10110110',
      chords: 'Am G F G Am G F E F G Am C F G E E',
      tune: 'A4:3 C5:1 E5:4 | D5:3 B4:1 G4:4 | A4:2 C5:2 F5:2 E5:2 | D5:6 r:2 | A4:1 B4:1 C5:2 E5:2 A5:2 | G5:3 D5:1 B4:4 | C5:2 A4:2 F4:2 A4:2 | G#4:2 B4:2 E5:4 | C5:3 F5:1 A5:4 | B4:3 D5:1 G5:4 | E5:2 C5:2 A4:4 | G4:2 C5:2 E5:4 | F5:2 E5:1 C5:1 A4:4 | G5:2 F5:1 D5:1 B4:4 | E5:3 D5:1 B4:2 G#4:2 | E4:2 G#4:2 B4:4' },
    falk: { bpm: 112, bar: 8, lead: 'square', arp: [-1, -1, 1, 2, -1, -1, 1, 2], kick: '10001000', snare: '00100111', hat: '00100010', bass: '10001000',
      chords: 'C G C F C Am Dm G Am Em F C Dm G C G',
      tune: 'C5:2 G4:1 G4:1 E4:2 G4:2 | B4:2 D5:2 G4:4 | C5:2 D5:1 C5:1 E5:4 | F5:2 E5:1 D5:1 C5:2 A4:2 | G4:2 C5:2 E5:4 | E5:2 D5:1 C5:1 A4:4 | F4:2 A4:2 D5:2 F5:2 | D5:2 B4:2 G4:4 | A4:2 C5:2 E5:4 | G5:2 E5:2 B4:4 | A4:2 C5:2 F5:2 E5:1 D5:1 | E5:3 D5:1 C5:4 | D5:2 F5:2 A4:4 | B4:2 D5:2 G5:4 | E5:2 C5:2 G4:2 E4:2 | D5:1 D5:1 B4:1 B4:1 G4:4' },
  };
  const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, acc = t => (t.includes('#') ? 1 : 0) - (t.slice(1).includes('b') ? 1 : 0);
  const midi = t => 12 * (+t.slice(-1) + 1) + N[t[0]] + acc(t), hz = n => 440 * 2 ** ((n - 69) / 12);
  for (const S of Object.values(SONGS)) {
    S.harm = S.chords.split(' ').map(c => { const r = N[c[0]] + acc(c); return [r, r + (c.endsWith('m') ? 3 : 4), r + 7]; });
    S.bars = S.tune.split('|').map(b => b.trim().split(/\s+/).map(t => { const [p, l] = t.split(':'); return { n: p === 'r' ? null : midi(p), len: +l }; }));
    S.notes = new Map(); S.steps = S.harm.length * S.bar;
    S.bars.forEach((b, i) => { let at = i * S.bar; for (const n of b) { if (n.n !== null) S.notes.set(at, n); at += n.len; } });
  }

  function voice(c, out, type, f, t, len, vol, cut, vib) {
    const o = c.createOscillator(), v = c.createGain(), q = c.createBiquadFilter();
    o.type = type; o.frequency.value = f; q.type = 'lowpass'; q.frequency.value = cut;
    v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(vol, t + 0.012); v.gain.linearRampToValueAtTime(vol * 0.6, t + len * 0.6); v.gain.linearRampToValueAtTime(0.0001, t + len);
    if (vib && len > 0.5) { const l = c.createOscillator(), a = c.createGain(); l.frequency.value = 5.5; a.gain.setValueAtTime(0, t + 0.2); a.gain.linearRampToValueAtTime(f * 0.006, t + 0.45); l.connect(a).connect(o.frequency); l.start(t); l.stop(t + len); }
    o.connect(q).connect(v).connect(out); o.start(t); o.stop(t + len + 0.02);
  }
  const hiss = new WeakMap();
  function drum(c, out, kind, t) {
    const v = c.createGain(); v.connect(out);
    if (kind === 'kick') { const o = c.createOscillator(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); v.gain.setValueAtTime(0.42, t); v.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(v); o.start(t); o.stop(t + 0.2); return; }
    if (!hiss.has(c)) { const b = c.createBuffer(1, c.sampleRate * 0.3, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; hiss.set(c, b); }
    const o = c.createBufferSource(), q = c.createBiquadFilter(), sn = kind === 'snare', len = sn ? 0.13 : 0.035;
    o.buffer = hiss.get(c); q.type = sn ? 'bandpass' : 'highpass'; q.frequency.value = sn ? 1900 : 7500; v.gain.setValueAtTime(sn ? 0.24 : 0.07, t); v.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(q).connect(v); o.start(t); o.stop(t + len);
  }
  // Ein Achtel eines Stücks einplanen. Der zweite Durchgang bekommt eine Begleitstimme.
  function step(c, out, S, n, t) {
    const e = 30 / S.bpm, i = n % S.steps, k = i % S.bar, H = S.harm[i / S.bar | 0], full = (n / S.steps | 0) % 2 === 1, note = S.notes.get(i);
    if (note) {
      const len = note.len * e * 0.94; voice(c, out, S.lead, hz(note.n), t, len, S.lead === 'triangle' ? 0.3 : 0.13, 2600, true);
      if (full) { let h = note.n - 3; while (!H.some(x => (h - x) % 12 === 0)) h--; voice(c, out, 'triangle', hz(h), t, len, 0.13, 2000); }
    }
    if (S.bass[k] === '1') { const b = 40 + (H[S.bass === '10001000' && k === 4 ? 2 : 0] + 8) % 12; voice(c, out, 'triangle', hz(b), t, e * 0.9, 0.3, 900); }
    const a = S.arp[k]; if (a >= 0) voice(c, out, 'square', hz(60 + H[a] % 12), t, e * 0.75, 0.035, 1500);
    for (const d of ['kick', 'snare', 'hat']) if (S[d][k] === '1') drum(c, out, d, t);
    return e;
  }

  let ac, master, bus, now = null, timer, volume = 1, quiet = false; const pos = {};
  function ctx() { if (!ac) { ac = new AudioContext(); master = ac.createGain(); const z = ac.createDynamicsCompressor(); master.gain.value = level(); master.connect(z).connect(ac.destination); } return ac; }
  const level = () => volume * (quiet ? 0.35 : 1) * 0.55;
  const fade = () => { if (ac) master.gain.setTargetAtTime(level(), ac.currentTime, 0.12); };
  function pump() {
    if (!now || !ac || ac.state !== 'running' || !volume) return;
    if (now.t < ac.currentTime) now.t = ac.currentTime + 0.06;
    while (now.t < ac.currentTime + 0.35) { now.t += step(ac, bus, SONGS[now.id], pos[now.id], now.t); pos[now.id]++; }
  }
  function start() { if (!ac || !now) return; bus = ac.createGain(); bus.connect(master); now.t = 0; if (!timer) timer = setInterval(pump, 90); pump(); }
  function play(id) { // null = Stille; jedes Stück läuft dort weiter, wo es zuletzt war
    if ((now && now.id) === id || (!now && !id)) return;
    if (bus) { const b = bus; b.gain.setTargetAtTime(0, ac.currentTime, 0.12); setTimeout(() => b.disconnect(), 1500); bus = null; }
    now = id ? { id, t: 0 } : null; if (id) pos[id] = pos[id] || 0; start();
  }
  function unlock() { try { ctx(); if (ac.state !== 'running' && !document.hidden) ac.resume().then(pump); if (now && !bus) start(); } catch (e) { /* kein Ton verfügbar */ } }
  if (typeof document !== 'undefined') {
    for (const e of ['pointerdown', 'touchend', 'click', 'keydown']) document.addEventListener(e, unlock, true);
    document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
  }
  return { SONGS, step, ctx, play, duck(q) { quiet = q; fade(); }, setVolume(v) { volume = v; fade(); }, state: () => ({ id: now && now.id, pos: now && pos[now.id], ctx: ac && ac.state }) };
})();
if (typeof module !== 'undefined') module.exports = Music;
