// Voxel robot models, pixel shading helpers, and procedural WebAudio sounds.
export const TAU = Math.PI * 2;
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const K = .72;
export const KZ = Math.sqrt(1 - K * K);

const NB = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export const PAINT = {
  flip: ['#e8c170', '#be772b', '#884b2b'], grab: ['#df84a5', '#a23e8c', '#752438'], spin: ['#73bed3', '#4f8fba', '#253a5e'], axe: ['#a8ca58', '#75a743', '#25562e'], comet: ['#73bed3', '#4f8fba', '#253a5e'], boulder: ['#a8ca58', '#75a743', '#468232'],
  ram: ['#cf573c', '#a53030', '#752438'], dodger: ['#e8c170', '#de9e41', '#be772b'], leech: ['#df84a5', '#a23e8c', '#7a367b'], magnet: ['#cf573c', '#a53030', '#752438'],
};
export const REPAINT = { flip: [PAINT.spin, PAINT.axe, PAINT.grab], grab: [PAINT.axe, PAINT.flip, PAINT.spin], spin: [PAINT.flip, PAINT.grab, PAINT.axe], axe: [PAINT.grab, PAINT.spin, PAINT.flip], comet: [PAINT.flip, PAINT.grab, PAINT.boulder], boulder: [PAINT.grab, PAINT.flip, PAINT.comet], ram: [PAINT.axe, PAINT.spin, PAINT.flip], dodger: [PAINT.comet, PAINT.leech, PAINT.boulder], leech: [PAINT.boulder, PAINT.dodger, PAINT.comet], magnet: [PAINT.comet, PAINT.dodger, PAINT.boulder] };
export const TOPLOOK = { comet: { arms: 3, R: 14 }, boulder: { arms: 6, R: 16.5, big: true }, dodger: { arms: 2, R: 13 }, leech: { arms: 5, R: 13.5, back: true }, magnet: { arms: 2, R: 15.5, big: true, tips: true } };

