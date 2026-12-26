// Pitch items, the supply crate, and the corner bumpers. Sizes come from the rules so looks match hitboxes.
import { ROUND, PIECE, padOf } from './rules.js';
import { THREE, bake, solid, box, drum, PAINT } from './toon.js';

const C = { steel: '#87939a', dark: '#3c444f', brass: '#cfa34a', dull: '#8a6a30', red: '#b8483a', cream: '#efe8d5', wood: '#a8743c', pale: '#c08a4c', deep: '#5e3c22', black: '#14181c' };
const TAU = Math.PI * 2, QUARTER = Math.PI / 2;

// An outline of [x, y] points pushed out by h along +Z.
const slab = (pts, h) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: h, bevelEnabled: false });
// The same, lying down: the points become (x, -z) and h goes up.
const flat = (pts, h) => slab(pts, h).rotateX(-QUARTER);
// A chevron centred on the origin, pointing along +X: arm reach w, bar thickness t, tip depth d.
const chevron = (w, t, d) => [[0, -w], [t, -w], [t + d, 0], [t, w], [0, w], [d, 0]].map(([x, y]) => [x - (t + d) / 2, y]);
const BOLT = [[4, 8], [-6.5, -1.2], [-.8, -1.2], [-4, -8], [6.5, 1.8], [.8, 1.8]];

const cache = {};
const once = (key, make) => cache[key] ??= make();
// Outlined main shapes, then flat details without ink.
const model = (key, make) => { const [main, trim] = once(key, () => make().map(bake)), g = new THREE.Group(); g.add(solid(main, PAINT, 1.2), solid(trim, PAINT, 0)); return g; };

const GLOW = new THREE.MeshBasicMaterial({ color: '#ffc83d' });
const BLOBS = [[15, 9, 5.4], [-14, 11, 6.2], [-8, -15, 4.8], [13, -11, 4], [1, 2, 3.4]]; // x, z, radius
// A wobbly puddle edge, r wide at its widest.
const puddle = r => Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU, k = r * (.91 + .055 * Math.sin(a * 3 + 1) + .035 * Math.sin(a * 5 + 2)); return [Math.cos(a) * k, Math.sin(a) * k]; });

const build = {
  boost() {
    const { r } = PIECE.boost, bolts = Array.from({ length: 6 }, (_, i) => ({ geo: drum(1.9, 1, 6), color: C.cream, at: [Math.cos(i / 6 * TAU) * (r - 2.3), 1.7, Math.sin(i / 6 * TAU) * (r - 2.3)] }));
    return [
      [{ geo: drum(r, 1.4, 24), color: C.steel, at: [0, .7, 0] }],
      [{ geo: drum(r - 4.6, 1, 24), color: C.dark, at: [0, 1.3, 0] }, ...bolts,
        ...[-11, 0, 11].map(x => ({ geo: flat(chevron(9, 5, 7), .8), color: C.dull, at: [x, 1.4, 0] }))],
    ];
  },
  goo() {
    const { r } = PIECE.goo;
    return [
      [{ geo: flat(puddle(r), 1.4), color: '#3f5a22' }],
      [{ geo: flat(puddle(r * .85), 2), color: '#6d8f35' },
        { geo: flat(puddle(7), 2.5), color: '#a3bf55', at: [-6, 0, -5], scale: [1.5, 1, .7] }, { geo: flat(puddle(4), 2.5), color: '#a3bf55', at: [7, 0, 11], scale: [1.5, 1, .7] }],
    ];
  },
  ramp() {
    const { hx, hy, h } = PIECE.ramp, top = h - 1.6, tilt = Math.atan2(top, hx * 2), long = Math.hypot(top, hx * 2);
    const up = s => [Math.cos(tilt) * s, top / 2 + Math.sin(tilt) * s, 0], cheek = slab([[-hx, 0], [hx, 0], [hx, h], [-hx, 1.6]], 3);
    return [
      [{ geo: slab([[-hx, 0], [hx, 0], [hx, top]], hy * 2 - 6), color: C.steel, at: [0, 0, 3 - hy] },
        { geo: cheek, color: C.dark, at: [0, 0, -hy] }, { geo: cheek, color: C.dark, at: [0, 0, hy - 3] }],
      [{ geo: box(long - 5, .8, hy * 2 - 10), color: C.cream, at: up(0), rot: [0, 0, tilt] },
        ...[-.6, 0, .6].map(n => n * hx).map(s => ({ geo: flat(chevron(hy - 5, 8, 9), .9), color: C.red, at: up(s), rot: [0, 0, tilt] })),
        { geo: box(1, h * .5, hy * 1.4), color: C.dark, at: [hx, h * .45, 0] }],
    ];
  },
  block() {
    const { hx, hy, h } = PIECE.block, row = (h - 5) / 3, wide = hy * 2 / 3;
    return [
      [{ geo: box(hx * 2 - 1.4, h - 3, hy * 2 - 1.4), color: C.deep, at: [0, (h - 3) / 2, 0] },
        ...[0, 1, 2].map(i => ({ geo: box(hx * 2, row, hy * 2), color: i % 2 ? C.pale : C.wood, at: [0, row / 2 + i * (row + 1), 0] })),
        ...[-1, 0, 1].map(i => ({ geo: box(hx * 2, 2, wide - 1), color: i ? C.wood : C.pale, at: [0, h - 2, i * wide] })),
        ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => ({ geo: box(6, h - .6, 6), color: C.dark, at: [x * (hx - 2.7), (h - .6) / 2, z * (hy - 2.7)] }))],
      [-1, 1].map(s => ({ geo: box(Math.hypot(hx, hy) * 2 - 8, 1.4, 5), color: C.steel, at: [0, h - .7 + s * .2, 0], rot: [0, s * Math.atan2(hy, hx), 0] })),
    ];
  },
  crate() {
    const e = 11.2, w = 4.2, bars = [];
    for (const a of [-e, e]) for (const b of [-e, e]) bars.push({ geo: box(w, 25, w), at: [a, 12.5, b] }, { geo: box(e * 2, w, w), at: [0, 12.5 + a * .93, b] }, { geo: box(w, w, e * 2), at: [b, 12.5 + a * .93, 0] });
    return [
      [{ geo: box(24.4, 23.6, 24.4), color: '#7a4c28', at: [0, 12.2, 0] }, ...bars.map(b => ({ ...b, color: C.brass }))],
      [{ geo: flat(BOLT, 1.4), color: C.cream, at: [0, 23.8, 0], scale: [1.1, 1, 1.1] },
        ...[0, 1, 2, 3].map(k => ({ geo: slab(BOLT, 1.2), color: C.cream, at: [Math.sin(k * QUARTER) * 12, 12.5, Math.cos(k * QUARTER) * 12], rot: [0, k * QUARTER, 0], scale: [1, .95, 1] }))],
    ];
  },
};

