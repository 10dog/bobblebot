// The 3D stage: camera, pitch, stands, goals, ball, decals, and particles. Pitch (x, y, height) is world (x, height, z).
import { AX, AY, GOAL_W, GOAL_H, DEEP, ROUND, TRIM, CORNERS, HALF, padOf } from './rules.js';
import { TAU, hex, hash, vn, BAY } from './bots.js';
import { THREE, INK, toon, bake, solid, box, drum, hull, fade, lamps } from './toon.js';
import { makeCar, updateCar, dentCar } from './cars.js';
import { makePiece, updatePiece, makeCrate, updateCrate, makeBumper, updateBumper } from './props.js';

export let W = 10, H = 10, rot = 0;
export const DARK = INK, CHALK = '#ebede9', RISE = 50 * Math.PI / 180;
const cam = new THREE.PerspectiveCamera(26, 1, 60, 4000), V = new THREE.Vector3(), ray = new THREE.Raycaster(), Z = new THREE.Matrix4();
// 2D helpers for the debug overlay. P gives overlay pixels for a point on the pitch.
export const flat = (x, y) => rot ? [y, -x] : [x, y];
export const P = (x, y, z = 0) => { V.set(x, z, y).project(cam); return [Math.round((V.x + 1) / 2 * W), Math.round((1 - V.y) / 2 * H)]; };
export const px = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
export function line(g, a, b, w, c) { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))), o = (w - 1) / 2; g.fillStyle = c; for (let i = 0; i <= n; i++) g.fillRect(Math.round(a[0] + (b[0] - a[0]) * i / n - o), Math.round(a[1] + (b[1] - a[1]) * i / n - o), w, w); }

const past = (x, y) => { const u = Math.abs(x) - AX + ROUND, w = Math.abs(y) - AY + ROUND; return (u > 0 && w > 0 ? Math.hypot(u, w) : Math.max(u, w)) - ROUND; };
const GX = AX + DEEP + 10, GY = AY + 10;
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
const texture = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t; };

// One texel per pitch unit: mown stripes every 55 units, mud where the play is, chalk on top.
function paintGround() {
  const w = GX * 2, h = GY * 2, img = new ImageData(w, h), D = img.data, C = {}, col = c => C[c] ??= hex(c);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i + .5 - GX, y = j + .5 - GY, ax = Math.abs(x), ay = Math.abs(y), r = Math.hypot(x, y), d = (BAY[(j & 3) * 4 + (i & 3)] + .5) / 16, on = (a, b) => Math.abs(a - b) < 1.7, e = -past(x, y); let c, m = 1;
    if (e > 0 || ax < AX + DEEP && ay < GOAL_W) {
      const mouth = ay < GOAL_W && ax > AX - 30, trim = e < TRIM && !mouth;
      const white = ax < AX && (on(x, 0) && !trim || on(r, 71) || r < 5) || on(ax, AX - 1) && ay < GOAL_W || !mouth && on(e, TRIM) || on(ax, 235) && ay < 136 || on(ay, 136) && ax > 235 && ax < AX || on(Math.hypot(x, ay - AY + TRIM), 29) && !trim;
      const n = vn(x * .05 + 40, y * .05 + 9) * .55 + vn(x * .3, y * .3) * .45, big = vn(x * .018 + 7, y * .018 + 3);
      const worn = Math.max(1 - Math.hypot((ax - AX + 14) / 62, y / 100), .8 - r / 62, .42 - Math.abs(r - 71) / 40, (big - .62) * 1.6, 0);
      c = col(Math.floor((x + AX) / 55) & 1 ? '#4a7a3a' : '#5a8c43'); m = 1 + (Math.floor((n - .5) * 5 + d) - .5) * .06; if (trim) m *= .84;
      if (worn * (n + .35) > .3 + d * .14) c = col('#7c6a41'); if (worn * (n + .3) > .56 + d * .12) { c = col('#5f4d32'); m = 1 + (n - .5) * .3; }
      if (ax > AX) { c = col('#6b5b3b'); m = .8 + n * .2; }
      if (white && hash(i * 7.3 + j * 3.1) > .06 + worn * .45) { c = col('#e6e3d2'); m = 1; }
    } else { c = col('#4a4238'); m = .85 + .15 * d; }
    const q = (j * w + i) * 4; D[q] = c[0] * m; D[q + 1] = c[1] * m; D[q + 2] = c[2] * m; D[q + 3] = 255;
  }
  return img;
}