export function build(kind, ups = {}, repaint = 0) {
  const grid = new Map(), key = (p, x, y, z) => `${p},${x},${y},${z}`;
  const fill = (p, [x0, x1], [y0, y1], [z0, z1], f) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) { const c = typeof f === 'string' ? f : f(x, y, z); if (c) grid.set(key(p, x, y, z), [p, x, y, z, c]); } };
  const wheel = (x0, side, r) => fill(0, [x0 - r, x0 + r], side > 0 ? [12, 15] : [-15, -12], [0, r * 2], (x, y, z) => { const d = Math.hypot(x - x0, z - r); return d > r + .3 ? null : d < 1.6 ? '#a8b5b2' : d < 2.8 ? '#394a50' : '#151d28'; });
  const eyes = (x, y, z) => { for (const s of [-1, 1]) fill(0, [x, x + 3], s > 0 ? [y, y + 4] : [-y - 4, -y], [z, z + 4], (a, b, c) => a === x + 3 && c < z + 4 && c > z && Math.abs(Math.abs(b) - y - 1.5) < 1 ? '#090a14' : '#ebede9'); };
  if (kind === 'flip') {
    fill(0, [-18, 8], [-11, 11], [3, 13], (x, y, z) => { const top = 12 - Math.max(0, x + 1) * .75 - (Math.abs(y) > 9 ? 1.5 : 0); if (z > top) return null; return z < 5 ? '#884b2b' : Math.abs(y) < 3 && z > top - 1.2 ? '#cf573c' : x < -15 ? '#be772b' : '#e8c170'; });
    fill(0, [-17, -13], [-7, 7], [12, 14], (x, y) => Math.abs(y) > 4 ? '#577277' : null);
    eyes(-3, 3, 11); for (const s of [-1, 1]) { wheel(-11, s, 5); wheel(3, s, 4); }
    fill(1, [4, 22], [-10, 10], [0, 7], (x, y, z) => { const t = 6 - (x - 4) * .32; return z > t || z < t - 1.6 ? null : x > 19 ? '#ebede9' : Math.abs(y) > 8 ? '#577277' : (x + 40 + Math.abs(y)) % 8 < 3 ? '#819796' : '#c7cfcc'; });
  } else if (kind === 'spin') {
    fill(0, [-13, 13], [-12, 12], [2, 13], (x, y, z) => { const d = Math.hypot(x, y); return z < 4 ? d < 11 ? '#151d28' : null : z < 8 ? d < 9 ? '#253a5e' : null : d > 12.5 - Math.max(0, z - 9) * 1.5 ? null : Math.abs(y) < 2 && x < 0 ? '#cf573c' : (Math.atan2(y, x) + 9) % .8 < .12 ? '#4f8fba' : '#73bed3'; });
    fill(4, [-22, 22], [-22, 22], [4, 7], (x, y, z) => { const d = Math.hypot(x, y), t = ((Math.atan2(y, x) / TAU * 3) % 1 + 1) % 1, R = t > .8 ? 22 : 17.5; if (d > R || d < 13) return null; return t > .8 ? (d > 18 ? '#ebede9' : '#cf573c') : ups.blade ? '#de9e41' : z > 6 ? '#a8b5b2' : '#577277'; });
    eyes(4, 2, 12);
  } else if (kind === 'axe') {
    fill(0, [-17, 11], [-10, 10], [3, 13], (x, y, z) => { if (z > 12 - Math.max(0, x - 3) * .7) return null; return z < 5 ? '#25562e' : Math.abs(y) > 8 && z > 10 ? '#75a743' : (x + 40) % 7 < 1 ? '#75a743' : '#a8ca58'; });
    for (const s of [-1, 1]) fill(0, [-17, 11], s > 0 ? [11, 15] : [-15, -11], [0, 8], (x, y, z) => (x < -14 || x > 8) && (z < 2 || z > 6) ? null : z > 7 || z < 1 ? (x + 40) % 3 ? '#151d28' : '#577277' : Math.abs(y) === 15 && z > 2 && z < 6 && (x + 40) % 7 < 4 ? '#e8c170' : '#202e37');
    fill(5, [-9, 19], [-1, 1], [13, 15], '#884b2b'); const big = ups.head ? 2 : 0; fill(5, [18 - big, 25], [-7 - big, 7 + big], [10 - big, 18 + big], (x, y) => Math.abs(y) > 5 + big ? '#ebede9' : Math.abs(y) > 3 ? '#819796' : '#a53030');
    eyes(3, 3, 11);
  } else if (kind === 'ram') {
    fill(0, [-17, 9], [-11, 11], [3, 13], (x, y, z) => { if (z > 12 - Math.max(0, -x - 9) * .5) return null; return z < 5 ? '#752438' : Math.abs(y) < 4 && z > 10 ? '#a53030' : Math.abs(y) > 9 && z > 9 ? '#a53030' : '#cf573c'; });
    for (const s of [-1, 1]) { wheel(-10, s, 6); wheel(4, s, 5); } eyes(1, 3, 12);
    fill(0, [10, 19], [-16, 16], [0, 11], (x, y, z) => { const f = 19 - z * .55 - Math.abs(y) * .12; if (x > f || x < f - 2.6) return null; return z > 9 ? '#ebede9' : ((y + 40 + z) % 10) < 5 ? '#e8c170' : '#394a50'; });
  } else if (TOPLOOK[kind]) {
    const { arms, R, big, back, tips } = TOPLOOK[kind], [lite, main, deep] = PAINT[kind];
    fill(0, [-3, 3], [-3, 3], [0, 4], (x, y, z) => Math.hypot(x, y) > z * .7 + .8 ? null : '#577277');
    fill(0, [-20, 20], [-20, 20], [4, 9], (x, y, z) => { const d = Math.hypot(x, y), t = ((Math.atan2(y, x) / TAU * arms * (back ? -1 : 1)) % 1 + 1) % 1, edge = big ? (t < .5 ? R : R - 2.5) : R - 4 + t * 8.5; if (d > edge || (z < 5 || z > 8) && d > edge - 2) return null; if (tips && t < .5 && d > 11 && (t < .14 || t > .36)) return '#ebede9'; return d > edge - 2.6 ? ups.edge ? '#c7cfcc' : '#819796' : big ? (t < .5 ? main : deep) : (t > .6 ? lite : main); });
    fill(0, [-9, 9], [-9, 9], [9, 12], (x, y, z) => { const d = Math.hypot(x, y); return d > 9 - (z - 9) * 1.2 ? null : Math.abs(x) < 2 || Math.abs(y) < 2 ? kind === 'dodger' ? '#ebede9' : '#e8c170' : lite; });
    fill(0, [-3, 3], [-3, 3], [12, 15], (x, y) => Math.hypot(x, y) > 3 ? null : ups.hook ? '#cf573c' : '#ebede9');
    if (ups.lead) fill(0, [-12, 12], [-12, 12], [9, 10], (x, y) => { const d = Math.hypot(x, y); return d > 12.4 || d < 9.5 ? null : '#394a50'; });
  } else {
    fill(0, [-16, 12], [-11, 11], [3, 15], (x, y, z) => { const d = ((x + 2) / 14.5) ** 2 + (y / 11.8) ** 2 + ((z - 3) / 12) ** 2; if (d > 1) return null; return z < 5 ? '#752438' : Math.abs(y) < 2 && z > 7 ? '#7a367b' : (x + 50) % 9 < 1 && x < -3 ? '#a23e8c' : '#df84a5'; });
    for (const s of [-1, 1]) {
      fill(0, [-15, 9], s > 0 ? [11, 15] : [-15, -11], [0, 8], (x, y, z) => (x < -12 || x > 6) && (z < 2 || z > 6) ? null : z > 7 || z < 1 ? (x + 40) % 3 ? '#151d28' : '#577277' : Math.abs(y) === 15 && z > 2 && z < 6 && (x + 40) % 6 < 3 ? '#819796' : '#202e37');
      for (let t = 0; t <= 1; t += .025) { const x = Math.round(8 + 17 * t), y = Math.round(s * (7 + 6 * Math.sin(Math.PI * t * .9) - 6 * t)); fill(s > 0 ? 2 : 3, [x, x + 1], [y - 1, y + 1], [4, t > .8 ? 7 : 8], t > .82 ? '#ebede9' : t < .2 ? '#577277' : '#73bed3'); }
    }
    eyes(3, 3, 10);
  }
  if (ups.spaced || ups.react) for (const s of [-1, 1]) fill(0, [-14, 6], s > 0 ? [17, 18] : [-18, -17], [4, 10], x => (x + 14) % 7 === 6 ? null : ups.react ? '#cf573c' : '#c7cfcc');
  if (ups.tracks) for (const s of [-1, 1]) fill(0, [-16, 8], s > 0 ? [13, 17] : [-17, -13], [0, 5], (x, y, z) => z === 0 || z === 5 ? ((x + 16) % 4 < 2 ? '#394a50' : '#151d28') : '#202e37');
  if (ups.nail) fill(0, [-6, 9], [6, 9], [14, 17], (x, y, z) => x > 1 ? (y > 6 && y < 9 && z < 17 ? '#a8b5b2' : null) : '#394a50');
  if (ups.flame) { fill(0, [-14, -8], [-9, -5], [12, 18], '#cf573c'); fill(0, [-7, 12], [-8, -7], [13, 14], x => x > 10 ? '#e8c170' : '#577277'); }
  if (ups.pull) fill(0, [-12, -4], [-4, 4], [14, 18], (x, y, z) => Math.abs(y) < 2 && z > 15 ? null : z > 16 ? '#ebede9' : '#a53030');
  if (ups.layer) fill(0, [-23, -17], [-6, 6], [5, 9], (x, y) => (y + 6) % 4 < 2 ? '#e8c170' : '#241527');
  if (ups.pulse) fill(0, [-10, 2], [-6, 6], [14, 15], (x, y) => { const d = Math.hypot(x + 4, y); return d < 6.4 && d > 4 ? '#73bed3' : null; });
  if (ups.repair) fill(0, [-12, -10], [4, 6], [13, 21], (x, y, z) => z > 18 ? '#a8ca58' : '#577277');
  if (ups.winch) fill(0, [-14, -10], [-3, 3], [12, 16], (x, y) => y % 2 ? '#a8ca58' : '#468232');
  if (ups.horn) fill(0, [-4, 6], [-4, 0], [14, 18], (x, y, z) => Math.hypot(y + 2, z - 16) < (x + 6) * .22 + .4 ? '#e8c170' : null);
  if (ups.jets) for (const s of [-1, 1]) fill(0, [-9, -5], s > 0 ? [16, 20] : [-20, -16], [6, 9], (x, y) => Math.abs(y) > 18 ? '#73bed3' : '#577277');
  if (ups.plate) for (const s of [-1, 1]) fill(0, [-12, 4], s > 0 ? [16, 17] : [-17, -16], [3, 10], (x, y, z) => (x === -11 || x === 3) && (z === 4 || z === 9) ? '#ebede9' : '#4f8fba');
  if (ups.spikes) for (const s of [-1, 1]) for (const x0 of [-14, -5, 4]) fill(0, [x0 - 1, x0 + 1], s > 0 ? [16, 21] : [-21, -16], [5, 7], (x, y, z) => Math.hypot(x - x0, z - 6) > (21.5 - Math.abs(y)) * .32 ? null : '#c7cfcc');
  if (ups.motor) fill(0, [-23, -17], [-4, 4], [6, 12], (x, y, z) => Math.hypot(y, z - 9) > 3.6 ? null : x < -21 ? '#cf573c' : '#394a50');
  if (ups.hook) fill(0, [-12, -8], [-2, 2], [13, 19], (x, y, z) => z > 16 || (x === -10 && !y) ? '#a8ca58' : null);
  if (repaint) { const from = PAINT[kind], to = REPAINT[kind][(repaint - 1) % 3]; for (const v of grid.values()) { const i = from.indexOf(v[4]); if (i >= 0) v[4] = to[i]; } }
  const out = []; for (const [p, x, y, z, c] of grid.values()) { const n = [0, 0, 0]; let open = 0; for (const [i, j, k] of NB) if (!grid.has(key(p, x + i, y + j, z + k))) { n[0] += i; n[1] += j; n[2] += k; open++; } if (open) { const l = Math.hypot(...n) || 1; out.push({ p, x, y, z, n: n.map(v => v / l), c: hex(c), burnt: false }); } }
  return out;
}

