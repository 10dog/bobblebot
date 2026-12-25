// The five car clubs: 3D models, cosmetic juice, wear, and thumbnails. Looks only; never touches the rules.
import { THREE, PAINT, toon, bake, solid, box, drum, fade, snapshot, refine } from './toon.js';

export const CLUBS = {
  beetle: { name: 'Beetle', club: 'Duckpond Beetles', note: 'Slow Sundays, fast corners', c: '#73b3c4', d: '#24405c' },
  hatch: { name: 'Hatch', club: 'Ringroad Hatches', note: 'Loud exhaust, quiet cul-de-sac', c: '#c94f3b', d: '#5e2230' },
  van: { name: 'Van', club: 'Tradesmen Utd', note: 'Back by four, love', c: '#dfa63c', d: '#7a4a22' },
  pickup: { name: 'Pickup', club: 'Farm Track FC', note: 'Mud is a team colour', c: '#c3cf86', d: '#34522c' },
  estate: { name: 'Estate', club: 'Boot Sale Rovers', note: 'Room for the dog and the cup', c: '#b0689a', d: '#432648' },
};

const PI = Math.PI, CREAM = '#efe8d5', BLACK = '#1f2129', TYRE = '#1b1d24', PALE = '#b4cbd6', GLASS = '#4c6172', LAMP = '#ffe7a0', RED = '#d4382b', CHROME = '#c9c4b4', MUD = '#5d4b33', WOOD = '#a8743f';
const MID = 7, REST = 4, WHEEL = 4, AXLE = 9; // heights of the tumble and suspension pivots, wheel radius, and axle offset

// --- Model parts: { geo, color, at, rot, scale, ink } where ink scales that part's outline (0 = painted-on detail) ---
const part = (geo, color, at, ink = 0, rot, scale) => ({ geo, color, at, ink, rot, scale });
const twin = (geo, color, [x, y, z], ink, rot) => [-1, 1].map(s => part(geo, color, [x, y, s * z], ink, rot));
const blob = (color, at, scale, ink = 1, a = [0, 2 * PI, 0, PI], n = 14) => part(new THREE.SphereGeometry(1, n, 8, ...a), color, at, ink, undefined, scale);
function mould(parts) {
  const g = bake(parts), h = g.attributes.hull.array; let i = 0;
  for (const { geo, ink = 0 } of parts) for (let n = (geo.index || geo.attributes.position).count * 3; n--;) h[i++] *= ink;
  return g;
}
// A side view [x, y] pulled out to width w. The sides lean in by a share k between heights y0 and y1.
function side(pts, w, k = 0, y0 = 0, y1 = 1) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2), p = g.attributes.position;
  if (k) { for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 - k * Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0))))); g.computeVertexNormals(); }
  return g;
}
// A thin sheet lying along the slope between two side-view points, given rear to front (or top to bottom if upright).
function pane([ax, ay], [bx, by], w, color) { const l = Math.hypot(bx - ax, by - ay); return part(box(l * .76, .7, w), color, [(ax + bx) / 2, (ay + by) / 2, 0], 0, [0, 0, Math.atan2(by - ay, bx - ax)]); }
// Painted cabin with windows. x: rear base, rear top, front top, front base; each side window is given the same way.
function cabin(color, [a, b, c, d], y0, y1, w, k, wins, rear = true) {
  const p = [part(side([[a, y0], [d, y0], [c, y1], [b, y1]], w, k, y0, y1), color, [0, 0, 0], 1), pane([c, y1], [d, y0], w * (1 - k) - .8, PALE)];
  if (rear) p.push(pane([a, y0], [b, y1], w * (1 - k) - 1.6, GLASS));
  for (const [e, f, g, h] of wins) p.push(part(side([[e, y0 + .8], [h, y0 + .8], [g, y1 - 1.6], [f, y1 - 1.6]], w + .6, k, y0, y1), GLASS, [0, 0, 0]));
  return p;
}
const lower = (color, pts, w) => part(side(pts, w), color, [0, 0, 0], 1);
// Shared by all cars: lamps, grille, exhaust, underside, and a season of mud and scrapes.
const kit = (hy, ty, half = 8) => [
  ...twin(box(2, 3, 3.6), LAMP, [13.6, hy, 5.4], .5), ...twin(box(1.6, 3, 3), RED, [-13.8, ty, 6], .5), part(box(.8, 2, 6), BLACK, [14.1, hy - .5, 0]), ...gear(half)];
