// Pitch renderer, pixel primitives, goals, ball, bumpers, and WebGL2 lighting shader.
import { AX, AY, GOAL_W, GOAL_H, DEEP, ROUND, TRIM, padOf, PIECE, HALF } from './rules.js';
import { TAU, hex, K, KZ, hash, vn, BAY, glow } from './bots.js';

export let W = 10, H = 10, CX = 5, CY = 5, rot = 0;
export const DARK = '#090a14', CHALK = '#ebede9';
export const flat = (x, y) => rot ? [y, -x] : [x, y];
export const P = (x, y, z = 0) => { const [u, v] = flat(x, y); return [Math.round(CX + u), Math.round(CY + v * K - z * KZ)]; };
export const back = (px, py) => { const u = px - CX, v = (py - CY) / K; return rot ? [-v, u] : [u, v]; };
export const depth = (x, y) => rot ? -x : y;

export const px = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
export function line(g, a, b, w, c) { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))), o = (w - 1) / 2; g.fillStyle = c; for (let i = 0; i <= n; i++) g.fillRect(Math.round(a[0] + (b[0] - a[0]) * i / n - o), Math.round(a[1] + (b[1] - a[1]) * i / n - o), w, w); }
export function shape(g, pts, c, edge = DARK) { const y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1])); if (c) { g.fillStyle = c; for (let y = y0; y <= y1; y++) { const xs = []; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; if ((a[1] <= y + .5) !== (b[1] <= y + .5)) xs.push(a[0] + (y + .5 - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }); xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) g.fillRect(Math.round(xs[i]), y, Math.max(1, Math.round(xs[i + 1]) - Math.round(xs[i])), 1); } } if (edge) pts.forEach((a, i) => line(g, a, pts[(i + 1) % pts.length], 2, edge)); }
export function oval(g, x, y, z, r, c) { const [X, Y] = P(x, y, z), q = Math.round(r * K); g.fillStyle = c; for (let j = -q; j <= q; j++) { const w = Math.round(r * Math.sqrt(Math.max(0, 1 - j * j / (q * q + .1)))); g.fillRect(X - w, Y + j, w * 2, 1); } }

const kept = new Map();
export function keep(g, key, X, Y, make) {
  let k = kept.get(key);
  if (!k) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const q = c.getContext('2d', { willReadFrequently: true }); make(q);
    const D = q.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let i = 3; i < D.length; i += 4) if (D[i]) { const x = (i >> 2) % W, y = (i >> 2) / W | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const o = document.createElement('canvas'); o.width = Math.max(1, x1 - x0 + 1); o.height = Math.max(1, y1 - y0 + 1);
    if (x1 >= 0) o.getContext('2d').drawImage(c, -x0, -y0);
    kept.set(key, k = { o, dx: x0 - X, dy: y0 - Y });
  }
  g.drawImage(k.o, X + k.dx, Y + k.dy);
}
export function ringOf(g, x, y, r, c, w = 2, dash = 0) { const [X, Y] = P(x, y); r = Math.round(r); keep(g, ['ring', r, c, w, dash].join(), X, Y, q => ring(q, CX, CY, r, c, w, dash, X, Y)); }
export function ring(g, _x, _y, r, c, w, dash, X, Y) { const n = Math.ceil(r * 5); g.fillStyle = c; for (let i = 0; i < n; i++) { const a = i / n * TAU; if (dash && Math.floor(i / n * dash) % 2) continue; g.fillRect(Math.round(X + Math.cos(a) * r - w / 2), Math.round(Y + Math.sin(a) * r * K - w / 2), w, w); } }

const past = (x, y) => { const u = Math.abs(x) - AX + ROUND, w = Math.abs(y) - AY + ROUND; return (u > 0 && w > 0 ? Math.hypot(u, w) : Math.max(u, w)) - ROUND; };
const inPitch = (x, y) => past(x, y) < 0, inGoal = (x, y) => Math.abs(x) < AX + DEEP && Math.abs(y) < GOAL_W;

