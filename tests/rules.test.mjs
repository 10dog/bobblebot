import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNE, Match, AX, AY, ROUND, HALF, STEP, CORNERS, PIECE, padOf, speedToRoll } from '../src/rules.js';
import { think, thinkAsync, botUse } from '../src/bot.js';

test('deterministic simulation: identical seeds and plans yield identical end state', () => {
  const run = () => {
    const m = new Match('qualifier', 42);
    m.kickoff('forward', 'box');
    m.startTurn();
    m.launch([
      [[1, 0], [0.8, 0.2], [0.9, -0.1], [0.5, 0.5]],
      [[-1, 0], [-0.7, -0.3], [-0.8, 0.2], [-0.4, 0]],
    ]);
    while (!m.step());
    return { ball: m.ball, bobbles: m.bobbles, scored: m.scored, t: m.t };
  };
  assert.deepEqual(run(), run());
});

test('all bodies stay finite and inside arena bounds during a full-power turn', () => {
  const m = new Match('qualifier', 7);
  m.kickoff('option', 'zone');
  m.startTurn();
  m.launch([
    [[1, 0.2], [1, -0.2], [1, 0], [0.8, 0.6]],
    [[-1, -0.1], [-1, 0.3], [-0.9, 0], [-0.7, -0.5]],
  ]);
  for (let i = 0; i < 1200; i++) {
    const done = m.step();
    for (const b of m.all) {
      assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.z));
      assert.ok(Number.isFinite(b.vx) && Number.isFinite(b.vy) && Number.isFinite(b.vz));
      assert.ok(Math.abs(b.y) <= AY + 5);
    }
    if (done) break;
  }
});

test('goal detection triggers when ball crosses the goal line', () => {
  const m = new Match('scrimmage', 1);
  m.kickoff('forward', 'zone');
  m.startTurn();
  m.ball.x = AX - 5;
  m.ball.y = 0;
  m.ball.vx = 400;
  m.ball.vy = 0;
  m.t = 0;
  m.scored = null;
  let scored = false;
  for (let i = 0; i < 120; i++) {
    if (m.step() && m.scored !== null) {
      scored = true;
      break;
    }
  }
  assert.equal(scored, true);
  assert.equal(m.scored, 0);
});

// A match with every body parked out of the way, ready for the test to place what it needs.
function lab() {
  const m = new Match('qualifier', 1);
  m.kickoff('forward', 'box');
  m.launch([[], []]);
  m.bobbles.forEach((b, i) => { b.x = -150 + i * 42; b.y = 0; });
  m.ball.x = 0; m.ball.y = -120;
  return m;
}
const speed = b => Math.hypot(b.vx, b.vy);
const overlap = (a, b) => a.r + b.r - Math.hypot(a.x - b.x, a.y - b.y);

// Runs a body straight into the bottom right corner. Returns its exit speed and how far it got back out.
function intoCorner(b, m, v, big = false) {
  const d = padOf(big).face - b.r - 2;
  m.fx.bumpers = big;
  b.x = AX - ROUND + d * HALF; b.y = AY - ROUND + d * HALF;
  b.vx = b.vy = v * HALF;
  const x = b.x, y = b.y;
  let exit = 0, far = 0;
  m.say = k => { if (k === 'bumper') exit = 1; };
  for (let i = 0; i < 900; i++) {
    m.step();
    if (exit === 1) exit = speed(b);
    if (exit && speed(b) < 5) break;
    far = Math.max(far, Math.hypot(b.x - x, b.y - y));
  }
  return { exit, far };
}

test('a full-power robot stops cleanly in 1.5 to 1.8 seconds, and the ball outrolls it', () => {
  const m = lab(), b = m.bobbles[0];
  Object.assign(b, { x: -250, y: 110, vx: TUNE.launch });
  while (speed(b) > 5) m.step();
  assert.ok(m.t > 1.5 && m.t < 1.8, `stopped after ${m.t}`);
  assert.ok(speedToRoll(TUNE.ball, 100) < speedToRoll(TUNE.bobble, 100) * .6);
});