const gear = half => [
  part(drum(1.1, 3, 8), '#777a7c', [-15, 3.3, 4.6], .5, [0, 0, PI / 2]), part(box(25, 3, 11), BLACK, [0, 4, 0]),
  ...twin(box(5.5, 1.5, .5), MUD, [1.5, 3.9, half]), ...twin(box(2.6, 2.6, .5), MUD, [-3.6, 4.4, half]), part(box(3, .8, .5), '#8d8878', [3, 6.7, half]), part(box(1.6, .7, .5), '#8d8878', [-2.4, 7.4, -half])];

// Each gives the body parts plus its bonnet: hinge point, front edge, width, and paint.
const MODELS = {
  beetle: (c, d) => ({ lid: [[6.4, 12.7], [13, 10], 9], round: true, parts: [
    blob(c, [0, 7.5, 0], [14.6, 6.4, 6.8]), blob(GLASS, [-1.6, 11, 0], [9.6, 8, 6.7]), blob(c, [-1.6, 11, 0], [10, 8.5, 7], 1, [0, 2 * PI, 0, 1]),
    blob(PALE, [-1.6, 11, 0], [9.9, 8.2, 6.9], 0, [PI - .85, 1.7, 1, .55], 6), blob(PALE, [-1.6, 11, 0], [9.9, 8.2, 6.9], 0, [-.5, 1, 1, .4], 4),
    ...[-9, 9].flatMap(x => [-1, 1].map(s => blob(d, [x, 6.8, s * 6.4], [5.3, 4, 3]))), ...twin(box(9, 1.2, 2), d, [0, 3.8, 7.2], .5),
    ...[-1, 1].flatMap(s => [blob(LAMP, [13, 9, s * 5.8], [2.1, 2.1, 2.1], .6), blob(RED, [-13.4, 8.4, s * 5.8], [1.5, 1.7, 1.5], .5)]),
    part(drum(3.8, 1.8, 14), CREAM, [-1.6, 18.9, 0]), part(drum(2.3, 2, 12), d, [-1.6, 19.1, 0]), part(box(4, .8, 1.6), CREAM, [-9, 15.4, 0], 0, [0, 0, .75]), ...gear(8.1)] }),
  hatch: (c, d) => ({ lid: [[6.6, 10.3], [14, 8.7], 12.5, [3, 1.4]], bumper: BLACK, parts: [
    lower(c, [[-13.8, 3], [13.8, 3], [14.2, 8.6], [6, 10.4], [-14, 10.4]], 16), ...cabin(c, [-14, -12.2, 1.6, 6.6], 10.2, 18, 15.4, .15, [[-11.8, -10.8, -5, -5], [-3.8, -3.8, .7, 4.2]]),
    part(box(27, 1.8, 16.5), BLACK, [0, 6, 0]), part(box(27, .8, 16.6), CREAM, [0, 7.6, 0]), part(box(13.4, .5, 3), CREAM, [-5.3, 18, 3]), part(box(13.4, .5, 1.4), d, [-5.3, 18, .5]),
    part(box(2.6, 1.2, 13), BLACK, [-12.8, 18.2, 0], .7), ...kit(7.8, 9)] }),
  van: (c, d) => ({ lid: [[11, 11], [14.3, 9.5], 12], parts: [
    part(side([[-14, 3.5], [6.6, 3.5], [6.6, 20], [-14, 20]], 16, .06, 3.5, 20), c, [0, 0, 0], 1), lower(c, [[5, 3], [14, 3], [14.2, 9.5], [11, 11], [5, 11]], 15.8), ...cabin(c, [4, 4, 7.8, 11.2], 10.8, 19, 15.2, .08, [[7, 7, 7.7, 9.8]], false),
    part(box(20.2, 3.4, 16.4), d, [-3.7, 5.6, 0]), part(drum(3.5, 16.3, 14), CREAM, [-4, 13.4, 0], 0, [PI / 2, 0, 0]), part(drum(2, 16.6, 12), d, [-4, 13.4, 0], 0, [PI / 2, 0, 0]), ...twin(box(.6, 4, 4.6), GLASS, [-14, 15, 3.4], 0),
    part(box(20, .5, 3.2), CREAM, [-3.8, 20, -4]), ...[-11, -4, 3].map(x => part(box(1.1, 1, 13.4), BLACK, [x, 20.7, 0], .4)), ...[.6, 4.8].map(z => part(box(18, 1, 1), WOOD, [-4, 21.6, z], .5)), ...[-11, -7.5, -4, -.5, 3].map(x => part(box(.9, .7, 4), WOOD, [x, 21.6, 2.7])), ...kit(8, 7.6)] }),
  pickup: (c, d) => ({ lid: [[9, 10.5], [14, 9.1], 12.5], parts: [
    lower(c, [[-14, 3.5], [13.8, 3.5], [14.2, 9], [9, 10.6], [-3, 10.6], [-3, 6.4], [-14, 6.4]], 16), ...cabin(c, [-3, -2.6, 4.6, 9], 10.4, 18.6, 15.2, .13, [[-1.4, -1.2, 3.6, 6.6]]),
    ...twin(box(10.6, 4.6, 1.5), c, [-8.3, 8.4, 7.2], 1), part(box(1.4, 4.6, 15.8), d, [-13.5, 8.4, 0], 1), part(box(10.4, .5, 12.9), '#4a4238', [-8, 6.5, 0]), ...twin(box(7.4, 2.4, 2.2), d, [-9, 7.5, 5.4]),
    part(box(6.5, 5.4, 6.8), '#dcb75c', [-9.2, 9.2, -2.4], .8), ...[-10.8, -7.6].map(x => part(box(.7, 5.6, 7), '#8a6a35', [x, 9.2, -2.4])), part(box(4.4, 3.2, 3.6), '#8f3a32', [-9, 8.3, 3.8], .6), part(box(2, .8, .8), CHROME, [-9, 10.2, 3.8]),
    ...twin(box(1.4, 9.6, 1.4), BLACK, [-4.4, 14.2, 6], .5), part(box(1.5, 1.5, 13.4), BLACK, [-4.4, 19.2, 0], .5), part(box(2.2, .5, 13.2), CREAM, [2.6, 18.6, 0]), part(box(1.6, .5, 13.2), d, [.4, 18.6, 0]), ...twin(box(27, 1.3, .5), CREAM, [0, 7.7, 8]), ...kit(8.2, 8)] }),
  estate: (c, d) => ({ lid: [[7.6, 9.7], [14.1, 8.3], 12.5], parts: [
    lower(c, [[-14.2, 3], [14, 3], [14.4, 8.2], [7, 9.8], [-14.4, 9.8]], 15.8), ...cabin(c, [-14.4, -13.2, 2.6, 7.6], 9.6, 16.8, 15.2, .13, [[-13, -12.4, -8, -8], [-6.8, -6.8, -2.4, -2.4], [-1.2, -1.2, 1.7, 5]]),
    ...twin(box(23, 3.2, .5), WOOD, [-2.4, 7, 7.9]), ...twin(box(23.6, .8, .6), CREAM, [-2.4, 9, 7.9]), ...twin(box(14.5, 1.2, 1), BLACK, [-5.4, 17.7, 5.4], .5),
    ...twin(box(15.4, .5, 1.3), CREAM, [-5.3, 16.8, 1.5]), part(box(15.4, .5, 1.7), d, [-5.3, 16.8, 0]), part(box(4.6, 2.4, 7), '#7d5232', [-9.6, 18.2, 0], .7), part(box(4.8, 2.6, 1), CREAM, [-9.6, 18.2, 0]), ...kit(7.5, 8)] }),
};