function paintGround(teams) {
  const img = new ImageData(W, H), D = img.data, C = {}, col = h => C[h] ??= hex(h), T = teams.map(t => [hex(t.c), hex(t.d)]), pick = ['#cf573c', '#e8c170', '#4f8fba', '#a23e8c', '#c7cfcc', '#75a743', '#884b2b', '#394a50'];
  const bands = ['#a53030', '#e8c170', '#253a5e', '#c7cfcc', '#25562e', '#de9e41'];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const [x, y] = back(i + .5, j + .5), d = (BAY[(j & 3) * 4 + (i & 3)] + .5) / 16; let c, m = 1, A = 255;
    if (inPitch(x, y) || inGoal(x, y)) {
      const ax = Math.abs(x), ay = Math.abs(y), r = Math.hypot(x, y), on = (a, b) => Math.abs(a - b) < 1.6;
      const e = -past(x, y), mouth = ay < GOAL_W && ax > AX - 30, trim = e < TRIM && !mouth;
      const white = ax < AX && (on(x, 0) && !trim || on(r, 71) || r < 5) || on(ax, AX - 1) && ay < GOAL_W || !mouth && on(e, TRIM) || on(ax, 235) && ay < 136 || on(ay, 136) && ax > 235 && ax < AX || on(Math.hypot(x, ay - AY + TRIM), 29) && !trim;
      if (trim && !white) { c = col(['#1b1d2b', '#752438', '#a53030'][Math.min(2, Math.floor(e / 5.4))]); m = .92 + .1 * d; }
      else if (ax > AX) { c = T[x < 0 ? 0 : 1][1]; m = .75 + .25 * ((i + j) % 6 < 3); }
      else { const n = vn(x * .05 + 40, y * .05 + 9) * .5 + vn(x * .4, y * .4) * .5, worn = Math.max(0, 1 - Math.min(Math.hypot((ax - AX + 12) / 40, y / 90), r / 40)) * .75; c = col(Math.floor((x + AX) / 55) % 2 ? '#3f7a34' : '#4b8c3b'); m = 1 + (Math.floor((n - .5) * 5 + d) - .5) * .07; if (worn * n * 1.7 > d) c = col('#7a6a3c'); if (white && hash(i * 7.3 + j * 3.1) > .07) { c = col('#dfe6d8'); m = 1; } }
    } else {
      let t = 0; for (let k = 1; k < 17 && !t; k++) { const [X, Y] = back(i + .5, j + .5 + k); if (inPitch(X, Y) || inGoal(X, Y)) t = k; }
      const [u, v] = flat(x, y), gap = Math.min(past(x, y), Math.max(Math.abs(x) - AX - DEEP, Math.abs(y) - GOAL_W));
      if (t) { const s = u, b = Math.floor((s + 900) / 62), q = ((s + 900) % 62); c = t > 14 ? col('#c7cfcc') : col(bands[(b % 6 + 6) % 6]); m = t > 14 ? 1 : t < 2 ? .5 : q < 2 ? .4 : (t > 4 && t < 11 && q > 10 && q < 52 && hash(Math.floor(q / 4) * 3.7 + b * 17 + Math.floor(t / 2) * 9.1) > .45) ? 1.5 : .95; }
      else if (gap < 9) { c = col(gap > 7 || gap < 1 ? '#819796' : '#577277'); m = v > 0 ? 1.05 : .9; }
      else if (gap < 22) { c = col('#25282f'); m = .9 + .2 * d; }
      else {
        const row = Math.floor(j / 9), cx = Math.floor((i + (row % 2) * 4) / 8), h = hash(cx * 3.1 + row * 71.7), lx = (i + (row % 2) * 4) % 8, ly = j % 9, full = h > .13, dim = Math.max(.2, .78 - gap / 420), wear = h > .72 ? pick[Math.floor(h * 97) % 8] : null, side = x < 0 ? T[0][0] : T[1][0];
        A = 254; c = col('#1b1d2b'); m = dim * (ly < 1 ? 1.6 : 1); if (full && ly > 0 && ly < 4 && lx > 1 && lx < 6) { c = col(['#e7d5b3', '#c09473', '#884b2b', '#ad7757'][Math.floor(h * 41) % 4]); m = dim; } else if (full && ly >= 4 && lx > 0 && lx < 7) { c = wear ? col(wear) : side; m = dim * (lx > 4 ? .7 : .9); }
      }
    }
    const q = (j * W + i) * 4; D[q] = c[0] * m; D[q + 1] = c[1] * m; D[q + 2] = c[2] * m; D[q + 3] = A;
  }
  return img;
}

