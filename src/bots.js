// Small maths helpers and procedural WebAudio sounds.
export const TAU = Math.PI * 2;
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = v => v * v * (3 - 2 * v), fx = s(x - i), fy = s(y - j), q = (a, b) => hash(a * 57.3 + b * 131.7); return (q(i, j) * (1 - fx) + q(i + 1, j) * fx) * (1 - fy) + (q(i, j + 1) * (1 - fx) + q(i + 1, j + 1) * fx) * fy; };
export const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export class Noise {
  constructor() { this.on = true; }
  wake() { if (!this.ctx) { const C = this.ctx = new AudioContext(), comp = C.createDynamicsCompressor(); this.out = C.createGain(); this.out.gain.value = .55; this.out.connect(comp).connect(C.destination); const b = this.buf = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } this.ctx.resume(); }
  get live() { return this.ctx && this.on; }
  env(v, dur, at = .002) { const g = this.ctx.createGain(), t = this.ctx.currentTime; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, v), t + at); g.gain.exponentialRampToValueAtTime(.0001, t + dur); g.connect(this.out); return g; }
  tone(f, to, v, dur, type = 'sine') { if (!this.live) return; if (this.heavy && (type === 'square' || type === 'triangle')) { f *= .5; to *= .5; type = 'sawtooth'; v *= .55; this.hiss(f * 5, .8, v * .5, Math.min(dur, .25)); }
    const o = this.ctx.createOscillator(), t = this.ctx.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur); o.connect(this.env(v, dur)); o.start(); o.stop(t + dur); }
  hiss(f, q, v, dur, type = 'bandpass', at) { if (!this.live) return; const s = this.ctx.createBufferSource(), b = this.ctx.createBiquadFilter(); s.buffer = this.buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(this.env(v, dur, at)); s.start(0, Math.random()); s.stop(this.ctx.currentTime + dur); }
  clang(p) { if (this.heavy) { const f = rnd(110, 190); [1, 1.47, 2.09, 3.31, 4.7].forEach((m, i) => this.tone(f * m * rnd(.97, 1.03), f * m * .96, .13 * p / (i + 1), .1 + .3 * p / (i + 1))); this.hiss(rnd(1500, 2600), .5, .5 * p, .06 + .08 * p); this.hiss(rnd(4200, 6500), 1.4, .16 * p, .18 + .3 * p); this.thud(p * 1.1); return; }
    const f = rnd(260, 420) * (1.3 - p * .35); [1, 2.76, 5.4, 8.9].forEach((m, i) => this.tone(f * m, f * m * .985, .16 * p / (i + 1), .18 + .5 * p / (i + 1))); this.hiss(3200, .8, .35 * p, .07); this.thud(p); }
  thud(p) { this.tone(170, 38, .7 * p, .16 + .16 * p); this.hiss(320, .7, .4 * p, .1, 'lowpass'); }
  // A low engine rev: pitch climbs then settles, with the harsh top end filtered off.
  rev(p = 1) { if (!this.live) return; const C = this.ctx, t = C.currentTime, low = C.createBiquadFilter(); low.type = 'lowpass'; low.frequency.setValueAtTime(180, t); low.frequency.linearRampToValueAtTime(520, t + .18); low.frequency.linearRampToValueAtTime(140, t + .6); low.connect(this.env(.5 * p, .65, .04)); for (const [type, k] of [['sawtooth', 1], ['triangle', .5], ['sawtooth', 1.51]]) { const o = C.createOscillator(); o.type = type; o.frequency.setValueAtTime(52 * k, t); o.frequency.exponentialRampToValueAtTime(128 * k, t + .2); o.frequency.exponentialRampToValueAtTime(66 * k, t + .65); o.connect(low); o.start(t); o.stop(t + .66); } }
  crowd(p) {
    this.hiss(900, .6, .2 * p, 1.6 + p, 'bandpass', .25); this.hiss(1700, 1.2, .1 * p, 1.2 + p, 'bandpass', .35); if (!this.live || p < .5) return; const C = this.ctx, t = C.currentTime, len = 1 + p * .7;
    const ah = C.createBiquadFilter(); ah.type = 'bandpass'; ah.frequency.value = rnd(650, 900); ah.Q.value = 1.1; ah.connect(this.env(.13 * p, len, .22)); for (let i = 0; i < 7; i++) { const o = C.createOscillator(), f = rnd(150, 330); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * rnd(1.15, 1.4), t + .35); o.frequency.linearRampToValueAtTime(f * .85, t + len); o.connect(ah); o.start(t + rnd(.15)); o.stop(t + len); }
    if (p > .75) for (let i = 0; i < 16; i++) { const s = C.createBufferSource(), b = C.createBiquadFilter(), g = C.createGain(), at = t + .3 + rnd(1.5); s.buffer = this.buf; b.type = 'bandpass'; b.frequency.value = rnd(1100, 2300); g.gain.setValueAtTime(.05 * p, at); g.gain.exponentialRampToValueAtTime(.0001, at + .05); s.connect(b).connect(g).connect(this.out); s.start(at, rnd(1.5)); s.stop(at + .06); }
  }
}
