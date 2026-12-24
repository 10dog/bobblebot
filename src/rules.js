// The rules and deterministic physics. No drawing, no sound, no Math.random.
export const TUNE = {
  planTime: 15,            // seconds to aim
  boxEvery: [2],           // turns between boxes, repeating
  launch: 520,             // top launch speed
  bobble: { r: 17.5, mass: 1, drag: 1, rub: 55, bounce: .75 },
  ball: { r: 13.5, mass: .42, drag: .62, rub: 26, bounce: .82 },
  boost: { least: 640, times: 2, top: 950 },
  hit: 1.75,               // how springy knocks are: 1 dead, 2 perfectly bouncy
  pad: { wide: 26.6, out: 7.4, least: 230, up: 1.05, bigWide: 44, bigOut: 21, big: 540 },
  bighead: { r: 25, mass: 1.9, launch: .7, kick: 1.45 },
  beach: { r: 26, mass: .3 },
  grav: 420,
  longest: 7,
};

export const AX = 330, AY = 219, GOAL_W = 105, GOAL_H = 48, DEEP = 56, BOX_Y = 144, ROUND = 53, TRIM = 16, STEP = 1 / 120;

export const MODES = {
  scrimmage: { name: 'Scrimmage', goals: 1, turns: 30 },
  qualifier: { name: 'Qualifier', goals: 3, turns: 90 },
  champion: { name: 'Champion', goals: 5, turns: 150 },
};

export const FORMATIONS = {
  forward: { name: 'Forward', side: 'Attack', note: ['Strong early attack', 'Nobody at the back'], at: [[-67, -42], [-134, -95], [-134, 0], [-134, 95]] },
  option: { name: 'Option', side: 'Attack', note: ['Flexible', 'One at the back'], at: [[-68, -71], [-111, 0], [-68, 71], [-188, 0]] },
  slant: { name: 'Slant', side: 'Attack', note: ['Close to the box', 'Nobody at the back'], at: [[-60, -127], [-86, -43], [-112, 45], [-139, 119]] },
  box: { name: 'Box', side: 'Defence', note: ['Covers the middle', 'One at the back'], at: [[-230, 0], [-164, -69], [-164, 69], [-98, 0]] },
  zone: { name: 'Zone', side: 'Defence', note: ['Covers the width', 'One in goal'], at: [[-267, 0], [-133, -122], [-133, 0], [-133, 122]] },
  rush: { name: 'Rush', side: 'Defence', note: ['Pushes up early', 'One at the back'], at: [[-230, 0], [-133, 0], [-98, -66], [-98, 66]] },
};

export const padOf = big => {
  const p = TUNE.pad;
  return big
    ? { half: Math.max(p.wide, p.bigWide), face: ROUND - Math.max(p.out, p.bigOut) }
    : { half: p.wide, face: ROUND - p.out };
};

export const POWERS = {
  beach: { name: 'Beach Ball', use: 'now', text: 'Big, floaty ball that bounces high.' },
  moveball: { name: 'Move Ball', use: 'now', resets: true, text: 'Ball back to the middle. Clock restarts.' },
  swap: { name: 'Swap Goals', use: 'now', resets: true, text: 'The goals trade ends this turn. Clock restarts.' },
  bumpers: { name: 'Big Bumpers', use: 'now', text: 'Corner bumpers grow and hit much harder.' },
  boost: { name: 'Boost', use: 'field', aim: true, text: 'Flings whatever crosses it the way it points. Drag to turn it.' },
  goo: { name: 'Sticky Goo', use: 'field', text: 'Stops whatever touches it dead.' },
  ramp: { name: 'Ramp', use: 'field', aim: true, text: 'Launches whatever runs up it. Drag to turn it.' },
  block: { name: 'Block', use: 'field', aim: true, text: 'A solid wall. Drag to turn it.' },
  bighead: { name: 'Big Head', use: 'bobble', text: 'One player gets slower but kicks harder.' },
  ghost: { name: 'Ghosted', use: 'bobble', text: 'One player passes through other players.' },
  moveplayer: { name: 'Move Player', use: 'bobble', resets: true, text: 'One player goes to the middle. Clock restarts.' },
};

export const PIECE = {
  boost: { r: 24 },
  goo: { r: 27 },
  ramp: { hx: 28, hy: 24, r: 30, h: 22 },
  block: { hx: 8, hy: 38, r: 34, h: 32 },
};