// The line round the pitch and both goals, pushed out by o.
function edge(o) {
  const R = ROUND + o, l = []; const arc = (sx, sy, a) => { for (let i = 0; i <= 8; i++) { const t = a + i / 8 * TAU / 4; l.push([sx * (AX - ROUND) + Math.cos(t) * R, sy * (AY - ROUND) + Math.sin(t) * R]); } };
  const goal = s => l.push([s * (AX + o), -s * (GOAL_W + o)], [s * (AX + DEEP + o), -s * (GOAL_W + o)], [s * (AX + DEEP + o), s * (GOAL_W + o)], [s * (AX + o), s * (GOAL_W + o)]);
  arc(1, -1, -TAU / 4); goal(1); arc(1, 1, 0); arc(-1, 1, TAU / 4); goal(-1); arc(-1, -1, TAU / 2); return l;
}
function boards() {
  const A = edge(0), B = edge(4), pos = [], col = [], c = new THREE.Color(), H0 = 8, ads = ['#efe8d5', '#8f3a32', '#efe8d5', '#1b3324', '#cfa34a', '#2c4560'];
  const quad = (p, q, r, s, k) => { c.set(k); for (const v of [p, q, r, p, r, s]) { pos.push(...v); col.push(c.r, c.g, c.b); } }; let n = 0;
  A.forEach((a, i) => { const a2 = A[(i + 1) % A.length], b = B[i], b2 = B[(i + 1) % B.length], cuts = Math.max(1, Math.round(Math.hypot(a2[0] - a[0], a2[1] - a[1]) / 48)), mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    for (let k = 0; k < cuts; k++) { const [p, q, r, s] = [mix(a, a2, k / cuts), mix(a, a2, (k + 1) / cuts), mix(b, b2, k / cuts), mix(b, b2, (k + 1) / cuts)], tone = cuts > 1 ? ads[n++ % 6] : '#1b3324'; quad([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], H0, q[1]], [p[0], H0, p[1]], tone); quad([p[0], H0, p[1]], [q[0], H0, q[1]], [s[0], H0, s[1]], [r[0], H0, r[1]], '#2a2d33'); quad([r[0], H0, r[1]], [s[0], H0, s[1]], [s[0], -2, s[1]], [r[0], -2, r[1]], '#14181c'); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, color: '#c9c9c9' }));
}

const ROWS = 7, GAP = 11, SIGNS = 13, TOPS = ['#8f3a32', '#2c4560', '#cfa34a', '#c7c3b2', '#5d6b45', '#6b4a63', '#4a4f57', '#7d5a3c'], SKIN = ['#e7c9a5', '#c09473', '#8a5a3a', '#d7ab85'];
function signFace(i) { const g = canvasOf(24, 16), words = ['GO', 'UP', '1-0', 'BOB', 'OI']; g.fillStyle = '#f2f0e8'; g.fillRect(0, 0, 24, 16); g.fillStyle = INK; g.fillRect(0, 0, 24, 1); g.fillRect(0, 15, 24, 1); g.fillRect(0, 0, 1, 16); g.fillRect(23, 0, 1, 16); if (i % 3) { g.font = 'bold 11px monospace'; g.textAlign = 'center'; g.fillText(words[i % 5], 12, 12); } else for (const y of [4, 8, 11]) g.fillRect(4, y, y === 8 ? 11 : 16, 2); return texture(g.canvas); }
// Blocky spectators on steps. The side nearest the camera stays low so it never hides the pitch.
function stands() {
  const g = new THREE.Group(), seats = [], steps = [], near = rot ? [-1, 0] : [0, 1];
  for (const [ox, oz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const low = ox === near[0] && oz === near[1];
    for (let r = 0; r < ROWS; r++) { const out = (ox ? AX + DEEP : AY) + 32 + r * 16, half = ox ? AY + 24 : AX + DEEP + 30 + r * 16, y = low ? -4 - r * 5 : r * 10, shade = .92 - r * .1;
      steps.push({ geo: box(ox ? 16 : half * 2, 12, ox ? half * 2 : 16), color: new THREE.Color('#3a3d42').multiplyScalar(shade), at: [ox * out, y - 6, oz * out] });
      for (let s = -half + 6; s < half - 4; s += GAP) { const h = hash(s * 3.1 + r * 71.7 + ox * 9 + oz * 5); if (h < .16) continue; seats.push({ x: ox ? ox * out : s + (r & 1) * 5, z: oz ? oz * out : s + (r & 1) * 5, y, h, shade, turn: ox ? 1 : 0, r, low }); } } }
  g.add(new THREE.Mesh(bake(steps), toon('#ffffff', { vertexColors: true })));
  const bodies = new THREE.InstancedMesh(box(7, 11, 5), toon(), seats.length), heads = new THREE.InstancedMesh(box(5, 5, 5), toon(), seats.length), c = new THREE.Color();
  seats.forEach((s, i) => { Z.makeRotationY(s.turn * TAU / 4).setPosition(s.x, s.y + 5.5, s.z); bodies.setMatrixAt(i, Z); heads.setMatrixAt(i, Z.setPosition(s.x, s.y + 13.5, s.z)); bodies.setColorAt(i, c.set(TOPS[Math.floor(s.h * 97) % 8]).multiplyScalar(s.shade)); heads.setColorAt(i, c.set(SKIN[Math.floor(s.h * 41) % 4]).multiplyScalar(s.shade)); });
  bodies.frustumCulled = heads.frustumCulled = false; g.add(bodies, heads);
  const pick = seats.filter(s => !s.low && s.r < 5), signs = Array.from({ length: SIGNS }, (_, i) => { const s = pick[Math.floor((i + .3 + hash(i) * .5) / SIGNS * pick.length)], q = new THREE.Group(), f = new THREE.Mesh(new THREE.PlaneGeometry(20, 13), new THREE.MeshBasicMaterial({ map: signFace(i), side: THREE.DoubleSide })), p = new THREE.Mesh(box(1.2, 14, 1.2), new THREE.MeshBasicMaterial({ color: '#5a4630' })); f.position.y = 9; f.rotation.x = -.5; p.position.set(0, -2, -.8); q.add(p, f); q.rotation.y = rot ? -TAU / 4 : 0; q.position.set(s.x, s.y + 22, s.z); g.add(q); return { q, y: s.y + 22, h: hash(i + 5) }; });
  return Object.assign(g, { seats, bodies, heads, signs });
}

function goal(s) {
  const g = new THREE.Group(), h = GOAL_H, x = s * AX, b = s * (AX + DEEP), pole = (at, len, r, rot = [0, 0, 0], color = CHALK) => ({ geo: drum(r, len, 8), color, at, rot });
  g.add(solid(bake([pole([x, h / 2, -GOAL_W], h, 4), pole([x, h / 2, GOAL_W], h, 4), pole([x, h, 0], GOAL_W * 2 + 8, 3.4, [Math.PI / 2, 0, 0]), ...[-1, 1].map(k => pole([b, h * .4, k * GOAL_W], h * .8, 1.8, [0, 0, 0], '#8b9290'))])));
  const L = [], seg = (...p) => L.push(...p), top = h * .8; for (let y = -GOAL_W; y <= GOAL_W + .1; y += 10.5) seg(x, h, y, b, top, y, b, top, y, b, 0, y); for (let k = 0; k <= 4; k++) seg(b, top * k / 4, -GOAL_W, b, top * k / 4, GOAL_W); for (let k = 1; k < 5; k++) { const u = x + (b - x) * k / 5, v = h + (top - h) * k / 5; seg(u, v, -GOAL_W, u, v, GOAL_W); for (const e of [-1, 1]) seg(u, 0, e * GOAL_W, u, v, e * GOAL_W); } for (const e of [-1, 1]) for (let k = 1; k < 4; k++) seg(x, h * k / 4, e * GOAL_W, b, top * k / 4, e * GOAL_W);
  const net = new THREE.BufferGeometry(); net.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); g.add(new THREE.LineSegments(net, new THREE.LineBasicMaterial({ color: '#efe8d5', transparent: true, opacity: .38, depthWrite: false })));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(DEEP - 3, GOAL_W * 2 - 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .4, depthWrite: false })); floor.rotation.x = -Math.PI / 2; floor.position.set(s * (AX + DEEP / 2 + 1), .5, 0); floor.renderOrder = -1;
  const tag = solid(box(5, 5, GOAL_W * 1.1), toon('#ffffff'), 1); tag.position.set(x, h + 4, 0); g.add(floor, tag); g.userData = { floor, tag }; return g;
}