const FRAG2 = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D ground, over, light; uniform vec2 res, mid, off; uniform float kick, flash, dim, tilt, time, hype; uniform vec4 wave[6], spot[4];
float dith(vec2 p){ ivec2 i = ivec2(p) & 3; int b[16] = int[](${BAY}); return (float(b[i.y*4+i.x])+.5)/16.; }
vec3 scene(vec2 p){ vec2 t = p/res; vec4 top = texture(over, t); vec4 gr = texture(ground, t);
  if (gr.a < .998) { float row = floor(p.y/9.); vec2 seat = vec2(floor((p.x + mod(row, 2.)*4.)/8.), row); float h = fract(sin(dot(seat, vec2(12.99,78.23)))*43758.5), j = sin(time*(4. + h*6.) + h*40.); if (h < .14 + hype*.86 && j > .2) gr = texture(ground, (p + vec2(0., j > .7 && hype > .4 ? 2. : 1.))/res); }
  vec3 c = gr.rgb; if (top.a > 0.) c = mix(c, top.rgb/top.a, top.a);
  float d = dith(p), beam = 0.; vec3 pool = vec3(0.); for (int i=0;i<4;i++){ vec2 q = (p - spot[i].xy)/vec2(1., tilt); float r = spot[i].z; pool += vec3(1.,.94,.8)*smoothstep(r, r*.72, length(q) + (d-.5)*7.)*spot[i].w;
    vec2 src = vec2(res.x*(.5 + (float(i)-1.5)*.26), -60.); float k = (p.y - src.y)/(spot[i].y - src.y); if (k > 0. && k < 1.) beam += smoothstep(1., .55, abs(p.x - mix(src.x, spot[i].x, k))/(4. + r*k) + (d-.5)*.25)*(1.05-k)*.22*spot[i].w; }
  pool = min(pool, vec3(.55));
  vec3 l = texture(light, t).rgb; vec3 lit = mix(vec3(.6,.62,.74) + pool, vec3(.8,.81,.88) + min(pool, vec3(.22)), top.a); return c*lit + (c*l*1.1 + floor(l*7.+d)/7.*.18)*(1. - top.a*.85) + beam*vec3(.62,.68,1.) + flash*vec3(1.,.95,.9); }