// Built on y = 0, centred on the origin, pointing along +X.
export function makePiece(kind) {
  const g = model(kind, build[kind]); g.userData.kind = kind;
  if (kind === 'boost') g.userData.glow = [-11, 0, 11].map(x => { const m = solid(once('glow', () => flat(chevron(9, 5, 7), .8)), GLOW, 0); m.castShadow = m.receiveShadow = false; m.position.set(x, 1.7, 0); g.add(m); return m; });
  if (kind === 'goo') g.userData.blobs = BLOBS.map(([x, z, r]) => { const m = solid(once('blob', () => bake([{ geo: new THREE.SphereGeometry(1, 10, 5, 0, TAU, 0, QUARTER), color: '#84a83f' }])), PAINT, 1); m.position.set(x, 1.6, z); m.scale.set(r, r * .7, r); g.add(m); return m; });
  return g;
}
// `now` is 0 for reduced motion: every chevron lit, every blob at mid size.
export function updatePiece(g, now) {
  const { glow, blobs } = g.userData;
  glow?.forEach((m, i) => { m.visible = !now || Math.floor(now * 6) % 4 === i; });
  blobs?.forEach((m, i) => { const r = BLOBS[i][2], s = now ? .5 + .5 * Math.sin(now * (1.3 + i * .23) + i * 2.1) : .6; m.scale.set(r * (.7 + s * .3), r * (.2 + s * .6), r * (.7 + s * .3)); });
}

export const makeCrate = () => model('crate', build.crate);
// The stage sets x and z only. Age is in seconds since the crate appeared: drop, squash, then bob.
export function updateCrate(g, age, now) {
  const d = Math.max(0, 1 - age / .45), s = Math.max(0, age - .45), dent = Math.exp(-s * 9) * Math.sin(s * 22) * .3;
  g.position.y = d * d * 260 + Math.min(1, s / .4) * (3 + Math.sin(now * 3) * 2);
  g.scale.set(1 + dent / 2, 1 - dent, 1 + dent / 2); g.rotation.y = Math.sin(now * .9) * .35; // sways, so the bolt stays readable
}

// Origin is the ground under the middle of the hitting face, +X points into the pitch, and the body runs back along -X by ROUND - face.
function bumperParts(p) {
  const back = ROUND - p.face, end = -Math.max(14, back * .62), R = ROUND - 1;
  // An upright oval disc from x0 to x1; radii are shares of the full width and height.
  const disc = (color, x0, x1, r, r2 = r) => ({ geo: drum(r, 1, 24, r2), color, at: [(x0 + x1) / 2, p.h / 2, 0], rot: [0, 0, -QUARTER], scale: [p.h / 2, x1 - x0, p.half] });
  // The foot follows the rounded corner wall.
  const reach = Math.asin(Math.min(.95, p.half * .94 / R)), foot = Array.from({ length: 9 }, (_, i) => { const a = (i / 4 - 1) * reach; return [p.face - Math.cos(a) * R, Math.sin(a) * R]; });
  const side = Math.sin(reach) * R;
  return {
    body: bake([{ geo: flat([[-7.5, -side], ...foot, [-7.5, side]], 7), color: C.dark },
      disc(C.steel, -11, -7, .95), disc(C.wood, end, -10.5, .62, .92), disc(C.dark, (end - 10.5) / 2 - 2, (end - 10.5) / 2 + 2, .87), disc(C.dark, end - 1.5, end + .5, .52),
      { geo: box(back * .35, p.h * .4, p.half * .5), color: C.deep, at: [-back * .77, p.h * .3, 0] }]),
    pad: bake([disc(C.red, -6, -1.8, 1), disc(C.black, -13, -5, .5)]),
    rings: bake([disc(C.cream, -3, -1.2, .78), disc(C.red, -3, -.6, .54), disc(C.brass, -3, 0, .28)]),
  };
}
let last = {}; // all four corners share one build; the debug sliders replace it
export function makeBumper(big) {
  const p = padOf(big), key = [p.half, p.face, p.h].join(); if (last.key !== key) last = { key, ...bumperParts(p) };
  const g = new THREE.Group(), pop = new THREE.Group(); pop.add(solid(last.pad), solid(last.rings, PAINT, 0)); g.add(solid(last.body), pop); g.userData.pop = pop; return g;
}
// The target springs out, swings back a touch too far, and settles within half a second.
export function updateBumper(g, age) { g.userData.pop.position.x = age > 0 && age < .5 ? Math.min(1, age / .03) * (1 - age / .5) ** 3 * Math.cos(age * 20) * 9.5 : 0; }