const CAP = [part(drum(2.2, 1, 10), CREAM, [0, 0, 0]), part(box(3.6, 1.2, 1.1), BLACK, [0, 0, 0])];
const wheel = capped => mould([part(drum(WHEEL, 3.5, 12), TYRE, [0, 0, 0], 0, [PI / 2, 0, 0]), ...(capped ? [part(drum(2.2, 3.9, 10), CREAM, [0, 0, 0], 0, [PI / 2, 0, 0]), part(box(3.6, 1.1, 4.1), BLACK, [0, 0, 0])] : [part(drum(1.5, 3.7, 8), '#55585c', [0, 0, 0], 0, [PI / 2, 0, 0]), part(box(2.4, .8, 3.9), BLACK, [0, 0, 0])])]);
let shared = null; const cache = {};
const common = () => shared ??= { wheel: wheel(true), bare: wheel(false), cap: mould(CAP), puff: new THREE.IcosahedronGeometry(1, 1), smoke: toon('#a9a69c') };
// Geometry is built once per club and colour; team-mates share it.
const shapes = (kind, c, d) => cache[kind + c + d] ??= (() => {
  const { parts, lid: [[x, y], [fx, fy], w, stripes], bumper = CHROME, round } = MODELS[kind](c, d), l = Math.hypot(fx - x, fy - y);
  const lid = round ? [blob(c, [l / 2, -.3, 0], [l / 2, 1.5, w / 2], .5), part(box(l * .75, .8, 1.6), CREAM, [l / 2, .9, 0])] : [part(box(l, .9, w), c, [l / 2, .3, 0], .5), ...(stripes ? [part(box(l, .5, stripes[0]), CREAM, [l / 2, .7, 3]), part(box(l, .5, stripes[1]), d, [l / 2, .7, .5])] : [])];
  return { body: mould(parts), lid: mould(lid), at: [x, y], slope: Math.atan2(fy - y, fx - x), bumper: mould([part(box(2, 2.4, 14.6), bumper, [0, 0, 7.3], 1), part(box(2.2, 1, 3), bumper === BLACK ? CREAM : BLACK, [0, 0, 7.3])]) };
})();

