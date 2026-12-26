// The rules and deterministic physics. No drawing, no sound, no Math.random.
export const TUNE = {
  planTime: 15,            // seconds to aim
  boxEvery: [2],           // turns between boxes, repeating
  launch: 600,             // top launch speed
  bobble: { r: 17.5, mass: 1, drag: .8, rub: 170, bounce: .5 },
  ball: { r: 13.5, mass: .42, drag: .62, rub: 18, bounce: .82 },
  // side-spin on the ball: how much a glancing hit gives, the most it can have, how much it bends a roll, how much it bends a wall bounce, how fast it fades
  spin: { grip: .7, top: 24, curve: .015, wall: .22, fade: .9 },
  boost: { least: 640, times: 2, top: 950 },
  hit: 1.75,               // how springy knocks are: 1 dead, 2 perfectly bouncy
  // corner bumpers: half width, how far they stick out, height, how far a gentle touch pops out, how much of a hard hit comes back, fastest exit
  pad: { wide: 27, out: 10, tall: 38, pop: 108, back: .8, top: 480, bigWide: 37, bigOut: 23, bigTall: 46, bigPop: 200, bigBack: 1, bigTop: 660 },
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
    ? { half: Math.max(p.wide, p.bigWide), face: ROUND - Math.max(p.out, p.bigOut), h: p.bigTall, pop: p.bigPop, back: p.bigBack, top: p.bigTop }
    : { half: p.wide, face: ROUND - p.out, h: p.tall, pop: p.pop, back: p.back, top: p.top };
};

export const POWERS = {
  beach: { name: 'Beach Ball', use: 'now', text: 'Big, floaty ball that bounces high.' },
  moveball: { name: 'Move Ball', use: 'now', resets: true, text: 'Ball back to the middle. Clock restarts.' },
  swap: { name: 'Swap Goals', use: 'now', resets: true, text: 'The goals trade ends this turn. Clock restarts.' },
  bumpers: { name: 'Big Bumpers', use: 'now', text: 'Corner bumpers grow and hit harder.' },
  boost: { name: 'Boost', use: 'field', aim: true, text: 'Flings whatever crosses it the way it points. Drag to turn it.' },
  goo: { name: 'Sticky Goo', use: 'field', text: 'Stops whatever touches it dead.' },
  ramp: { name: 'Ramp', use: 'field', aim: true, text: 'Launches whatever runs up it. Drag to turn it.' },
  block: { name: 'Block', use: 'field', aim: true, text: 'A solid square block. Drag to turn it.' },
  bighead: { name: 'Big Head', use: 'bobble', text: 'One player gets slower but kicks harder.' },
  ghost: { name: 'Ghosted', use: 'bobble', text: 'One player passes through other players.' },
  moveplayer: { name: 'Move Player', use: 'bobble', resets: true, text: 'Any player, yours or theirs, goes to the middle. Clock restarts.' },
};

export const PIECE = {
  boost: { r: 24 },
  goo: { r: 27 },
  ramp: { hx: 23, hy: 19, r: 25, h: 18 },
  block: { hx: 15, hy: 15, r: 22, h: 27 },
};

export const HALF = Math.SQRT1_2;
export const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
export const POSTS = [[-AX, -GOAL_W], [-AX, GOAL_W], [AX, -GOAL_W], [AX, GOAL_W]];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const PASSES = 3;          // collision passes per step, so pile-ups and wall pinches settle
// Deep overlaps (landing on something, a bumper growing) are worked out over a few steps instead of in one jump.
const ease = (gap, speed) => Math.min(gap, 2 + speed * STEP);
// The speed that rolls a body this far before it stops: friction run backwards from rest.
export function speedToRoll(q, far) { const k = Math.exp(q.drag * STEP); let v = 1, x = 0; for (let i = 0; i < 1500 && x < far; i++) { v = (v + q.rub * STEP) * k; x += v * STEP; } return v; }