void main(){ vec2 p = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y), at = p; p += off; float glow = 0.;
  for (int i=0;i<6;i++){ if (wave[i].w <= 0.) continue; vec2 v = (p - wave[i].xy)/vec2(1., tilt); float r = length(v), x = (r - 12. - 330.*wave[i].z)/(9.+wave[i].w*8.), big = exp(-x*x)*exp(-wave[i].z*4.)*wave[i].w; p -= v/max(r,1.)*big*7.; glow += big; }
  p = floor(p) + .5; vec3 c = scene(p); if (kick > .5) { vec2 s = vec2(floor(kick), 0.); c.r = scene(p + s).r; c.b = scene(p - s).b; }
  c += glow*vec3(.3,.34,.42)*.4; vec2 e = at/res - .5; o = vec4(c*(1. - dot(e,e)*.7)*dim, 1.); }`;

const INK = {};
export class Stage {
  constructor(canvas) {
    this.canvas = canvas; const gl = this.gl = canvas.getContext('webgl2', { antialias: false }); if (!gl) throw Error('This game needs WebGL 2.');
    const pr = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, `#version 300 es\nvoid main(){ gl_Position = vec4(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1., 0, 1); }`], [gl.FRAGMENT_SHADER, FRAG2]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(pr, x); } gl.linkProgram(pr); gl.useProgram(pr);
    const locs = {}; this.at = n => locs[n] ??= gl.getUniformLocation(pr, n); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); this.g = {}; this.names = ['ground', 'over', 'light'];
    this.names.forEach((n, i) => { this.g[n] = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.uniform1i(this.at(n), i); });
  }
  fit(turned, top, bottom, teams) {
    const cw = this.canvas.clientWidth, ch = this.canvas.clientHeight; if (!cw || !ch) return; const key = [cw, ch, turned, top, bottom, teams.map(t => t.c)].join(); if (key === this.key) return; this.key = key; rot = turned ? 1 : 0;
    const free = ch - top - bottom, u = rot ? AY * 2 + 26 : (AX + DEEP) * 2 + 30, v = rot ? (AX + DEEP) * 2 + 24 : AY * 2 + 20; this.scale = Math.min(cw / u, free / (v * K + 30));
    W = Math.ceil(cw / this.scale); H = Math.ceil(ch / this.scale); CX = Math.round(W / 2); CY = Math.round((top + free / 2) / this.scale + 6); this.canvas.width = W; this.canvas.height = H; for (const g of Object.values(this.g)) { g.canvas.width = W; g.canvas.height = H; g.imageSmoothingEnabled = false; } kept.clear(); this.img = paintGround(teams); this.wipe();
  }
  wipe() { if (this.img) this.g.ground.putImageData(this.img, 0, 0); this.fresh = true; this.marks = []; }
  // A tyre mark: a few pixels patched straight into the ground texture, so the whole pitch isn't sent to the GPU again. wipe() clears them.
  mark(x, y, s, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x + s <= W && y + s <= H) this.marks.push([x, y, s, INK[c + s] ??= new Uint8Array(Array(s * s).fill([...hex(c), 255]).flat())]); }
  world(e, up = 0) { const r = this.canvas.getBoundingClientRect(); return back((e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height + up); }
  draw(u) {
    const gl = this.gl; gl.viewport(0, 0, W, H); this.names.forEach((n, i) => { if (!i && !this.fresh) return; gl.activeTexture(gl.TEXTURE0 + i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.g[n].canvas); }); this.fresh = false;
    if (this.marks.length) { gl.activeTexture(gl.TEXTURE0); for (const [x, y, s, ink] of this.marks) gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, s, s, gl.RGBA, gl.UNSIGNED_BYTE, ink); this.marks = []; }
    gl.uniform2f(this.at('res'), W, H); gl.uniform2f(this.at('off'), ...u.off); gl.uniform1f(this.at('tilt'), K); for (const n of ['kick', 'flash', 'dim', 'time', 'hype']) gl.uniform1f(this.at(n), u[n]); gl.uniform4fv(this.at('wave'), u.wave.flat());
    gl.uniform4fv(this.at('spot'), u.spots.flatMap(([x, y]) => [...P(x, y), 92, .4])); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

const at = (f, x, y, z = 0) => { const c = Math.cos(f.a), s = Math.sin(f.a); return P(f.x + x * c - y * s, f.y + x * s + y * c, z); }, vdepth = p => p[1];
export function drawPiece(g, f, now) {
  const p = PIECE[f.kind], hx = p.hx, hy = p.hy;
  if (f.kind === 'goo') { oval(g, f.x, f.y, 0, p.r + 2, DARK); oval(g, f.x, f.y, 0, p.r, '#468232'); oval(g, f.x, f.y, 1, p.r - 3, '#a8ca58'); oval(g, f.x - 6, f.y - 5, 2, 8, '#d0da91'); for (const [x, y, r] of [[25, 16, 5], [-26, 13, 4], [12, -26, 4]]) { oval(g, f.x + x, f.y + y, 0, r + 2, DARK); oval(g, f.x + x, f.y + y, 0, r, '#a8ca58'); } return; }
  if (f.kind === 'boost') { oval(g, f.x, f.y, 0, p.r + 3, DARK); oval(g, f.x, f.y, 0, p.r + 1, '#394a50'); oval(g, f.x, f.y, 2, p.r - 2, '#de9e41'); const k = Math.floor(now / 110) % 3; for (let i = 0; i < 3; i++) for (const s of [-1, 1]) line(g, at(f, -16 + i * 11, s * 11, 2), at(f, -6 + i * 11, 0, 2), 3, i === k ? '#ebede9' : '#5a2f1c'); return; }
  if (f.kind === 'ramp') { const h = p.h, A = at(f, -hx, -hy), B = at(f, hx, -hy, h), C = at(f, hx, hy, h), D = at(f, -hx, hy), b = at(f, hx, -hy), c = at(f, hx, hy); [[B, C, c, b], [A, B, b], [D, C, c]].sort((q, r) => Math.max(...q.map(vdepth)) - Math.max(...r.map(vdepth))).forEach(q => shape(g, q, '#577277')); shape(g, [A, B, C, D], '#c7cfcc'); for (const o of [-14, 2]) for (const s of [-1, 1]) line(g, at(f, o, s * 14, (o + hx) / 56 * h), at(f, o + 11, 0, (o + 11 + hx) / 56 * h), 4, '#cf573c'); return; }
  const z = p.h * .9, q = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]]; q.map((a, i) => [a, q[(i + 1) % 4]]).map(([a, b]) => [at(f, ...a), at(f, ...b), at(f, ...b, z), at(f, ...a, z)]).sort((a, b) => a[0][1] + a[1][1] - b[0][1] - b[1][1]).forEach(s => shape(g, s, '#884b2b')); shape(g, q.map(a => at(f, ...a, z)), '#e8c170'); for (const y of [-9, 4]) line(g, at(f, -hx + 4, y, z), at(f, hx - 4, y + 5, z), 4, '#241527');
}