export const BALLS = {
  classic: { name: 'Classic', note: '32-panel' },
  leather: { name: 'Leather', note: 'Retro brown' },
  hivis: { name: 'Hi-Vis', note: 'Winter yellow' },
  pro: { name: 'Match Pro', note: 'Teal & gold' },
};

const ICO_V = (() => {
  const a = (1 + Math.sqrt(5)) / 2, l = Math.hypot(1, a), v = [];
  for (const s of [-1, 1]) for (const t of [-1, 1]) v.push([0, s / l, t * a / l], [s / l, t * a / l, 0], [t * a / l, 0, s / l]);
  return v;
})();
const ICO_F = (() => {
  const f = [];
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) {
    const a = ICO_V[i], b = ICO_V[j];
    if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < .4) continue;
    for (let k = j + 1; k < 12; k++) {
      const c = ICO_V[k];
      if (a[0] * c[0] + a[1] * c[1] + a[2] * c[2] < .4 || b[0] * c[0] + b[1] * c[1] + b[2] * c[2] < .4) continue;
      const x = a[0] + b[0] + c[0], y = a[1] + b[1] + c[1], z = a[2] + b[2] + c[2], l = Math.hypot(x, y, z);
      f.push([x / l, y / l, z / l]);
    }
  }
  return f;
})();
const TET_V = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(v => v.map(n => n / Math.SQRT3));