test('a slow touch on a corner bumper pops out 15 to 25% of the pitch', () => {
  for (const pick of [m => m.ball, m => m.bobbles[0]]) {
    const m = lab(), { far } = intoCorner(pick(m), m, 40);
    assert.ok(far > AX * 2 * .15 && far < AY * 2 * .26, `reached ${far}`);
  }
});

test('bumper exits are capped, never add speed to a hard hit, and Big Bumpers pop harder', () => {
  for (const pick of [m => m.ball, m => m.bobbles[0]]) for (const v of [40, 200, 500, 900]) {
    const a = lab(), b = lab(), small = intoCorner(pick(a), a, v), big = intoCorner(pick(b), b, v, true);
    assert.ok(small.exit <= TUNE.pad.top + 1 && big.exit <= TUNE.pad.bigTop + 1, `${v}: ${small.exit} ${big.exit}`);
    assert.ok(big.exit > small.exit * 1.2, `${v}: big ${big.exit}, small ${small.exit}`);
    if (v >= 500) assert.ok(small.exit < v);
  }
});

test('corner bumpers never teleport a body', () => {
  // Sweep into every corner from many angles. Nothing may move further in a step than its speed allows, plus a small ease-out.
  for (const big of [false, true]) for (const [sx, sy] of CORNERS) for (let k = 0; k <= 12; k++) {
    const m = lab(), b = k % 2 ? m.ball : m.bobbles[0], a = k / 12 * Math.PI / 2;
    m.fx.bumpers = big;
    Object.assign(b, { x: sx * (AX - 90), y: sy * (AY - 90), vx: sx * Math.cos(a) * 500, vy: sy * Math.sin(a) * 500 });
    for (let i = 0; i < 200; i++) {
      const { x, y } = b, v = speed(b);
      m.step();
      assert.ok(Math.hypot(b.x - x, b.y - y) <= v * STEP * 2 + 6.1, `jumped ${Math.hypot(b.x - x, b.y - y)}`);
    }
  }
});

test('Big Bumpers growing next to a body push it straight out, not sideways', () => {
  const m = lab(), b = m.bobbles[0], off = 34 * HALF;
  Object.assign(b, { x: AX - ROUND + off, y: AY - ROUND + off });
  const { x, y } = b;
  m.hand[0] = 'bumpers';
  assert.ok(m.use(0));
  const dx = b.x - x, dy = b.y - y;
  assert.ok(Math.abs(dx - dy) < .5, `went sideways ${dx} ${dy}`);
  assert.ok(Math.hypot(dx, dy) < TUNE.pad.bigOut);
  assert.equal(speed(b), 0);
});

test('a body in the air clears a corner bumper that would stop it on the ground', () => {
  const run = z => {
    const m = lab(), b = m.bobbles[0], hits = [];
    Object.assign(b, { x: AX - ROUND, y: AY - ROUND, vx: 200, vy: 200, z, vz: 0 });
    m.say = k => hits.push(k);
    for (let i = 0; i < 24; i++) m.step();
    return hits.includes('bumper');
  };
  assert.equal(run(0), true);
  assert.equal(run(90), false);
});

test('pile-ups and wall pinches leave nothing overlapping', () => {
  const m = lab(), [a, b, c] = m.bobbles;
  Object.assign(a, { x: -60, y: 120, vx: 600 });
  Object.assign(b, { x: 60, y: 120, vx: -600 });
  Object.assign(c, { x: 0, y: 70, vy: 600 });
  Object.assign(m.ball, { x: 0, y: AY - m.ball.r - 1 });
  for (let i = 0; i < 300; i++) {
    m.step();
    for (let p = 0; p < 9; p++) for (let q = p + 1; q < 9; q++) assert.ok(overlap(m.all[p], m.all[q]) < 1.5, `${overlap(m.all[p], m.all[q])} at step ${i}`);
    for (const o of m.all) assert.ok(Math.abs(o.y) <= AY - o.r + .01);
  }
});