export const BOX = 112;
const zbuf = new Float32Array(BOX * BOX);
export const boxCanvas = () => { const c = document.createElement('canvas'); c.width = c.height = BOX; return c; };

export function paintBot(g, vox, o) {
  const img = g._img ??= g.createImageData(BOX, BOX), D = img.data; D.fill(0); zbuf.fill(-1e9);
  const cy = Math.cos(o.yaw), sn = Math.sin(o.yaw), ct = Math.cos(o.tum), st = Math.sin(o.tum), mid = BOX / 2, dark = o.dark ?? 1, fa = o.kind === 'flip' ? -Math.max(-.12, o.arm) * 1.05 : 0, ha = o.kind === 'axe' ? o.arm * 1.02 - .95 : 0, sa = o.spin || 0, ja = o.kind === 'grab' ? .5 - o.arm * .52 : 0;
  for (const v of vox) {
    let { x, y, z } = v, [a, b, c] = v.n;
    if (v.p === 1 && fa) { const C = Math.cos(fa), S = Math.sin(fa), X = x - 4, Z = z - 5; x = 4 + X * C + Z * S; z = 5 - X * S + Z * C; [a, c] = [a * C + c * S, -a * S + c * C]; }
    if (v.p > 1 && ja) { const s = v.p === 2 ? 1 : -1, C = Math.cos(ja * s), S = Math.sin(ja * s), X = x - 8, Y = y - 7 * s; x = 8 + X * C - Y * S; y = 7 * s + X * S + Y * C; [a, b] = [a * C - b * S, a * S + b * C]; }
    if (v.p === 4) { const C = Math.cos(sa), S = Math.sin(sa); [x, y] = [x * C - y * S, x * S + y * C]; [a, b] = [a * C - b * S, a * S + b * C]; }
    if (v.p === 5) { const C = Math.cos(ha), S = Math.sin(ha), X = x + 8, Z = z - 13; x = -8 + X * C + Z * S; z = 13 - X * S + Z * C; [a, c] = [a * C + c * S, -a * S + c * C]; }
    z -= 7; [x, z] = [x * ct + z * st, -x * st + z * ct]; [a, c] = [a * ct + c * st, -a * st + c * ct]; z += 7;
    [x, y] = [x * cy - y * sn, x * sn + y * cy]; [a, b] = [a * cy - b * sn, a * sn + b * cy];
    if (o.lean) z -= (x * Math.cos(o.prec) + y * Math.sin(o.prec)) * o.lean;
    const X = Math.round(mid + x - .5), Y = Math.round(mid + 14 + y * K - z * KZ - .5), d = y * KZ + z * K;
    const l = a * -.35 + b * .25 + c * .85, k = (l > .62 ? 1.12 : l > .15 ? .92 : l > -.3 ? .7 : .5) * dark;
    let [R, G, B] = v.c; if (v.burnt) { R = R * .25 + 14; G = G * .22 + 12; B = B * .25 + 18; } if (o.white) R = G = B = 255; else { R *= k; G *= k; B *= k; }
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const px = X + i, py = Y + j; if (px < 1 || py < 1 || px >= BOX - 1 || py >= BOX - 1) continue; const q = py * BOX + px; if (d <= zbuf[q]) continue; zbuf[q] = d; D[q * 4] = R; D[q * 4 + 1] = G; D[q * 4 + 2] = B; D[q * 4 + 3] = 255; }
  }
  for (let y = 1; y < BOX - 1; y++) for (let x = 1; x < BOX - 1; x++) { const q = y * BOX + x; if (zbuf[q] > -1e8) continue; if (zbuf[q - 1] > -1e8 || zbuf[q + 1] > -1e8 || zbuf[q - BOX] > -1e8 || zbuf[q + BOX] > -1e8) { D[q * 4] = 9; D[q * 4 + 1] = 10; D[q * 4 + 2] = 20; D[q * 4 + 3] = 255; } }
  g.putImageData(img, 0, 0);
}