export class Match {
  constructor(mode = 'qualifier', seed = 1) {
    this.mode = mode; this.seed = seed >>> 0; this.score = [0, 0]; this.turn = 0; this.hand = [null, null]; this.box = null;
    this.t = 0; this.untilBox = 1; this.boxNo = 0; this.fields = []; this.fx = {}; this.home = [-1, 1]; this.golden = false; this.winner = null; this.bobbles = []; this.ball = null; this.say = null;
  }
  rnd() { let t = this.seed = this.seed + 0x6D2B79F5 >>> 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  // Rebuilds a match from its plain data, e.g. after a trip through postMessage.
  static from(data) { return Object.assign(Object.create(Match.prototype), data); }
  clone() { const m = Match.from(this); m.say = null; m.score = [...this.score]; m.hand = [...this.hand]; m.box = this.box && { ...this.box }; m.fields = this.fields.map(f => ({ ...f })); m.fx = { ...this.fx }; m.home = [...this.home]; m.bobbles = this.bobbles.map(b => ({ ...b })); m.ball = { ...this.ball }; return m; }
  get all() { return [...this.bobbles, this.ball]; }

  kickoff(f0, f1) {
    this.clearTurn(); const body = (x, y, o) => ({ x, y, z: 0, vx: 0, vy: 0, vz: 0, skip: 0, zip: 0, hop: 0, ...o });
    this.bobbles = [f0, f1].flatMap((f, team) => FORMATIONS[f].at.map(([x, y], i) => body(team ? -x : x, y, { team, i, r: TUNE.bobble.r, mass: TUNE.bobble.mass })));
    const a = [f0, f1].map(f => FORMATIONS[f].side === 'Attack'); this.ball = body(a[0] === a[1] ? 0 : a[0] ? -26 : 26, 0, { ball: true, spin: 0, r: TUNE.ball.r, mass: TUNE.ball.mass });
  }
  resize() { for (const b of this.bobbles) { const t = b.big ? TUNE.bighead : TUNE.bobble; b.r = t.r; b.mass = t.mass; } if (this.ball) { const t = this.fx.beach ? TUNE.beach : TUNE.ball; this.ball.r = t.r; this.ball.mass = t.mass; } this.separate(); }
  // Eases apart anything overlapping. Only moves bodies: nobody gains speed and nothing makes a sound.
  separate() {
    if (!this.ball) return; const all = this.all, say = this.say, was = all.map(b => [b.vx, b.vy]); this.say = null;
    for (const b of all) b.vx = b.vy = 0;
    for (let n = 0; n < 40 && this.solve(all); n++);
    all.forEach((b, i) => { [b.vx, b.vy] = was[i]; }); this.say = say;
  }
  clearTurn() { this.fields = []; this.fx = {}; this.home = [-1, 1]; for (const b of this.bobbles) b.big = b.ghost = false; this.resize(); }
  startTurn() {
    this.clearTurn(); this.turn++; this.fresh = false;
    if (--this.untilBox <= 0) {
      const kinds = Object.keys(POWERS); this.box = { y: this.rnd() < .5 ? -BOX_Y : BOX_Y, x: 0, kind: kinds[Math.floor(this.rnd() * kinds.length)] };
      this.boxNo++; this.untilBox = TUNE.boxEvery[this.boxNo % TUNE.boxEvery.length]; this.fresh = true;
    }
  }
  canPlace(kind, x, y) { const r = PIECE[kind].r; return Math.abs(x) < AX - 70 && Math.abs(y) < AY - 22 && this.all.every(b => Math.hypot(b.x - x, b.y - y) > r + b.r + 2) && this.fields.every(f => Math.hypot(f.x - x, f.y - y) > r + PIECE[f.kind].r); }
  freeSpot(b) { for (let d = 0; d < 200; d += 6) for (let k = 0; k < 12; k++) { const x = Math.cos(k * Math.PI / 6) * d, y = Math.sin(k * Math.PI / 6) * d; if (Math.abs(y) < AY - 20 && this.all.every(o => o === b || Math.hypot(o.x - x, o.y - y) > o.r + b.r + 1) && this.fields.every(f => Math.hypot(f.x - x, f.y - y) > PIECE[f.kind].r + b.r + 1)) return [x, y]; } return [b.x, b.y]; }
  use(team, at = {}) {
    const k = this.hand[team], p = POWERS[k]; if (!p) return false;
    if (p.use === 'field') { if (!this.canPlace(k, at.x, at.y)) return false; this.fields.push({ kind: k, x: at.x, y: at.y, a: at.a ?? (team ? Math.PI : 0), team }); }
    else if (p.use === 'bobble') {
      const side = k === 'moveplayer' ? at.team ?? team : team, b = this.bobbles.find(q => q.team === side && q.i === at.i); if (!b) return false;
      if (k === 'bighead') { b.big = true; this.resize(); } else if (k === 'ghost') b.ghost = true; else [b.x, b.y] = this.freeSpot(b);
    }
    else if (k === 'beach') { this.fx.beach = true; this.resize(); } else if (k === 'bumpers') { this.fx.bumpers = true; this.separate(); }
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
    for (const b of all) this.touch(b);
    for (let n = 0; n < PASSES && this.solve(all); n++);
    const b = this.ball; if (Math.abs(b.x) > AX + b.r) { if (this.scored === null) this.scored = this.home[0] === Math.sign(b.x) ? 1 : 0; return true; }
    return this.resting;
  }
  // One collision pass. Walls go last so nothing ends a pass outside. Says whether anything was overlapping.
  solve(all) {
    this.busy = false;
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) this.knock(all[i], all[j]);
    for (const b of all) { this.solid(b); this.walls(b); }
    return this.busy;
  }
  move(b, dt) {
    b.x += b.vx * dt; b.y += b.vy * dt; if (b.skip > 0) b.skip -= dt; if (b.zip > 0) b.zip -= dt; if (b.hop > 0) b.hop -= dt; if (b.spin) { b.spin *= Math.exp(-TUNE.spin.fade * dt); if (Math.abs(b.spin) < .05) b.spin = 0; } const q = b.ball ? TUNE.ball : TUNE.bobble, beach = b.ball && this.fx.beach;
    if (b.z > 0 || b.vz > 0) { b.vz -= TUNE.grav * (beach ? .45 : 1) * dt; b.z += b.vz * dt; if (b.z <= 0) { b.z = 0; const up = -b.vz * (b.ball ? beach ? .75 : .5 : .15); b.vz = up > 25 ? up : 0; if (up > 25) this.say?.('land', b); } return; }
    const v = Math.hypot(b.vx, b.vy); if (!v) return; const n = Math.max(0, v * Math.exp(-q.drag * dt) - q.rub * dt) / v; b.vx *= n; b.vy *= n;
    if (b.spin) { const a = b.spin * TUNE.spin.curve * dt, c = Math.cos(a), s = Math.sin(a); [b.vx, b.vy] = [b.vx * c - b.vy * s, b.vx * s + b.vy * c]; }
  }
  knock(a, b) {
    if (!a.ball && !b.ball && (a.ghost || b.ghost)) return; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, gap = a.r + b.r - d; if (gap <= 0 || Math.abs(a.z - b.z) > 34) return;
    const nx = dx / d, ny = dy / d, ia = 1 / a.mass, ib = 1 / b.mass, rx = a.vx - b.vx, ry = a.vy - b.vy, speed = Math.hypot(rx, ry), part = ease(gap, speed) / (ia + ib); if (gap > .01) this.busy = true;
    a.x -= nx * part * ia; a.y -= ny * part * ia; b.x += nx * part * ib; b.y += ny * part * ib;
    const hit = rx * nx + ry * ny; if (hit <= 0) return; const slide = rx * ny - ry * nx, off = slide / speed * (a.r + b.r);
    const j = TUNE.hit * hit / (ia + ib), kick = b.ball && a.big ? TUNE.bighead.kick : 1;
    a.vx -= nx * j * ia; a.vy -= ny * j * ia; b.vx += nx * j * ib * kick; b.vy += ny * j * ib * kick; if (b.ball && this.fx.beach) b.vz = Math.max(b.vz, hit * .45);
    // A glancing hit drags the ball's skin round with it, but only as hard as the two are pressed together.
    if (b.ball) { const S = TUNE.spin, most = hit * .08; b.spin = clamp(b.spin + clamp((slide / b.r - b.spin) * S.grip, -most, most), -S.top, S.top); }
    this.say?.('knock', { x: a.x + nx * a.r, y: a.y + ny * a.r, hit, nx, ny, off, ball: !!b.ball, a, b });
  }
  // Pushes a body out of something solid along (nx, ny) and turns it round. spring(speed in) gives the speed out; corner marks a bumper.
  bounce(b, nx, ny, gap, spring, corner = null) {
    b.x += nx * gap; b.y += ny * gap; if (gap > .01) this.busy = true; const v = b.vx * nx + b.vy * ny; if (v >= 0) return;
    const out = spring(-v); b.vx += nx * (out - v); b.vy += ny * (out - v);
    if (b.spin) {
      const cap = Math.hypot(b.vx, b.vy), S = TUNE.spin, side = clamp(b.spin * b.r * S.wall, v * .45, -v * .45);
      b.vx -= ny * side; b.vy += nx * side; b.spin *= .55;
      const now = Math.hypot(b.vx, b.vy);
      if (now > cap && now > .01) { const k = cap / now; b.vx *= k; b.vy *= k; }
    }
    this.say?.(corner ? 'bumper' : 'wall', { x: b.x - nx * b.r, y: b.y - ny * b.r, hit: -v, b, corner });
  }
  round(b, x, y, r, e) { const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || .01, gap = r + b.r - d; if (gap > 0) this.bounce(b, dx / d, dy / d, gap, v => v * e); }
  // The corner bumper is a flat face across the corner. d runs out towards the corner, along runs across it.
  pad(b, e) {
    const p = padOf(this.fx.bumpers); if (b.z >= p.h) return; const sx = Math.sign(b.x) || 1, sy = Math.sign(b.y) || 1, u = Math.abs(b.x) - AX + ROUND, w = Math.abs(b.y) - AY + ROUND, d = (u + w) * HALF, along = (u - w) * HALF;
    if (d <= p.face - b.r || Math.abs(along) >= p.half + b.r) return;
    let out = d - p.face, side = along - clamp(along, -p.half, p.half), far = Math.hypot(out, side); if (out >= 0) { side = 0; far = -out; out = -1; } else { out /= far; side /= far; }
    const gap = b.r - far; if (gap <= 0) return;
    // The pop adds its own energy to whatever bounces back. It has to re-cock first, so a pinched body isn't fired over and over.
    const ready = b.hop <= 0, spring = v => ready ? Math.min(p.top, Math.hypot(v * p.back, speedToRoll(b.ball ? TUNE.ball : TUNE.bobble, p.pop))) : v * e, into = (b.vx * sx * (out + side) + b.vy * sy * (out - side)) < 0;
    this.bounce(b, sx * (out + side) * HALF, sy * (out - side) * HALF, ease(gap, Math.hypot(b.vx, b.vy)), spring, ready ? [sx, sy] : null); if (into && ready) b.hop = .15;
  }
  // Things that act on whatever touches them, once per step: the box and the field power-ups.
  touch(b) {
    const box = this.box; if (box && !b.ball && this.scored === null && b.z < 30 && Math.hypot(b.x - box.x, b.y - box.y) < b.r + 19) { this.hand[b.team] = this.picked[b.team] = box.kind; this.box = null; this.say?.('box', { ...box, b }); }
    for (const f of this.fields) {
      const p = PIECE[f.kind], dx = b.x - f.x, dy = b.y - f.y;
      if (f.kind === 'boost') { const v = Math.hypot(b.vx, b.vy); if (b.zip <= 0 && b.z < 4 && v > 12 && Math.hypot(dx, dy) < p.r + b.r * .4) { const n = Math.min(TUNE.boost.top, Math.max(v * TUNE.boost.times, TUNE.boost.least)), c = Math.cos(f.a), s = Math.sin(f.a); b.vx = c * n; b.vy = s * n; b.zip = .4; this.say?.('boost', b); } }
      else if (f.kind === 'goo' && b.z < 4 && Math.hypot(dx, dy) < p.r + b.r * .4) { if (Math.hypot(b.vx, b.vy) > 20) this.say?.('goo', b); b.vx = b.vy = b.vz = 0; if (b.ball) b.spin = 0; }
    }
  }
  // A ramp is a plain slope. Whatever is on it follows the surface, so it only ever trades speed for height.
  climb(b, p, c, s, top) {
    const e = b.vx ** 2 + b.vy ** 2 + b.vz ** 2, pay = e ? Math.sqrt(Math.max(0, 1 - 2 * TUNE.grav * Math.max(0, top - b.z - .05) / e)) : 0; b.z = top; b.vx *= pay; b.vy *= pay; b.vz *= pay;
    const on = b.vx * c + b.vy * s, k = p.h / (p.hx * 2), len = Math.hypot(1, k), into = b.vz - on * k; if (into >= 0) return;
    if (on > 120 && b.skip <= 0) { b.skip = .35; this.say?.('ramp', b); }
    const along = (on + b.vz * k) / len, flat = along / len - on; b.vx += c * flat; b.vy += s * flat; b.vz = along * k / len;
  }
  // Ramps and Blocks: turned rectangles you bounce off, except up the low end of a ramp.
  solid(b) {
    for (const f of this.fields) {
      const p = PIECE[f.kind]; if (!p.hx || b.z > p.h) continue;
      const dx = b.x - f.x, dy = b.y - f.y, c = Math.cos(f.a), s = Math.sin(f.a), lx = dx * c + dy * s, ly = -dx * s + dy * c, qx = clamp(lx, -p.hx, p.hx), qy = clamp(ly, -p.hy, p.hy); let ox = lx - qx, oy = ly - qy, d = Math.hypot(ox, oy); if (d >= b.r) continue;
      const v = Math.hypot(b.vx, b.vy);
      if (f.kind === 'ramp') { const top = (qx + p.hx) / (p.hx * 2) * p.h; if (b.z > top) continue; if (top - b.z < 8) { if (d < .01) this.climb(b, p, c, s, top); continue; } }
      if (d < .01) { const px = p.hx - Math.abs(lx), py = p.hy - Math.abs(ly); if (px < py) { ox = Math.sign(lx) || 1; oy = 0; d = -px; } else { ox = 0; oy = Math.sign(ly) || 1; d = -py; } } else { ox /= d; oy /= d; }
      this.bounce(b, ox * c - oy * s, ox * s + oy * c, ease(b.r - d, v), q => q * .85);
    }
  }
  walls(b) {
    const e = (b.ball ? TUNE.ball : TUNE.bobble).bounce, back = v => v * e; this.pad(b, e);
    const u = Math.abs(b.x) - AX + ROUND, w = Math.abs(b.y) - AY + ROUND, far = Math.hypot(u, w);
    if (u > 0 && w > 0 && far > ROUND - b.r) this.bounce(b, -Math.sign(b.x) * u / far, -Math.sign(b.y) * w / far, far - ROUND + b.r, back);
    if (b.z < GOAL_H) for (const [x, y] of POSTS) this.round(b, x, y, 4, .8);
    if (Math.abs(b.y) > AY - b.r) this.bounce(b, 0, -Math.sign(b.y), Math.abs(b.y) - AY + b.r, back);
    const ax = Math.abs(b.x), ay = Math.abs(b.y);
    if (ax > AX + 2 || ax > AX - b.r && ay < GOAL_W && b.z < GOAL_H) {
      if (ax > AX && ay > GOAL_W - b.r) this.bounce(b, 0, -Math.sign(b.y), ay - GOAL_W + b.r, back);
      if (ax > AX + DEEP - b.r) this.bounce(b, -Math.sign(b.x), 0, ax - AX - DEEP + b.r, b.ball ? v => v * .25 : back);
    } else if (ax > AX - b.r) this.bounce(b, -Math.sign(b.x), 0, ax - AX + b.r, back);
  }
  settle() {
    if (this.scored === null) for (const b of this.all) b.vx = b.vy = b.vz = b.z = b.skip = b.zip = b.hop = 0;
    if (this.scored === null) this.ball.spin = 0;
    const M = MODES[this.mode], s = this.score;
    if (this.scored !== null) { s[this.scored]++; if (s[this.scored] >= M.goals || this.golden) { this.winner = this.scored; return 'end'; } }
    if (this.turn >= M.turns && !this.golden) { if (s[0] !== s[1]) { this.winner = s[0] > s[1] ? 0 : 1; return 'end'; } this.golden = true; return 'golden'; }
    return this.scored !== null ? 'goal' : 'turn';
  }
}