// Built facing +X, wheels on y = 0, centred on the origin, inside a radius of 17.5.
// group > pivot (whole-car rock and tumble) > wheels and body (squat, rumble) > bumpers and bonnet.
export function makeCar(kind, color, dark) {
  const g = new THREE.Group(), pivot = new THREE.Group(), body = new THREE.Group(), G = shapes(kind, color, dark), K = common();
  pivot.position.y = MID; body.position.y = REST - MID; g.add(pivot); pivot.add(body);
  const add = (geo, t, x, y, z) => { const m = solid(geo, PAINT, t); m.position.set(x, y - REST, z); body.add(m); return m; };
  const shell = add(G.body, 1.2, 0, 0, 0);
  const front = add(G.bumper, .9, 14.8, 4.6, -7.3), rear = add(G.bumper, .9, -14.8, 4.6, -7.3), lid = add(G.lid, 1, ...G.at, 0); lid.rotation.z = G.slope;
  const wheels = [-AXLE, AXLE].flatMap(x => [-7.3, 7.3].map(z => { const m = solid(K.wheel, PAINT, 0); m.rotation.order = 'YXZ'; m.position.set(x, WHEEL - MID, z); pivot.add(m); return m; }));
  g.userData = { shapes: G, shell, sq: 0, sv: 0, sx: 0, sz: 0, steer: 0, kind, pivot, body, front, rear, lid, wheels, slope: G.slope, bumper: G.bumper, wear: 0, t: Math.random() * 9, tum: 0, phase: '', burst: 0, since: 9, next: 1 + Math.random() * 5, puffs: [], drops: [] };
  return g;
}

const V = new THREE.Vector3(), M = new THREE.Matrix4(), MAX_PUFFS = 4;
function puff(g, yaw, size, kick) {
  const u = g.userData; let p = u.puffs.find(p => p.t >= p.life); if (!g.parent || !g.visible) return;
  if (!p) { if (u.puffs.length >= MAX_PUFFS) return; const K = common(); p = { m: solid(K.puff, K.smoke, .7) }; p.m.castShadow = false; u.puffs.push(p); }
  g.updateMatrix(); p.m.position.set(-17, 3.6, 4.6).applyMatrix4(g.matrix); const a = yaw + (Math.random() - .5) * .7;
  Object.assign(p, { t: 0, life: .55 + Math.random() * .25, size: size * g.scale.x, x: -Math.cos(a) * kick, z: -Math.sin(a) * kick }); p.m.scale.setScalar(.01); p.m.visible = true; if (p.m.parent !== g.parent) g.parent.add(p.m);
}
function drift(u, dt) {
  for (const p of u.puffs) { if (p.t >= p.life) continue; p.t += dt; const k = p.t / p.life; if (k >= 1) { p.m.visible = false; p.m.removeFromParent(); continue; }
    p.m.position.x += p.x * dt; p.m.position.z += p.z * dt; p.m.position.y += 11 * dt; p.m.scale.setScalar(p.size * (k < .35 ? .4 + k / .35 * .6 : 1 - (k - .35) * 1.1)); }
}