export const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = v => v * v * (3 - 2 * v), fx = s(x - i), fy = s(y - j), q = (a, b) => hash(a * 57.3 + b * 131.7); return (q(i, j) * (1 - fx) + q(i + 1, j) * fx) * (1 - fy) + (q(i, j + 1) * (1 - fx) + q(i + 1, j + 1) * fx) * fy; };
export const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const glows = {};
export function glow(r, col) { return glows[r + col] ??= (() => { const c = document.createElement('canvas'); c.width = c.height = r * 2; const g = c.getContext('2d'), a = g.createRadialGradient(r, r, 0, r, r, r); a.addColorStop(0, col); a.addColorStop(.35, col + '88'); a.addColorStop(1, col + '00'); g.fillStyle = a; g.fillRect(0, 0, r * 2, r * 2); return c; })(); }

export class Noise {
  constructor() { this.on = true; this.hype = 0; }
  wake() { if (!this.ctx) { const C = this.ctx = new AudioContext(), comp = C.createDynamicsCompressor(); this.out = C.createGain(); this.out.gain.value = .55; this.out.connect(comp).connect(C.destination); const b = this.buf = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } this.ctx.resume(); }
  get live() { return this.ctx && this.on && !this.hush; }
  env(v, dur, at = .002) { const g = this.ctx.createGain(), t = this.ctx.currentTime; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, v), t + at); g.gain.exponentialRampToValueAtTime(.0001, t + dur); g.connect(this.out); return g; }
  tone(f, to, v, dur, type = 'sine') { if (!this.live) return; if (this.heavy && (type === 'square' || type === 'triangle')) { f *= .5; to *= .5; type = 'sawtooth'; v *= .55; this.hiss(f * 5, .8, v * .5, Math.min(dur, .25)); }
    const o = this.ctx.createOscillator(), t = this.ctx.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur); o.connect(this.env(v, dur)); o.start(); o.stop(t + dur); }
  hiss(f, q, v, dur, type = 'bandpass', at) { if (!this.live) return; const s = this.ctx.createBufferSource(), b = this.ctx.createBiquadFilter(); s.buffer = this.buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(this.env(v, dur, at)); s.start(0, Math.random()); s.stop(this.ctx.currentTime + dur); }
  clang(p) { if (this.heavy) { const f = rnd(110, 190); [1, 1.47, 2.09, 3.31, 4.7].forEach((m, i) => this.tone(f * m * rnd(.97, 1.03), f * m * .96, .13 * p / (i + 1), .1 + .3 * p / (i + 1))); this.hiss(rnd(1500, 2600), .5, .5 * p, .06 + .08 * p); this.hiss(rnd(4200, 6500), 1.4, .16 * p, .18 + .3 * p); this.thud(p * 1.1); return; }
    const f = rnd(260, 420) * (1.3 - p * .35); [1, 2.76, 5.4, 8.9].forEach((m, i) => this.tone(f * m, f * m * .985, .16 * p / (i + 1), .18 + .5 * p / (i + 1))); this.hiss(3200, .8, .35 * p, .07); this.thud(p); }
  thud(p) { this.tone(170, 38, .7 * p, .16 + .16 * p); this.hiss(320, .7, .4 * p, .1, 'lowpass'); }
  crowd(p) {
    this.hype = Math.min(1, this.hype + p * .55); this.hiss(900, .6, .2 * p, 1.6 + p, 'bandpass', .25); this.hiss(1700, 1.2, .1 * p, 1.2 + p, 'bandpass', .35); if (!this.live || p < .5) return; const C = this.ctx, t = C.currentTime, len = 1 + p * .7;
    const ah = C.createBiquadFilter(); ah.type = 'bandpass'; ah.frequency.value = rnd(650, 900); ah.Q.value = 1.1; ah.connect(this.env(.13 * p, len, .22)); for (let i = 0; i < 7; i++) { const o = C.createOscillator(), f = rnd(150, 330); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * rnd(1.15, 1.4), t + .35); o.frequency.linearRampToValueAtTime(f * .85, t + len); o.connect(ah); o.start(t + rnd(.15)); o.stop(t + len); }
    if (p > .75) for (let i = 0; i < 16; i++) { const s = C.createBufferSource(), b = C.createBiquadFilter(), g = C.createGain(), at = t + .3 + rnd(1.5); s.buffer = this.buf; b.type = 'bandpass'; b.frequency.value = rnd(1100, 2300); g.gain.setValueAtTime(.05 * p, at); g.gain.exponentialRampToValueAtTime(.0001, at + .05); s.connect(b).connect(g).connect(this.out); s.start(at, rnd(1.5)); s.stop(at + .06); }
  }
  bed(motor, dt = 0, quiet = true) {
    this.hype = Math.max(0, this.hype - dt * .28); if (!this.ctx) return; const C = this.ctx;
    if (!this.hum) { const m = this.hum = C.createGain(), f = this.humF = C.createBiquadFilter(); m.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 200; this.hums = [47, 71].map(q => { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = q; o.connect(f); o.start(); return o; }); f.connect(m).connect(this.out); const s = C.createBufferSource(), b = C.createBiquadFilter(), g = this.talk = C.createGain(); s.buffer = this.buf; s.loop = true; b.type = 'bandpass'; b.frequency.value = 520; b.Q.value = .7; g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(); }
    const on = this.live, t = C.currentTime, m = Math.min(1.6, motor); this.hum.gain.setTargetAtTime(on && this.heavy && m > 0 ? .02 + .045 * m : 0, t, .08); this.humF.frequency.setTargetAtTime(160 + 420 * m, t, .1); this.hums.forEach((o, i) => o.frequency.setTargetAtTime((i ? 71 : 47) * (.8 + m * .7), t, .1)); this.talk.gain.setTargetAtTime(on && !quiet ? .035 + .09 * this.hype : 0, t, .3);
  }
}
