// Shared cel-shading kit: 3-step toon materials, ink outlines, part baking, fading, and thumbnails.
import * as THREE from 'three';
export { THREE };
export const INK = '#090a14';

export const RAMP = new THREE.DataTexture(new Uint8Array([102, 152, 206, 255]), 4, 1, THREE.RedFormat);
RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter; RAMP.needsUpdate = true;

export const toon = (color = '#ffffff', o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: RAMP, ...o });
export const PAINT = toon('#ffffff', { vertexColors: true }); // for baked geometry; shared, so never change it in place

const inks = {};
// Pushes the back faces out along the `hull` attribute by a fixed number of world units, whatever the mesh's scale.
const inkMat = t => inks[t] ??= (() => {
  const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  m.onBeforeCompile = s => { s.vertexShader = 'attribute vec3 hull;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + hull * ${t.toFixed(3)} / vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));`); };
  m.customProgramCacheKey = () => 'ink' + t; return m;
})();

// One outward direction per corner, so hard-edged shapes keep a closed outline.
export function hull(geo) {
  if (geo.attributes.hull) return geo;
  const p = geo.attributes.position, n = geo.attributes.normal, at = new Map(), keys = [];
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 100)).join(); keys.push(k); const v = new THREE.Vector3().fromBufferAttribute(n, i), l = at.get(k) || at.set(k, []).get(k); if (!l.some(q => q.dot(v) > .99)) l.push(v); }
  for (const [k, l] of at) { const s = l.reduce((a, b) => a.add(b), new THREE.Vector3()); if (s.lengthSq() < .001) s.copy(l[0]); s.normalize(); at.set(k, s.multiplyScalar(Math.min(1.8, 1 / Math.max(.3, Math.min(...l.map(q => q.dot(s))))))); }
  geo.setAttribute('hull', new THREE.Float32BufferAttribute(keys.flatMap(k => at.get(k).toArray()), 3)); return geo;
}

// parts: [{ geo, color, at: [x, y, z], rot: [x, y, z], scale: number | [x, y, z] }] -> one vertex-coloured geometry. Use with PAINT.
export function bake(parts) {
  const out = { position: [], normal: [], color: [], hull: [] }, m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  for (const { geo, color = '#ffffff', at = [0, 0, 0], rot = [0, 0, 0], scale = 1 } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), s = Array.isArray(scale) ? scale : [scale, scale, scale];
    g.applyMatrix4(m.compose(new THREE.Vector3(...at), q.setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s))); g.deleteAttribute('hull'); hull(g); c.set(color);
    for (const k of ['position', 'normal', 'hull']) for (const v of g.attributes[k].array) out[k].push(v);
    for (let i = 0; i < g.attributes.position.count; i++) out.color.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(out)) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); return g;
}

// A mesh with its ink outline as a child. t is the outline width in world units; 0 for none.
export function solid(geo, mat = PAINT, t = 1.3) {
  const m = new THREE.Mesh(geo, typeof mat === 'string' ? toon(mat) : mat); m.castShadow = m.receiveShadow = true;
  if (t) { const o = new THREE.Mesh(hull(geo), inkMat(t)); o.renderOrder = 1; o.userData.ink = true; m.add(o); }
  return m;
}
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const drum = (r, h, n = 12, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);

// See-through at o < 1, solid again at 1. Works on whole groups and leaves shared materials alone.
export function fade(group, o) {
  if ((group.userData.fade ?? 1) === o) return; group.userData.fade = o;
  group.traverse(m => { if (!m.isMesh) return; const u = m.userData; u.solid ??= m.material; if (o >= 1) { m.material = u.solid; return; }
    if (!u.thin) { u.thin = u.solid.clone(); u.thin.onBeforeCompile = u.solid.onBeforeCompile; u.thin.customProgramCacheKey = u.solid.customProgramCacheKey; u.thin.transparent = true; } u.thin.opacity = o; m.material = u.thin; });
}

export function lamps(scene, { sky = ['#dfe4ff', '#6b6a58', 1.35], sun = ['#ffe9c4', 1.75] } = {}) {
  const s = new THREE.HemisphereLight(...sky), d = new THREE.DirectionalLight(...sun); scene.add(s, d, d.target); return { sky: s, sun: d };
}

let snap = null;
// Renders a group onto a target 2D canvas (or a new one). Faces three-quarters towards the viewer.
export function renderThumb(group, target, w = 160, h = 110, size = 42) {
  if (!snap) { const r = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true }), scene = new THREE.Scene(); lamps(scene).sun.position.set(-70, 210, 170); snap = { r, scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600) }; }
  const { r, scene, cam } = snap, a = w / h; Object.assign(cam, { left: -size / 2 * a, right: size / 2 * a, top: size / 2, bottom: -size / 2 }); cam.updateProjectionMatrix(); cam.position.set(0, 118, 210); cam.lookAt(0, 7, 0);
  r.setSize(w, h, false); group.rotation.y = -.56; scene.add(group); r.render(scene, cam); scene.remove(group);
  const c = target || document.createElement('canvas'); if (c.width !== w) c.width = w; if (c.height !== h) c.height = h;
  const ctx = c.getContext('2d'); ctx.clearRect(0, 0, w, h); ctx.drawImage(r.domElement, 0, 0); return c;
}
export const snapshot = (group, w = 160, h = 110, size = 42) => renderThumb(group, null, w, h, size);

// Splits long triangles until no edge is over `max`, so a panel has enough points to crumple. Shared edges split alike, so no cracks open.
export function refine(geo, max) {
  const K = ['position', 'normal', 'color', 'hull'], A = K.map(k => geo.attributes[k].array), out = K.map(() => []), P = i => K.flatMap((_, k) => Array.from(A[k].subarray(i * 3, i * 3 + 3))), todo = [];
  for (let i = 0; i < geo.attributes.position.count; i += 3) todo.push([P(i), P(i + 1), P(i + 2)]);
  while (todo.length) { const t = todo.pop(), l = [0, 1, 2].map(i => { const a = t[i], b = t[(i + 1) % 3]; return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }), i = l.indexOf(Math.max(...l));
    if (l[i] <= max) { for (const v of t) out.forEach((o, k) => o.push(v[k * 3], v[k * 3 + 1], v[k * 3 + 2])); continue; }
    const a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3], m = a.map((v, n) => (v + b[n]) / 2); todo.push([a, m, c], [m, b, c]); }
  const g = new THREE.BufferGeometry(); K.forEach((k, i) => g.setAttribute(k, new THREE.Float32BufferAttribute(out[i], 3))); return g;
}