const BOLT = ['...###.', '..###..', '.###...', '#######', '...###.', '..###..', '.##....', '#......'];
export function drawCrate(g, l, b, now, age) {
  const drop = Math.max(0, 1 - age / .45), z = drop * drop * 260 + (drop ? 0 : 3 + Math.abs(Math.sin(now / 330)) * 5), [X, Y] = P(b.x, b.y, z), h = 17; oval(g, b.x, b.y, 0, 20 - drop * 10, '#00000088'); const [lx, ly] = P(b.x, b.y, z + 12); l.globalAlpha = .4; l.drawImage(glow(58, '#e8c170'), lx - 58, ly - 58); l.globalAlpha = 1;
  px(g, X - h - 2, Y - 33, h * 2 + 4, 44, DARK); px(g, X - h, Y - 31, h * 2, 18, '#ebcf8f'); px(g, X - h, Y - 13, h * 2, 22, '#de9e41'); px(g, X - h, Y - 13, h * 2, 2, '#884b2b'); for (const s of [-h, h - 4]) px(g, X + s, Y - 13, 4, 22, '#be772b'); BOLT.forEach((r, j) => [...r].forEach((c, i) => c === '#' && px(g, X - 5 + i * 1.5, Y - 11 + j * 2, 2, 2, '#ebede9')));
}

// age is seconds since the bumper was last hit: it springs out, overshoots back, and settles. Whole steps only, so every frame is a kept picture.
export function bumper(g, x, y, big, age = 9) { const out = age < .4 ? Math.round(Math.exp(-age * 9) * Math.cos(age * 26) * 4) * 2 : 0; keep(g, ['bumper', x, y, out, ...Object.values(padOf(big))].join(), 0, 0, q => paintBumper(q, x, y, big, out)); }
function paintBumper(g, x, y, big, out) {
  const p = padOf(big), face = p.face - out, body = Math.max(6, ROUND - face - 1.4), sx = Math.sign(x), sy = Math.sign(y), X = sx * (AX - ROUND + face * HALF), Y = sy * (AY - ROUND + face * HALF), R = p.half, tall = p.h / 2 / R, front = flat(-sx, -sy)[1] > 0;
  const disc = (r, back, c) => shape(g, Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU, s = Math.cos(a) * r * HALF; return P(X + sx * (s + back * HALF), Y - sy * (s - back * HALF), (R + Math.sin(a) * r) * tall); }), c, null), hot = big ? '#e8c170' : '#cf573c';
  oval(g, X + sx * body * .25 * HALF, Y + sy * body * .25 * HALF, 0, R * .82, '#00000070');
  for (let k = 0; k <= body; k += 2) disc(R + 2, k, DARK);
  disc(R + 2, body, DARK);
  if (front) {
    for (let k = body; k > 0; k -= 2) disc(R, k, '#752438');
    disc(R, 0, hot); disc(R * .72, 0, '#ebede9'); disc(R * .44, 0, hot); disc(R * .18, 0, '#752438');
  } else {
    disc(R, 0, hot);
    for (let k = 2; k < body; k += 2) disc(R, k, '#752438');
    disc(R, body, '#752438'); disc(R * .78, body, '#5a1a2b');
  }
}