export const HALF = Math.SQRT1_2;
export const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
export const POSTS = [[-AX, -GOAL_W], [-AX, GOAL_W], [AX, -GOAL_W], [AX, GOAL_W]];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Match {
  constructor(mode = 'qualifier', seed = 1) {
    this.mode = mode; this.seed = seed >>> 0; this.score = [0, 0]; this.turn = 0; this.hand = [null, null]; this.box = null;
    this.t = 0; this.untilBox = 1; this.boxNo = 0; this.fields = []; this.fx = {}; this.home = [-1, 1]; this.golden = false; this.winner = null; this.bobbles = []; this.ball = null; this.say = null;
  }
  rnd() { let t = this.seed = this.seed + 0x6D2B79F5 >>> 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  clone() { const m = Object.create(Match.prototype); Object.assign(m, this); m.say = null; m.score = [...this.score]; m.hand = [...this.hand]; m.box = this.box && { ...this.box }; m.fields = this.fields.map(f => ({ ...f })); m.fx = { ...this.fx }; m.home = [...this.home]; m.bobbles = this.bobbles.map(b => ({ ...b })); m.ball = { ...this.ball }; return m; }
  get all() { return [...this.bobbles, this.ball]; }

  kickoff(f0, f1) {
    this.clearTurn(); const body = (x, y, o) => ({ x, y, z: 0, vx: 0, vy: 0, vz: 0, skip: 0, zip: 0, ...o });
    this.bobbles = [f0, f1].flatMap((f, team) => FORMATIONS[f].at.map(([x, y], i) => body(team ? -x : x, y, { team, i, r: TUNE.bobble.r, mass: TUNE.bobble.mass })));
    const a = [f0, f1].map(f => FORMATIONS[f].side === 'Attack'); this.ball = body(a[0] === a[1] ? 0 : a[0] ? -26 : 26, 0, { ball: true, r: TUNE.ball.r, mass: TUNE.ball.mass });
  }
  resize() { for (const b of this.bobbles) { const t = b.big ? TUNE.bighead : TUNE.bobble; b.r = t.r; b.mass = t.mass; } if (this.ball) { const t = this.fx.beach ? TUNE.beach : TUNE.ball; this.ball.r = t.r; this.ball.mass = t.mass; } }
  clearTurn() { this.fields = []; this.fx = {}; this.home = [-1, 1]; for (const b of this.bobbles) b.big = b.ghost = false; this.resize(); }
  startTurn() {
    this.clearTurn(); this.turn++; this.fresh = false;
    if (--this.untilBox <= 0) {
      const kinds = Object.keys(POWERS); this.box = { y: this.rnd() < .5 ? -BOX_Y : BOX_Y, x: 0, kind: kinds[Math.floor(this.rnd() * kinds.length)] };
      this.boxNo++; this.untilBox = TUNE.boxEvery[this.boxNo % TUNE.boxEvery.length]; this.fresh = true;
    }
  }
  canPlace(kind, x, y) { const r = PIECE[kind].r; return Math.abs(x) < AX - 70 && Math.abs(y) < AY - 22 && this.all.every(b => Math.hypot(b.x - x, b.y - y) > r + b.r + 2) && this.fields.every(f => Math.hypot(f.x - x, f.y - y) > r + PIECE[f.kind].r); }
  freeSpot(b) { for (let d = 0; d < 200; d += 6) for (let k = 0; k < 12; k++) { const x = Math.cos(k * Math.PI / 6) * d, y = Math.sin(k * Math.PI / 6) * d; if (Math.abs(y) < AY - 20 && this.all.every(o => o === b || Math.hypot(o.x - x, o.y - y) > o.r + b.r + 1)) return [x, y]; } return [b.x, b.y]; }
  use(team, at = {}) {
    const k = this.hand[team], p = POWERS[k]; if (!p) return false;
    if (p.use === 'field') { if (!this.canPlace(k, at.x, at.y)) return false; this.fields.push({ kind: k, x: at.x, y: at.y, a: at.a ?? (team ? Math.PI : 0), team }); }
    else if (p.use === 'bobble') {
      const b = this.bobbles.find(q => q.team === team && q.i === at.i); if (!b) return false;
      if (k === 'bighead') { b.big = true; this.resize(); } else if (k === 'ghost') b.ghost = true; else [b.x, b.y] = this.freeSpot(b);
    }
    else if (k === 'beach') { this.fx.beach = true; this.resize(); } else if (k === 'bumpers') this.fx.bumpers = true;
    else if (k === 'moveball') [this.ball.x, this.ball.y] = this.freeSpot(this.ball); else if (k === 'swap') this.home = [1, -1];
    this.hand[team] = null; return true;
  }
  launch(plans) {
    for (const b of this.bobbles) { let [x, y] = plans[b.team][b.i] || [0, 0]; const l = Math.hypot(x, y), s = TUNE.launch * (b.big ? TUNE.bighead.launch : 1) / Math.max(1, l); b.vx = x * s; b.vy = y * s; }
    this.t = 0; this.scored = null; this.picked = [null, null];
  }
  get resting() { return this.t > TUNE.longest || this.t > .15 && this.all.every(b => b.z <= 0 && b.vx * b.vx + b.vy * b.vy < 25); }
  step() {
    const dt = STEP, all = this.all; this.t += dt;
    for (const b of all) this.move(b, dt);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) this.knock(all[i], all[j]);
    for (const b of all) { this.touch(b); this.walls(b); }
    const b = this.ball; if (Math.abs(b.x) > AX + b.r) { if (this.scored === null) this.scored = this.home[0] === Math.sign(b.x) ? 1 : 0; return true; }
    return this.resting;
  }
  move(b, dt) {
    b.x += b.vx * dt; b.y += b.vy * dt; if (b.skip > 0) b.skip -= dt; if (b.zip > 0) b.zip -= dt; const q = b.ball ? TUNE.ball : TUNE.bobble, beach = b.ball && this.fx.beach;
    if (b.z > 0 || b.vz > 0) { b.vz -= TUNE.grav * (beach ? .45 : 1) * dt; b.z += b.vz * dt; if (b.z <= 0) { b.z = 0; const up = -b.vz * (b.ball ? beach ? .75 : .5 : .15); b.vz = up > 25 ? up : 0; if (up > 25) this.say?.('land', b); } return; }
    const v = Math.hypot(b.vx, b.vy); if (!v) return; const n = Math.max(0, v * Math.exp(-q.drag * dt) - q.rub * dt) / v; b.vx *= n; b.vy *= n;
  }
  knock(a, b) {
    if (!a.ball && !b.ball && (a.ghost || b.ghost)) return; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, gap = a.r + b.r - d; if (gap <= 0 || Math.abs(a.z - b.z) > 34) return;
    const nx = dx / d, ny = dy / d, ia = 1 / a.mass, ib = 1 / b.mass, part = gap / (ia + ib); a.x -= nx * part * ia; a.y -= ny * part * ia; b.x += nx * part * ib; b.y += ny * part * ib;
    const rx = a.vx - b.vx, ry = a.vy - b.vy, hit = rx * nx + ry * ny; if (hit <= 0) return; const off = (rx * ny - ry * nx) / Math.hypot(rx, ry) * (a.r + b.r);
    const j = TUNE.hit * hit / (ia + ib), kick = b.ball && a.big ? TUNE.bighead.kick : 1;
    a.vx -= nx * j * ia; a.vy -= ny * j * ia; b.vx += nx * j * ib * kick; b.vy += ny * j * ib * kick; if (b.ball && this.fx.beach) b.vz = Math.max(b.vz, hit * .45);
    this.say?.('knock', { x: a.x + nx * a.r, y: a.y + ny * a.r, hit, nx, ny, off, ball: !!b.ball, a, b });
  }
  bounce(b, nx, ny, gap, e, least = 0) { b.x += nx * gap; b.y += ny * gap; const v = b.vx * nx + b.vy * ny; if (v >= 0) return; const out = Math.max(-v * e, least); b.vx += nx * (out - v); b.vy += ny * (out - v); this.say?.(least ? 'bumper' : 'wall', { x: b.x - nx * b.r, y: b.y - ny * b.r, hit: -v, b }); }
  pad(b, nx, ny, gap, least) { b.x += nx * gap; b.y += ny * gap; const v = b.vx * nx + b.vy * ny; if (v >= 0) return; b.vx -= 2 * v * nx; b.vy -= 2 * v * ny; const s = Math.hypot(b.vx, b.vy), k = Math.max(TUNE.pad.up, least / s); b.vx *= k; b.vy *= k; this.say?.('bumper', { x: b.x - nx * b.r, y: b.y - ny * b.r, hit: -v, b }); }
  round(b, x, y, r, e, least) { const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || .01, gap = r + b.r - d; if (gap > 0) this.bounce(b, dx / d, dy / d, gap, e, least); }
  touch(b) {
    const box = this.box; if (box && !b.ball && this.scored === null && b.z < 30 && Math.hypot(b.x - box.x, b.y - box.y) < b.r + 19) { this.hand[b.team] = this.picked[b.team] = box.kind; this.box = null; this.say?.('box', { ...box, b }); }
    for (const f of this.fields) {
      const p = PIECE[f.kind], dx = b.x - f.x, dy = b.y - f.y;
      if (f.kind === 'boost') { const v = Math.hypot(b.vx, b.vy); if (b.zip <= 0 && b.z < 4 && v > 12 && Math.hypot(dx, dy) < p.r + b.r * .4) { const n = Math.min(TUNE.boost.top, Math.max(v * TUNE.boost.times, TUNE.boost.least)), c = Math.cos(f.a), s = Math.sin(f.a); b.vx = c * n; b.vy = s * n; b.zip = .4; this.say?.('boost', b); } continue; }
      if (f.kind === 'goo') { if (b.z < 4 && Math.hypot(dx, dy) < p.r + b.r * .4) { if (Math.hypot(b.vx, b.vy) > 20) this.say?.('goo', b); b.vx = b.vy = b.vz = 0; } continue; }
      if (b.z > p.h || b.skip > 0) continue; const c = Math.cos(f.a), s = Math.sin(f.a), lx = dx * c + dy * s, ly = -dx * s + dy * c, qx = clamp(lx, -p.hx, p.hx), qy = clamp(ly, -p.hy, p.hy); let ox = lx - qx, oy = ly - qy, d = Math.hypot(ox, oy); if (d >= b.r) continue;
      const v = Math.hypot(b.vx, b.vy), on = b.vx * c + b.vy * s;
      if (f.kind === 'ramp' && lx < 0 && on > 40 && on > v * .5) { b.vz = Math.min(230, 70 + v * .38); b.z = 1; b.skip = .35; this.say?.('ramp', b); continue; }
      if (d < .01) { const px = p.hx - Math.abs(lx), py = p.hy - Math.abs(ly); if (px < py) { ox = Math.sign(lx) || 1; oy = 0; d = -px; } else { ox = 0; oy = Math.sign(ly) || 1; d = -py; } } else { ox /= d; oy /= d; }
      this.bounce(b, ox * c - oy * s, ox * s + oy * c, b.r - d, .85);
    }
  }
  walls(b) {
    const e = (b.ball ? TUNE.ball : TUNE.bobble).bounce, big = this.fx.bumpers, p = padOf(big), sx = Math.sign(b.x) || 1, sy = Math.sign(b.y) || 1, u = Math.abs(b.x) - AX + ROUND, w = Math.abs(b.y) - AY + ROUND, d = (u + w) * HALF, far = Math.hypot(u, w);
    const along = (u - w) * HALF, deep = d + b.r - p.face;
    if (deep > b.r && Math.abs(along) < p.half + b.r) { const s = Math.sign(along) || 1; this.bounce(b, sx * s * HALF, -sy * s * HALF, p.half + b.r - Math.abs(along), e); }
    else if (deep > 0 && Math.abs(along) < p.half + b.r * .3) this.pad(b, -sx * HALF, -sy * HALF, d + b.r - p.face, big ? TUNE.pad.big : TUNE.pad.least);
    else if (u > 0 && w > 0 && far > ROUND - b.r) this.bounce(b, -sx * u / far, -sy * w / far, far - ROUND + b.r, e);
    if (b.z < GOAL_H) for (const [x, y] of POSTS) this.round(b, x, y, 4, .8);
    if (Math.abs(b.y) > AY - b.r) this.bounce(b, 0, -Math.sign(b.y), Math.abs(b.y) - AY + b.r, e);
    const ax = Math.abs(b.x), ay = Math.abs(b.y);
    if (ax > AX + 2 || ax > AX - b.r && ay < GOAL_W && b.z < GOAL_H) {
      if (ax > AX && ay > GOAL_W - b.r) this.bounce(b, 0, -Math.sign(b.y), ay - GOAL_W + b.r, e);
      if (ax > AX + DEEP - b.r) this.bounce(b, -Math.sign(b.x), 0, ax - AX - DEEP + b.r, b.ball ? .25 : e);
    } else if (ax > AX - b.r) this.bounce(b, -Math.sign(b.x), 0, Math.abs(b.x) - AX + b.r, e);
  }
  settle() {
    if (this.scored === null) for (const b of this.all) b.vx = b.vy = b.vz = b.z = b.skip = b.zip = 0;
    const M = MODES[this.mode], s = this.score;
    if (this.scored !== null) { s[this.scored]++; if (s[this.scored] >= M.goals || this.golden) { this.winner = this.scored; return 'end'; } }
    if (this.turn >= M.turns && !this.golden) { if (s[0] !== s[1]) { this.winner = s[0] > s[1] ? 0 : 1; return 'end'; } this.golden = true; return 'golden'; }
    return this.scored !== null ? 'goal' : 'turn';
  }
}