function ballSkin(kind) {
  const W0 = 256, H0 = 128, g = canvasOf(W0, H0), img = g.createImageData(W0, H0), D = img.data, C = {}, col = c => C[c] ??= hex(c);
  for (let j = 0; j < H0; j++) for (let i = 0; i < W0; i++) {
    const u = i / W0 * TAU, v = (j + .5) / H0 * Math.PI, px = -Math.cos(u) * Math.sin(v), py = Math.cos(v), pz = Math.sin(u) * Math.sin(v);
    let c;
    if (kind === 'beach') {
      c = Math.abs(py) > .91 ? '#f2ede0' : ['#f2ede0', '#c4523f', '#f2ede0', '#4f8fba', '#f2ede0', '#dba945'][Math.floor(i / W0 * 6)];
    } else if (kind === 'leather') {
      const ax = Math.abs(px), ay = Math.abs(py), az = Math.abs(pz);
      let s, t, face;
      if (ax >= ay && ax >= az) { s = py / ax; t = pz / ax; face = px > 0 ? 0 : 1; }
      else if (ay >= ax && ay >= az) { s = pz / ay; t = px / ay; face = py > 0 ? 2 : 3; }
      else { s = px / az; t = py / az; face = pz > 0 ? 4 : 5; }
      const seam = Math.abs(Math.abs(s) - 1) < .055 || Math.abs(Math.abs(t) - 1) < .055 || Math.abs(Math.abs(s) - .333) < .042;
      const lace = face === 0 && Math.abs(s) < .16 && Math.abs(t) < .42 && (Math.abs(s) < .03 || Math.abs(((t + .42) * 8) % 1 - .5) < .16);
      const strip = s < -.333 ? 0 : s > .333 ? 2 : 1;
      c = lace ? '#e8dcc0' : seam ? '#3c210e' : ['#9e5f32', '#8c5127', '#ab6a3a'][(strip + face) % 3];
    } else if (kind === 'hivis') {
      let d1 = -2, f1 = -2, f2 = -2;
      for (const q of ICO_V) { const d = q[0] * px + q[1] * py + q[2] * pz; if (d > d1) d1 = d; }
      for (const q of ICO_F) { const d = q[0] * px + q[1] * py + q[2] * pz; if (d > f1) { f2 = f1; f1 = d; } else if (d > f2) f2 = d; }
      const gap = d1 - (f1 + .018);
      if (gap > .016) c = '#1c2b44';
      else if (gap > -.018) c = '#c93b2f';
      else if (f1 - f2 < .024) c = '#b5a828';
      else c = '#f2dc38';
    } else if (kind === 'pro') {
      let t1 = -2, t2 = -2;
      for (const q of TET_V) { const d = q[0] * px + q[1] * py + q[2] * pz; if (d > t1) { t2 = t1; t1 = d; } else if (d > t2) t2 = d; }
      if (t1 > .62) c = '#256b5d';
      else if (t1 > .55) c = '#d8a440';
      else if (t1 - t2 < .045) c = '#1c2228';
      else c = '#f4f5f0';
    } else {
      let d1 = -2, f1 = -2, f2 = -2;
      for (const q of ICO_V) { const d = q[0] * px + q[1] * py + q[2] * pz; if (d > d1) d1 = d; }
      for (const q of ICO_F) { const d = q[0] * px + q[1] * py + q[2] * pz; if (d > f1) { f2 = f1; f1 = d; } else if (d > f2) f2 = d; }
      const gap = d1 - (f1 + .016);
      if (gap > .012) c = '#1d2128';
      else if (gap > -.012) c = '#4a4e54';
      else if (f1 - f2 < .022) c = '#c2beb0';
      else c = '#f3f0e5';
    }
    const rgb = col(c), q = (j * W0 + i) * 4;
    D[q] = rgb[0]; D[q + 1] = rgb[1]; D[q + 2] = rgb[2]; D[q + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return texture(g.canvas);
}

const rings = {}, ringGeo = (thin, dash) => rings[thin + '/' + dash] ??= (() => { const g = dash ? bake(Array.from({ length: dash }, (_, i) => ({ geo: new THREE.RingGeometry(1 - thin, 1, 3, 1, i / dash * TAU, TAU / dash / 2) }))) : new THREE.RingGeometry(1 - thin, 1, 40); return g.rotateX(-Math.PI / 2); })();
const FLAT = new THREE.PlaneGeometry(1, 1).translate(.5, 0, 0).rotateX(-Math.PI / 2), HEAD = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, -.5), new THREE.Vector2(1, 0), new THREE.Vector2(0, .5)])).rotateX(-Math.PI / 2);
const decal = (geo, o = {}) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o })); m.renderOrder = -1; return m; };
const MAX_BITS = 220, SPOTS = 4;