test('Big Head and Beach Ball ease neighbours apart without giving them speed', () => {
  const m = lab(), [a, b] = m.bobbles;
  Object.assign(b, { x: a.x + a.r + b.r + 1, y: a.y });
  Object.assign(m.ball, { x: a.x, y: a.y + a.r + m.ball.r + 1 });
  m.hand = ['bighead', 'beach'];
  assert.ok(m.use(0, { i: a.i }) && m.use(1));
  assert.ok(overlap(a, b) < .1 && overlap(a, m.ball) < .1);
  assert.ok(m.all.every(o => speed(o) === 0));
});

test('off-centre hits spin the ball, each way round, and a dead-centre hit does not', () => {
  const hit = side => {
    const m = lab(), a = m.bobbles[0];
    Object.assign(m.ball, { x: 0, y: 110 });
    Object.assign(a, { x: -60, y: 110 + side, vx: 500 });
    for (let i = 0; i < 20; i++) m.step();
    return m.ball.spin;
  };
  assert.equal(hit(0), 0);
  assert.ok(Math.abs(hit(12)) > 3 && Math.abs(hit(12)) <= TUNE.spin.top);
  assert.ok(Math.abs(hit(12) + hit(-12)) < 1e-9);
});

test('spin bends the roll and changes the angle off a wall and a bumper', () => {
  const roll = spin => { const m = lab(); Object.assign(m.ball, { x: -200, y: 60, vx: 250, spin }); for (let i = 0; i < 100; i++) m.step(); return Math.atan2(m.ball.vy, m.ball.vx); };
  assert.equal(roll(0), 0);
  assert.ok(roll(15) > .05 && roll(15) < .4 && Math.abs(roll(15) + roll(-15)) < 1e-9);

  const wall = spin => { const m = lab(); Object.assign(m.ball, { x: 100, y: 190, vy: 300, spin }); for (let i = 0; i < 20; i++) m.step(); return m.ball.vx; };
  assert.ok(Math.abs(wall(0)) < 1e-9);
  // Rolling towards +y with positive spin, the skin rubs the wall towards -x, so the wall shoves the ball to +x.
  assert.ok(wall(15) > 20 && wall(-15) < -20);

  const pad = spin => { const m = lab(), b = m.ball; Object.assign(b, { x: AX - ROUND, y: AY - ROUND, vx: 200, vy: 200, spin }); for (let i = 0; i < 30; i++) m.step(); return Math.atan2(b.vy, b.vx); };
  assert.ok(Math.abs(pad(15) - pad(0)) > .1);

  // Spin bends the wall bounce angle without ever increasing total ball speed.
  const m2 = lab();
  Object.assign(m2.ball, { x: 80, y: AY - m2.ball.r - 1, vx: 300, vy: 220, spin: 24 });
  const before = speed(m2.ball);
  for (let i = 0; i < 6; i++) m2.step();
  assert.ok(speed(m2.ball) <= before, `wall spin sped ball up: ${before} -> ${speed(m2.ball)}`);
});

test('a spinning ball is still deterministic, and a clone plays out the same', () => {
  const m = new Match('qualifier', 9);
  m.kickoff('option', 'rush');
  m.startTurn();
  m.launch([[[1, .3], [.9, .1], [1, -.3], [1, 0]], [[-1, .2], [-1, -.1], [-.9, .4], [-1, 0]]]);
  const c = m.clone();
  let spun = 0;
  while (!m.step()) spun = Math.max(spun, Math.abs(m.ball.spin));
  while (!c.step());
  assert.ok(spun > 0);
  assert.deepEqual(c.all, m.all);
});

test('Move Player can move an opponent; the other player powers still cannot touch one', () => {
  const m = lab(), foe = m.bobbles.find(b => b.team === 1 && b.i === 2), mine = m.bobbles.find(b => b.team === 0 && b.i === 2);
  Object.assign(foe, { x: -250, y: 100 });
  const at = [mine.x, mine.y];
  m.hand[0] = 'moveplayer';
  assert.ok(m.use(0, { i: 2, team: 1 }));
  assert.ok(Math.hypot(foe.x, foe.y) < 80);
  assert.deepEqual([mine.x, mine.y], at);
  assert.equal(m.hand[0], null);

  m.hand[0] = 'bighead';
  assert.ok(m.use(0, { i: 2, team: 1 }));
  assert.ok(mine.big && !foe.big);
});