// Sheds a copy of a part onto the turf beside the car: it hops, lands flat, and fades.
function shed(g, from, geo, way) {
  const p = g.parent; if (!p || !g.visible) return;
  const m = solid(geo, PAINT.clone(), .8), yaw = g.rotation.y, v = 22 + Math.random() * 14; m.material.transparent = true;
  from.updateWorldMatrix(true, false); m.position.setFromMatrixPosition(M.copy(p.matrixWorld).invert().multiply(from.matrixWorld)); m.scale.copy(g.scale); m.rotation.set(0, yaw, 0, 'YXZ'); p.add(m);
  g.userData.drops.push({ m, t: 0, x: Math.cos(yaw) * way * v, z: -Math.sin(yaw) * way * v, up: 55, spin: Math.random() < .5 ? -5 : 5 });
}
function settle(u, dt) {
  for (let i = u.drops.length; i--;) { const d = u.drops[i], m = d.m, floor = 1.2 * m.scale.y; d.t += dt; d.up -= 260 * dt; m.position.y += d.up * dt;
    if (m.position.y > floor) { m.position.x += d.x * dt; m.position.z += d.z * dt; m.rotation.y += d.spin * dt; m.rotation.x = Math.sin(d.t * 12) * .5; } else { m.position.y = floor; m.rotation.x = 0; d.up = d.up < -45 ? -d.up * .3 : 0; }
    if (d.t > 1.2) { m.material.opacity = Math.max(0, 1 - (d.t - 1.2) / .9); m.castShadow = m.children[0].visible = false; }
    if (d.t > 2.1) { m.removeFromParent(); m.material.dispose(); u.drops.splice(i, 1); } }
}

export function updateCar(g, s, dt) {
  const u = g.userData, { pivot, body } = u, k = s.big ? .7 : 1, go = Math.min(1, s.speed / 250), parked = s.speed < 15 && !s.air; u.t += dt;
  // Lean and tilt point along the pitch; f and r are their shares along the car's nose and its right side.
  const lf = s.lean * Math.cos(s.prec - s.yaw), lr = s.lean * Math.sin(s.prec - s.yaw), tf = s.tilt * Math.cos(s.way - s.yaw), tr = s.tilt * Math.sin(s.way - s.yaw);
  if (s.tum) u.tum = s.tum; else if (u.tum) { u.tum = Math.atan2(Math.sin(u.tum), Math.cos(u.tum)) * Math.exp(-dt * 16); if (Math.abs(u.tum) < .01) u.tum = 0; }
  const rx = lr * .7, rz = -lf * .7 - u.tum, sit = s.tum ? 0 : Math.abs(Math.sin(rz)) * 10 + (1 - Math.cos(rz)) * 6 + Math.abs(Math.sin(rx)) * 7; // sit keeps the low wheels on the turf
  pivot.rotation.set(rx, 0, rz); pivot.position.y = MID + sit;
  // A knock squeezes the car along the hit, then it springs back.
  for (let n = 3, h = Math.min(dt, .05) / 3; n--;) { u.sv += (-560 * u.sq - 13 * u.sv) * h; u.sq += u.sv * h; } pivot.scale.set(1 - u.sq * u.sx, 1 + u.sq * .55, 1 - u.sq * u.sz);
  const rev = s.calm || s.air ? 0 : (parked ? .22 + (s.power || 0) * .3 : .3 * go) * k, hum = Math.sin(u.t * 41) * rev;
  u.steer += ((s.steer || 0) - u.steer) * Math.min(1, dt * 14);
  body.position.set(s.arm * 2.2, REST - MID + hum, 0); body.rotation.set(lr * .3 + tr + (s.roll || 0) * .22 + Math.sin(u.t * 27) * rev * .04, 0, -(lf * .3 + tf));
  const roll = Math.min(s.speed / WHEEL, 26) * dt * (s.fwd ?? 1);
  u.wheels.forEach((w, i) => { w.rotation.z = (w.rotation.z - roll) % (2 * PI); if (i >= 2) w.rotation.y = -u.steer; });

  // Bent bits hang off one end and rattle on the move.
  const w = u.wear, rattle = s.calm ? 0 : Math.sin(u.t * 33) * .05 * go, f = w < .15 ? 0 : w < .4 ? .55 : 1, b = w < .4 ? 0 : w < .7 ? .4 : 1;
  u.front.rotation.set(f * (.18 + rattle), f * .16, 0); u.rear.rotation.set(b * (.2 + rattle), -b * .16, 0); u.lid.rotation.z = u.slope + (w < .4 ? 0 : (w < .7 ? .16 : .36) + rattle);

  // Exhaust: a short burst on launch, and the odd cough while parked.
  if (s.phase !== u.phase) { if (s.phase === 'play') { u.burst = 3; u.since = 0; } u.phase = s.phase; }
  u.since += dt; if (u.since > .4) u.burst = 0;
  if (!s.calm) { if (u.burst && s.speed > 200 && u.since > (3 - u.burst) * .06) { u.burst--; puff(g, s.yaw, 4.2, 34); } if (parked && (u.next -= dt) < 0) { u.next = 3.5 + Math.random() * 5; puff(g, s.yaw, 2.8, 9); } }
  drift(u, dt); settle(u, dt);

  const o = s.ghost ? .45 : 1; if ((u.fade ?? 1) !== o) { fade(g, o); g.traverse(m => { if (m.userData.ink) m.visible = o === 1; }); }
}