// Hanging cloth goal net that bulges when the ball or cars hit it.
const NET_COLS = 23, NET_ROWS = 11, NET_LINE = new THREE.LineBasicMaterial({ color: '#f4eedd', transparent: true, opacity: .55, depthWrite: false });
class Net {
  constructor(s) {
    const home = this.home = [], top = GOAL_H * .8, ix = []; this.s = s;
    for (let r = 0; r < NET_ROWS; r++) for (let c = 0; c < NET_COLS; c++) { const t = r / (NET_ROWS - 1), y = -GOAL_W + c / (NET_COLS - 1) * GOAL_W * 2, k = Math.min(1, t * 1.9), d = Math.max(0, (t - 1 / 1.9) / (1 - 1 / 1.9)); home.push(s * (AX + DEEP * k), d ? top * (1 - d) : GOAL_H + (top - GOAL_H) * k - Math.sin(k * Math.PI) * 4, y); const i = r * NET_COLS + c; if (c) ix.push(i - 1, i); if (r) ix.push(i - NET_COLS, i); }
    this.pos = Float32Array.from(home); this.vel = new Float32Array(home.length); this.live = 0; const g = new THREE.BufferGeometry(); g.setAttribute('position', this.attr = new THREE.BufferAttribute(this.pos, 3)); g.setIndex(ix); this.mesh = new THREE.LineSegments(g, NET_LINE); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }
  step(dt, bodies) {
    const near = bodies.filter(b => b.x * this.s > AX - 5 && Math.abs(b.y) < GOAL_W + 20); if (near.some(b => Math.hypot(b.vx, b.vy) > 8)) this.live = 2.5; if ((this.live -= dt) <= 0) return;
    const { pos: P, vel: V, home: H } = this, N = Math.min(4, Math.ceil(dt / .012)), h = Math.min(dt, .048) / N;
    for (let n = 0; n < N; n++) {
      for (let r = 1; r < NET_ROWS - 1; r++) for (let c = 1; c < NET_COLS - 1; c++) { const i = (r * NET_COLS + c) * 3; for (let a = 0; a < 3; a++) { const j = i + a, off = P[j] - H[j], pull = (P[j - 3] - H[j - 3] + P[j + 3] - H[j + 3] + P[j - NET_COLS * 3] - H[j - NET_COLS * 3] + P[j + NET_COLS * 3] - H[j + NET_COLS * 3]) / 4 - off; V[j] = (V[j] + (pull * 900 - off * 45) * h) * (1 - 2.6 * h); } }
      for (const b of near) { const R = b.r + 9, bz = b.z + b.r; for (let i = 0; i < P.length; i += 3) { const dx = P[i] - b.x, dy = P[i + 1] - bz, dz = P[i + 2] - b.y, l = Math.hypot(dx, dy, dz) || 1; if (l >= R) continue; const k = (R - l) / l * 30; V[i] += dx * k * .5 + b.vx * .22; V[i + 1] += dy * k * .3; V[i + 2] += dz * k * .4 + b.vy * .12; } }
      for (let r = 1; r < NET_ROWS - 1; r++) for (let c = 1; c < NET_COLS - 1; c++) { const i = (r * NET_COLS + c) * 3; for (let a = 0; a < 3; a++) { const j = i + a; V[j] = Math.max(-420, Math.min(420, V[j])); P[j] = Math.max(H[j] - 26, Math.min(H[j] + 26, P[j] + V[j] * h)); } }
    }
    this.attr.needsUpdate = true;
  }
}