test('Move Ball and Move Player never land on a placed piece', () => {
  for (const kind of Object.keys(PIECE)) {
    const m = lab();
    m.bobbles.forEach((b, i) => { b.x = -280; b.y = -150 + i * 40; });
    m.fields.push({ kind, x: 0, y: 0, a: .4, team: 0 });
    m.hand = ['moveball', 'moveplayer'];
    assert.ok(m.use(0) && m.use(1, { i: 0 }));
    for (const b of [m.ball, m.bobbles[4]]) assert.ok(Math.hypot(b.x, b.y) > PIECE[kind].r + b.r, `${kind} at ${b.x},${b.y}`);
  }
});

test('Block is a square a little smaller than a robot, and solid', () => {
  const { hx, hy } = PIECE.block;
  assert.equal(hx, hy);
  assert.ok(hx < TUNE.bobble.r && hx > TUNE.bobble.r * .75);
  const m = lab(), b = m.bobbles[0];
  m.fields.push({ kind: 'block', x: 0, y: 110, a: 0, team: 0 });
  Object.assign(b, { x: -100, y: 110, vx: 600 });
  for (let i = 0; i < 200; i++) { m.step(); assert.ok(b.x <= -hx - b.r + .01); }
});

test('Ramp never speeds anything up, from any side or angle', () => {
  const energy = b => (b.vx ** 2 + b.vy ** 2 + b.vz ** 2) / 2 + TUNE.grav * b.z;
  for (const ball of [true, false]) for (const v of [80, 200, 400, 600, 950]) for (let turn = 0; turn < 24; turn++) for (const side of [-14, 0, 14]) {
    const m = lab(), b = ball ? m.ball : m.bobbles[0], a = turn * Math.PI / 12, c = Math.cos(a), s = Math.sin(a);
    m.bobbles.forEach((o, i) => { o.x = -300; o.y = -150 + i * 40; });
    if (!ball) Object.assign(m.ball, { x: 300, y: 150 });
    m.fields.push({ kind: 'ramp', x: 0, y: 0, a: 0, team: 0 });
    Object.assign(b, { x: -c * 70 - s * side, y: -s * 70 + c * side, vx: c * v, vy: s * v });
    let was = energy(b);
    for (let i = 0; i < 60; i++) { m.step(); if (Math.abs(b.x) > 200 || Math.abs(b.y) > 180) break; const now = energy(b); assert.ok(now <= was * 1.03 + 60, `${ball} ${v} ${turn} ${side}: ${was} to ${now}`); was = Math.min(was, now); assert.ok(Math.hypot(b.vx, b.vy) <= v + 1, `faster: ${ball} ${v} ${turn} ${side}`); }
  }
});

test('Ramp carries a fast ball up and over, and a slow one rolls back down', () => {
  const run = v => { const m = lab(), b = m.ball; m.bobbles.forEach((o, i) => { o.x = -300; o.y = -150 + i * 40; }); m.fields.push({ kind: 'ramp', x: 0, y: 0, a: 0, team: 0 }); Object.assign(b, { x: -60, y: 0, vx: v }); let high = 0; for (let i = 0; i < 240; i++) { m.step(); high = Math.max(high, b.z); } return { x: b.x, high }; };
  const fast = run(400), slow = run(110);
  assert.ok(fast.x > 60 && fast.high > PIECE.ramp.h, JSON.stringify(fast));
  assert.ok(slow.x < -23 && slow.high < PIECE.ramp.h, JSON.stringify(slow));
});

test('the bot sends away an opponent on the ball near its goal, and thinks without a Worker', async () => {
  const m = lab();
  Object.assign(m.ball, { x: 230, y: 0 });
  Object.assign(m.bobbles[1], { x: 200, y: 40 });
  m.hand[1] = 'moveplayer';
  assert.equal(botUse(m, 1), 'moveplayer');
  assert.ok(Math.hypot(m.bobbles[1].x, m.bobbles[1].y) < 80);
  for (const plan of [think(m, 1, 'easy'), await thinkAsync(m, 1, 'easy')]) assert.ok(plan.length === 4 && plan.flat().every(Number.isFinite));
});