const patch = (() => { const a = (1 + Math.sqrt(5)) / 2, l = Math.hypot(1, a), o = []; for (const s of [-1, 1]) for (const t of [-1, 1]) o.push([0, s / l, t * a / l], [s / l, t * a / l, 0], [t * a / l, 0, s / l]); return o; })();
export function rollBall(M, x, y, twist = 0) { if (twist) { const c = Math.cos(twist), s = Math.sin(twist); M = [M[0].map((v, j) => v * c - M[1][j] * s), M[0].map((v, j) => v * s + M[1][j] * c), M[2]]; } const l = Math.hypot(x, y); if (l < .0005) return M; const ax = -y / l, ay = x / l, c = Math.cos(l), s = Math.sin(l), t = 1 - c, R3 = [[t * ax * ax + c, t * ax * ay, s * ay], [t * ax * ay, t * ay * ay + c, -s * ax], [-s * ay, s * ax, c]]; return R3.map(r => [0, 1, 2].map(j => r[0] * M[0][j] + r[1] * M[1][j] + r[2] * M[2][j])); }
export function drawBall(g, b, M, beach) {
  const r = Math.round(b.r), [X, Y] = P(b.x, b.y, b.z), y0 = Y - Math.round(b.r * KZ), COL = ['#ebede9', '#cf573c', '#ebede9', '#4f8fba', '#ebede9', '#e8c170'], pts = beach ? null : patch.map(p => [0, 1, 2].map(i => M[i][0] * p[0] + M[i][1] * p[1] + M[i][2] * p[2]));
  for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) { const q = i * i + j * j; if (q > (r + 1.4) ** 2) continue; let c = DARK; if (q <= r * r) { const nx = i / r, h = Math.sqrt(1 - q / (r * r)), ny = j / r * KZ + h * K, nz = -j / r * K + h * KZ, lit = nx * -.35 + nz * .85 + ny * .2; if (beach) { const X3 = M[0][0] * nx + M[1][0] * ny + M[2][0] * nz, Y3 = M[0][1] * nx + M[1][1] * ny + M[2][1] * nz; c = COL[Math.floor((Math.atan2(Y3, X3) / TAU + 1) * 6) % 6]; } else c = pts.some(p => p[0] * nx + p[1] * ny + p[2] * nz > .9) ? '#202e37' : lit > .25 ? '#ebede9' : '#a8b5b2'; } px(g, X + i, y0 + j, 1, 1, c); }
}

export function goalParts(s, t) {
  const x = s * AX, b = s * (AX + DEEP), h = GOAL_H, a = [x, -GOAL_W], c = [x, GOAL_W], still = (n, f) => g => keep(g, ['goal', s, t.c, n].join(), 0, 0, f), post = q => [depth(...q), still('post' + q[1], g => { line(g, P(...q), P(...q, h), 6, DARK); line(g, P(...q), P(...q, h), 4, CHALK); })];
  const net = (g, y0, y1) => { g.globalAlpha = .38; for (let y = y0; y <= y1; y += 14) { line(g, P(x, y, h), P(b, y, h * .8), 1, CHALK); line(g, P(b, y, h * .8), P(b, y), 1, CHALK); } for (let k = 0; k <= 3; k++) line(g, P(b, y0, h * .8 * k / 3), P(b, y1, h * .8 * k / 3), 1, CHALK); g.globalAlpha = 1; };
  return [[Math.min(depth(b, -GOAL_W), depth(b, GOAL_W)) - 1, still('net', g => net(g, -GOAL_W, GOAL_W))], post(a), post(c), [Math.max(depth(...a), depth(...c)) + .5, still('bar', g => { line(g, P(...a, h), P(...c, h), 6, DARK); line(g, P(...a, h), P(...c, h), 4, CHALK); line(g, P(...a, h - 1), P(...c, h - 1), 1, t.c); })]];
}