const PYLON = [470, 330, 250];
function tower(sx, sz) {
  const g = new THREE.Group(), [x, z, h] = PYLON; g.add(solid(bake([...[-1, 1].map(k => ({ geo: box(5, h, 5), color: '#3c4148', at: [k * 11, h / 2, 0] })), ...[.2, .4, .6, .8].map(k => ({ geo: box(24, 3, 3), color: '#3c4148', at: [0, h * k, 0] })), { geo: box(74, 40, 6), color: '#23272d', at: [0, h + 14, 0] }]), undefined, 2));
  const l = new THREE.Mesh(bake([0, 1, 2].flatMap(j => [0, 1, 2, 3, 4].map(i => ({ geo: box(10, 9, 3), at: [(i - 2) * 14, h + 2 + j * 12, 4] })))), new THREE.MeshBasicMaterial({ color: '#fff2d0' })); g.add(l); g.children.forEach(m => { m.castShadow = false; }); g.position.set(sx * x, 0, sz * z); g.rotation.y = Math.atan2(-sx * x, -sz * z); return g;
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color('#0d0f16'); this.root = new THREE.Group(); s.add(this.root); Object.assign(this, lamps(this.root));
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); Object.assign(this.sun.shadow.camera, { left: -440, right: 440, top: 440, bottom: -440, near: 100, far: 1400 }); this.sun.shadow.normalBias = 1.2;
    this.spots = Array.from({ length: SPOTS }, () => { const l = new THREE.SpotLight('#ffe2ad', 1.15, 0, .27, .35, 0); this.root.add(l, l.target); return l; });
    this.ground = canvasOf(GX * 2, GY * 2); this.img = paintGround(); this.clean = canvasOf(GX * 2, GY * 2); this.clean.putImageData(this.img, 0, 0); this.ground.putImageData(this.img, 0, 0); this.map = texture(this.ground.canvas);
    const turf = new THREE.Mesh(new THREE.PlaneGeometry(GX * 2, GY * 2).rotateX(-Math.PI / 2), toon('#ffffff', { map: this.map })); turf.receiveShadow = true; turf.renderOrder = -2;
    const cinder = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2000).rotateX(-Math.PI / 2), toon('#2b2c2f')); cinder.position.y = -3; cinder.renderOrder = -3;
    this.actors = new THREE.Group(); this.decals = new THREE.Group(); this.goals = [-1, 1].map(goal); this.nets = [-1, 1].map(s => new Net(s)); this.towers = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(k => tower(...k)); this.root.add(turf, cinder, boards(), ...this.goals, ...this.nets.map(n => n.mesh), ...this.towers, this.actors, this.decals);
    this.skins = { beach: ballSkin('beach') }; for (const k of Object.keys(BALLS)) this.skins[k] = ballSkin(k);
    this.ballKind = 'classic';
    this.ball = solid(hull(new THREE.SphereGeometry(1, 24, 16)), toon('#ffffff', { map: this.skins.classic }), .6); this.ball.visible = false; this.turn = new THREE.Quaternion(); this.squash = { k: 0, v: 0, a: 0 }; this.holder = new THREE.Group(); this.holder.add(this.ball); this.crate = makeCrate(); this.crate.visible = false; this.root.add(this.holder, this.crate);
    this.dust = new THREE.InstancedMesh(box(1, 1, 1), toon(), MAX_BITS); this.dust.frustumCulled = false; this.dust.count = 0; this.root.add(this.dust);
    this.pool = { ring: [], arrow: [] }; this.used = { ring: 0, arrow: 0 }; this.pieces = []; this.pads = []; this.previews = {}; this.cars = []; this.castKey = ''; this.beat = 0; this.bodies = [];
    this.over = Object.assign(document.createElement('canvas'), { className: 'over' }); this.over.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;image-rendering:pixelated'; canvas.after(this.over); this.g = this.over.getContext('2d');
    const tick = canvasOf(8, 1); tick.fillStyle = '#d2d2d2'; tick.fillRect(0, 0, 8, 1); tick.fillStyle = '#fff'; tick.fillRect(0, 0, 2, 1); this.tick = tick.canvas;
  }
  // Sizes the picture and backs the camera off until the pitch fits between the HUD bars.
  fit(turned, top, bottom, mobile = false, side = 0) {
    const cw = this.canvas.clientWidth, ch = this.canvas.clientHeight; if (!cw || !ch) return; const dpr = devicePixelRatio || 1, pr = mobile ? Math.min(dpr, 2) : 1, key = [cw, ch, pr, turned, top, bottom, mobile, side].join(); if (key === this.key) return; this.key = key; rot = turned ? 1 : 0; this.mobile = mobile;
    const chunk = 1; W = Math.ceil(cw / chunk); H = Math.ceil(ch / chunk); this.r.setPixelRatio(pr); this.r.setSize(W, H, false); this.over.width = W; this.over.height = H; this.over.style.width = cw + 'px'; this.over.style.height = ch + 'px';
    const free = Math.max(80, ch - top - bottom), pad = mobile ? 6 : 20, padX = mobile ? Math.max(6, side) * 2 : 20, zCap = mobile ? 14 : 40, rise = mobile ? 56 * Math.PI / 180 : RISE;
    const pts = []; for (const s of [-1, 1]) for (const t of [-1, 1]) pts.push([s * (AX + DEEP + 10), t * GOAL_W, 0], [s * (AX + DEEP), t * GOAL_W, GOAL_H * .8], [s * (AX + 14), t * (AY + 14), 0], [s * (AX + 14), t * (AY + 14), zCap], [s * AX, t * GOAL_W, GOAL_H + 8]);
    cam.aspect = cw / ch; cam.clearViewOffset(); const span = d => { const u = Math.cos(rise) * d; cam.position.set(rot ? -u : 0, Math.sin(rise) * d, rot ? 0 : u); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); let x = 0, lo = 9, hi = -9; for (const [a, b, z] of pts) { V.set(a, z, b).project(cam); x = Math.max(x, Math.abs(V.x)); lo = Math.min(lo, V.y); hi = Math.max(hi, V.y); } return { x, lo, hi }; };
    let a = 300, b = 6000; for (let i = 0; i < 30; i++) { const d = (a + b) / 2, s = span(d); if (s.x * cw > cw - padX || (s.hi - s.lo) / 2 * ch > free - pad) a = d; else b = d; }
    const s = span(b), mid = (1 - (s.lo + s.hi) / 2) / 2 * ch; cam.far = b + 1500; cam.near = Math.max(20, b - 900); cam.setViewOffset(cw, ch, 0, mid - (top + free / 2), cw, ch); cam.updateProjectionMatrix();
    this.scale = Math.hypot(...[0, 1].map(i => P(50, 0)[i] - P(-50, 0)[i])) / 100 * chunk; this.sun.position.set(...(rot ? [-330, 560, -260] : [-260, 560, 330]));
    if (this.crowdRot !== rot) { this.crowdRot = rot; if (this.crowd) { this.root.remove(this.crowd); this.crowd.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); }); } this.crowd = stands(); this.root.add(this.crowd); }
  }
  // Pointer to pitch, at a given height above the turf.
  world(e, up = 0) { const r = this.canvas.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }, cam); const { origin: o, direction: d } = ray.ray, t = (up - o.y) / d.y; return [o.x + d.x * t, o.z + d.z * t]; }

  // Turf wear. wipe() mows it for a new match; heal() fades old tracks a little.
  wipe() { this.ground.putImageData(this.img, 0, 0); this.map.needsUpdate = true; }
  heal(a = .1) { this.ground.globalAlpha = a; this.ground.drawImage(this.clean.canvas, 0, 0); this.ground.globalAlpha = 1; this.map.needsUpdate = true; }
  mark(x, y, s, c = '#3a3322', a = .3) { const g = this.ground; g.globalAlpha = a; g.fillStyle = c; g.fillRect(Math.round(x + GX - s / 2), Math.round(y + GY - s / 2), s, s); g.globalAlpha = 1; this.map.needsUpdate = true; }

  setBall(kind) { if (this.skins[kind]) this.ballKind = kind; }
  // Fresh, undamaged cars: kinds is [team 0, team 1], clubs has their colours.
  cast(kinds, clubs) { this.cars.forEach(g => g.userData.own?.dispose()); this.actors.clear(); this.cars = Array.from({ length: 8 }, (_, i) => { const k = kinds[i >> 2], g = makeCar(k, clubs[k].c, clubs[k].d); g.visible = false; this.actors.add(g); return g; }); }
  dent(i, b, yaw, x, y, hit) { const dx = x - b.x, dy = y - b.y, c = Math.cos(yaw), s = Math.sin(yaw); dentCar(this.cars[i], dx * c + dy * s, dy * c - dx * s, hit); }
  squeeze(a, hit) { this.squash.a = a; this.squash.v = Math.min(8, this.squash.v + hit / 70); }
  sync(m, looks, shown, T, o) {
    const { dt, clock, calm, pops, boxAge } = o; this.ball.visible = !!m; this.crate.visible = !!m?.box; this.actors.visible = !!m;
    this.goals.forEach((g, i) => { const own = m && m.home[1] === (i ? 1 : -1) ? 1 : m ? 0 : i, swapped = m && m.home[0] === 1; g.userData.floor.material.color.set(T(own).c); g.userData.floor.material.opacity = swapped ? .8 : .4; g.userData.tag.material.color.set(T(own).c); });
    const pad = padOf(m?.fx.bumpers), key = Object.values(pad).join(); if (key !== this.padKey) { this.padKey = key; this.pads.forEach(p => this.root.remove(p)); this.pads = CORNERS.map(([x, y]) => { const g = makeBumper(m?.fx.bumpers), d = pad.face * HALF; g.position.set(x * (AX - ROUND + d), 0, y * (AY - ROUND + d)); g.rotation.y = -Math.atan2(-y, -x); this.root.add(g); return g; }); }
    this.pads.forEach((g, i) => updateBumper(g, calm ? 9 : clock - (pops[CORNERS[i]] ?? -9)));
    this.bodies = m ? [...m.bobbles.slice(0, shown), m.ball] : []; if (!m) { this.pieces.forEach(p => this.root.remove(p.g)); this.pieces = []; return; }
    m.bobbles.forEach((b, i) => { const g = this.cars[i], l = looks[i]; if (!g) return; g.visible = i < shown; g.position.set(b.x, b.z, b.y); g.rotation.y = -l.yaw; g.scale.setScalar(b.r / 17.5); updateCar(g, l, dt); });
    const b = m.ball, beach = !!m.fx.beach, q = this.squash; for (let n = 3, h = Math.min(dt, .05) / 3; n--;) { q.v += (-520 * q.k - 12 * q.v) * h; q.k += q.v * h; }
    const flat = 1 - Math.min(.32, Math.max(-.22, q.k * .28)), wide = 1 / Math.sqrt(flat);
    this.holder.position.set(b.x, b.z + b.r, b.y); this.holder.rotation.y = -q.a; this.holder.scale.set(b.r * flat, b.r * wide, b.r * wide);
    this.ball.quaternion.setFromAxisAngle(V.set(0, 1, 0), q.a).multiply(this.turn);
    const skin = beach ? this.skins.beach : this.skins[this.ballKind] || this.skins.classic;
    if (this.ball.material.map !== skin) this.ball.material.map = skin;
    if (m.box) { this.crate.position.x = m.box.x; this.crate.position.z = m.box.y; updateCrate(this.crate, boxAge, calm ? 0 : clock); }
    this.pieces = this.pieces.filter(p => m.fields.some(f => f.kind === p.kind && f.x === p.x && f.y === p.y && f.a === p.a) || (this.root.remove(p.g), false));
    for (const f of m.fields) { let p = this.pieces.find(p => f.kind === p.kind && f.x === p.x && f.y === p.y && f.a === p.a); if (!p) { p = { ...f, g: makePiece(f.kind) }; p.g.position.set(f.x, 0, f.y); p.g.rotation.y = -f.a; this.root.add(p.g); this.pieces.push(p); } updatePiece(p.g, calm ? 0 : clock); }
  }
  // Rolls the ball picture by a distance on the pitch, plus side-spin about its upright axis.
  roll(dx, dy, twist = 0) { const l = Math.hypot(dx, dy), q = new THREE.Quaternion(); if (l > .0001) { q.setFromAxisAngle(V.set(dy / l, 0, -dx / l), l / Math.max(1, this.holder.scale.y)); this.turn.premultiply(q); } if (twist) { q.setFromAxisAngle(V.set(0, 1, 0), -twist); this.turn.premultiply(q); } }
  // The see-through piece under the pointer while placing a power-up. Null hides it.
  preview(kind, x, y, a, ok) { for (const [k, g] of Object.entries(this.previews)) g.visible = k === kind; if (!kind) return; let g = this.previews[kind]; if (!g) { g = this.previews[kind] = makePiece(kind); this.root.add(g); } g.visible = true; g.position.set(x, 0, y); g.rotation.y = -a; fade(g, ok ? .8 : .3); }

  // Drawn afresh every frame, on the turf: begin(), then any number of ring() and arrow().
  begin() { for (const k in this.pool) { this.used[k] = 0; for (const d of this.pool[k]) d.visible = false; } this.g.clearRect(0, 0, W, H); }
  take(k, make) { const d = this.pool[k][this.used[k]++] ?? (() => { const d = make(); this.pool[k].push(d); this.decals.add(d); return d; })(); d.visible = true; return d; }
  ring(x, y, r, c, w = 2, dash = 0, a = 1) { const d = this.take('ring', () => decal(FLAT)); d.geometry = ringGeo(Math.min(1, Math.round(w / r * 40) / 40 || .025), dash); d.position.set(x, .6, y); d.scale.set(r, 1, r); d.material.color.set(c); d.material.opacity = a; }
  // From `from` to `to` units out from (x, y) along the angle.
  arrow(x, y, ang, from, to, c, clock = 0) {
    const d = this.take('arrow', () => { const g = new THREE.Group(), t = texture(this.tick); t.wrapS = THREE.RepeatWrapping; g.add(decal(FLAT, { color: INK }), decal(HEAD, { color: INK }), decal(FLAT, { map: t }), decal(HEAD)); g.children.forEach((q, i) => { q.renderOrder = i < 2 ? -.6 : -.5; q.position.y = i < 2 ? .8 : 1; }); return g; });
    const k = this.mobile ? 1.25 : 1, [bs, bh, s, h] = d.children, neck = Math.max(from + 2, to - 15 * k), len = neck - from; d.position.set(x, 0, y); d.rotation.y = -ang; s.position.x = from; s.scale.set(len + 1, 1, 9 * k); bs.position.x = from - 2; bs.scale.set(len + 3, 1, 13 * k); h.position.x = neck; h.scale.set(16 * k, 1, 25 * k); bh.position.x = neck - 2; bh.scale.set(22 * k, 1, 34 * k);
    s.material.color.set(c); h.material.color.set(c); s.material.map.repeat.x = len / 16; s.material.map.offset.x = -clock * 2.2 % 1;
  }
  // A pointer floating over a car, drawn on the overlay so nothing hides it.
  pin(x, y, z, c) {
    const [px, py] = P(x, y, z), [ax] = P(x - 9, y, z), [bx, by] = P(x + 9, y, z), s = Math.max(6, Math.hypot(bx - ax, by - P(x - 9, y, z)[1]) / 2), g = this.g;
    g.beginPath(); g.moveTo(px - s, py - s); g.lineTo(px + s, py - s); g.lineTo(px, py + s * .7); g.closePath(); g.lineJoin = 'round'; g.lineWidth = Math.max(3, s * .5); g.strokeStyle = INK; g.stroke(); g.fillStyle = c; g.fill();
  }
  bits(list) { const d = this.dust, c = this.tmp ??= new THREE.Color(); d.count = Math.min(MAX_BITS, list.length); for (let i = 0; i < d.count; i++) { const b = list[i], s = (b.s || 3) * Math.min(1, b.t * 4); Z.makeRotationY(b.t * 6).scale(V.set(s, s, s)).setPosition(b.x, Math.max(0, b.z) + s / 2, b.y); d.setMatrixAt(i, Z); d.setColorAt(i, c.set(b.c)); } d.instanceMatrix.needsUpdate = true; if (d.instanceColor) d.instanceColor.needsUpdate = true; }

  draw({ shake = 0, flash = 0, spots, clock, hype, dt = 0 }) {
    const j = () => (Math.random() * 2 - 1) * shake; this.root.position.set(j(), 0, j()); this.sky.intensity = 1.35 + flash * 5;
    this.spots.forEach((l, i) => { const [x, y] = spots[i]; l.position.set(x * 1.6, 420, y * 1.8); l.target.position.set(x, 0, y); });
    for (const n of this.nets) n.step(dt, this.bodies);
    if (this.crowd && (this.beat ^= 1)) { const { seats, bodies, heads, signs } = this.crowd, A = bodies.instanceMatrix.array, B = heads.instanceMatrix.array; seats.forEach((s, i) => { const up = s.h * 7 % 1 < .1 + hype * .9 ? Math.max(0, Math.sin(clock * (4 + s.h * 6) + s.h * 40)) * (1 + hype * 5) : 0; A[i * 16 + 13] = s.y + 5.5 + up; B[i * 16 + 13] = s.y + 13.5 + up; }); bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
      for (const { q, y, h } of signs) q.position.y = y + Math.sin(clock * (2 + h + hype * 9) + h * 20) * (1 + hype * 5); }
    this.r.render(this.scene, cam);
  }
}