// Cosmetic wear, 0 to 1. It only ever gets worse; new cars start clean.
export function damageCar(g, level) {
  const u = g?.userData, was = u?.wear; if (!u?.body || !(level > was)) return; u.wear = level; const past = v => was < v && level >= v;
  if (past(.55)) { shed(g, u.front, u.bumper, 1); u.front.visible = false; }
  if (past(.85)) { shed(g, u.rear, u.bumper, -1); u.rear.visible = false; const w = u.wheels[3]; shed(g, w, common().cap, 1); w.geometry = common().bare; }
}

// Crumples the bodywork round a contact point. (x, z) is the way to the hit, in the car's own space. Dents add up and stay for the match.
const ROUGH = new THREE.Color('#5b574f'), DENT = 9, DEEPEST = 4.6;
export function dentCar(g, x, z, hit) {
  const u = g?.userData, l = Math.hypot(x, z); if (!u?.shell || !l) return; const nx = x / l, nz = z / l; u.sx = Math.abs(nx); u.sz = Math.abs(nz); u.sv = Math.min(7, u.sv + hit / 110);
  const deep = Math.min(3.6, (hit - 170) / 130); if (deep < .3) return;
  if (!u.own) { u.own = (u.shapes.fine ??= refine(u.shapes.body, 4.5)).clone(); u.base = u.own.attributes.position.array.slice(); u.shell.geometry = u.shell.children[0].geometry = u.own; }
  const P = u.own.attributes.position.array, N = u.own.attributes.normal.array, C = u.own.attributes.color.array, B = u.base, far = Math.min(14 / Math.max(.01, Math.abs(nx)), 7.8 / Math.max(.01, Math.abs(nz))), cx = nx * far, cz = nz * far;
  for (let i = 0; i < P.length; i += 9) { let hurt = false;
    for (let j = i; j < i + 9; j += 3) { const d = Math.hypot(B[j] - cx, (B[j + 1] - 8) * .75, B[j + 2] - cz); if (d >= DENT) continue; const q = Math.sin(B[j] * 1.9 + B[j + 1] * 2.7 + B[j + 2] * 1.3) * .5 + .5, k = (1 - d / DENT) * deep * (.55 + q * .9); if (k < .1) continue; hurt = true;
      let mx = P[j] - nx * k - B[j], my = P[j + 1] - k * .3 - B[j + 1], mz = P[j + 2] - nz * k - B[j + 2]; const m = Math.max(1, Math.hypot(mx, my, mz) / DEEPEST); P[j] = B[j] + mx / m; P[j + 1] = Math.max(1.5, B[j + 1] + my / m); P[j + 2] = B[j + 2] + mz / m;
      const f = Math.min(.55, k * .16 * (q > .45 ? 1 : .3)); C[j] += (ROUGH.r - C[j]) * f; C[j + 1] += (ROUGH.g - C[j + 1]) * f; C[j + 2] += (ROUGH.b - C[j + 2]) * f; }
    if (hurt) { const ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2], bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2], n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx], k = Math.hypot(...n); if (k > .001) for (let j = 0; j < 9; j++) N[i + j] = n[j % 3] / k; } }
  for (const k of ['position', 'normal', 'color']) u.own.attributes[k].needsUpdate = true;
}

const thumbs = {};
export const carThumb = (kind, color, dark) => thumbs[kind + color + dark] ??= snapshot(makeCar(kind, color, dark), 120, 90, 35);
