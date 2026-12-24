// The computer player. It tries out moves with the real rules and keeps the best.
import { TUNE, AX, GOAL_W, POWERS } from './rules.js';

export const BOTS = {
  easy: { name: 'Easy', tries: 10, miss: .3, check: 1 },
  normal: { name: 'Normal', tries: 60, miss: .1, check: 2 },
  hard: { name: 'Hard', tries: 220, miss: .02, check: 4 },
};

const R = (a = 1) => (Math.random() * 2 - 1) * a;
const unit = (x, y, p = 1) => { const l = Math.hypot(x, y) || 1; return [x / l * p, y / l * p]; };

function towards(b, x, y) { const d = Math.hypot(x - b.x, y - b.y); return unit(x - b.x, y - b.y, Math.min(1, d / 320 + .12)); }
function shot(m, b, aimY) { const g = -m.home[b.team] * AX, k = m.ball, [ux, uy] = unit(g - k.x, aimY - k.y), rr = b.r + k.r - 2; return unit(k.x - ux * rr - b.x, k.y - uy * rr - b.y, .75 + Math.random() * .25); }

function idea(m, team) {
  const own = m.home[team] * AX, k = m.ball;
  return m.bobbles.filter(b => b.team === team).map(b => {
    const q = Math.random();
    if (q < .42) return shot(m, b, R(GOAL_W * .8));
    if (q < .57) return towards(b, own * .86, k.y * .35 + R(20));
    if (q < .67) return towards(b, (own + k.x) / 2, k.y / 2 + R(30));
    if (q < .8 && m.box) return towards(b, m.box.x, m.box.y);
    if (q < .92) return unit(R(), R(), Math.random());
    return [0, 0];
  });
}

function guess(m, team, n) {
  return m.bobbles.filter(b => b.team === team).map(b =>
    n === 0 ? [0, 0] : n % 2 && Math.hypot(b.x - m.ball.x, b.y - m.ball.y) > 230 ? [0, 0] : shot(m, b, R(GOAL_W * .6))
  );
}

function rate(m, team, mine, theirs) {
  const s = m.clone(), had = s.hand[team];
  s.launch(team ? [theirs, mine] : [mine, theirs]);
  while (!s.step());
  if (s.scored !== null) return s.scored === team ? 1000 - s.t * 10 : -1000;
  const own = -(team ? -1 : 1), k = s.ball, us = s.bobbles.filter(b => b.team === team), them = s.bobbles.filter(b => b.team !== team);
  const near = l => Math.min(...l.map(b => Math.hypot(b.x + own * -12 - k.x, b.y - k.y)));
  const back = us.some(b => (b.x - k.x) * own > 0 && Math.abs(b.y) < GOAL_W) ? 40 : 0;
  return -k.x * own * .55 + back - near(us) * .25 + near(them) * .15 + (s.picked[team] ? had ? 10 : 55 : 0) - (s.picked[1 - team] ? 45 : 0);
}

export function think(m, team, level) {
  const L = BOTS[level], seen = [];
  for (let n = 0; n < L.tries; n++) {
    const p = n ? idea(m, team) : guess(m, team, 2);
    seen.push([rate(m, team, p, guess(m, 1 - team, 0)), p]);
  }
  seen.sort((a, b) => b[0] - a[0]);
  let best = seen[0];
  if (L.check > 1) {
    const tests = Array.from({ length: L.check }, (_, n) => guess(m, 1 - team, n + 1));
    let top = -1e9;
    for (const [v, p] of seen.slice(0, 10)) {
      const a = (v + tests.reduce((t, g) => t + rate(m, team, p, g), 0)) / (L.check + 1);
      if (a > top) { top = a; best = [a, p]; }
    }
  }
  return best[1].map(([x, y]) => [x + R(L.miss), y + R(L.miss)]);
}

// think() without freezing the page. Falls back to thinking right here if there are no workers, or ours breaks.
let worker = null, asked = 0;
const waiting = new Map();
function broken() { worker?.terminate(); worker = false; for (const w of waiting.values()) w.here(); waiting.clear(); }
function hire() {
  if (worker !== null) return worker;
  if (typeof Worker === 'undefined') return worker = false;
  try {
    worker = new Worker(new URL('./bot-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: { id, plan } }) => { waiting.get(id)?.done(plan); waiting.delete(id); };
    worker.onerror = worker.onmessageerror = broken;
  } catch { worker = false; }
  return worker;
}
export function thinkAsync(m, team, level) {
  const match = m.clone();
  return new Promise((done, fail) => {
    const here = () => { try { done(think(match, team, level)); } catch (e) { fail(e); } }, w = hire(); if (!w) return here();
    const id = ++asked; waiting.set(id, { done, here });
    try { w.postMessage({ id, match, team, level, tune: TUNE }); } catch { broken(); }
  });
}

// Move Player: if one of theirs is on the ball near our goal, send them away. Otherwise bring our furthest player back into it.
function whoToMove(m, team, us) {
  const own = m.home[team], b = m.ball, far = q => Math.hypot(q.x - b.x, q.y - b.y);
  const threat = m.bobbles.filter(q => q.team !== team && q.x * own > 60).sort((p, q) => far(p) - far(q))[0];
  return b.x * own > 60 && threat && far(threat) < 170 ? threat : us[us.length - 1];
}

export function botUse(m, team) {
  const k = m.hand[team]; if (!k) return null;
  const own = m.home[team], b = m.ball, us = m.bobbles.filter(q => q.team === team).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y)), danger = b.x * own;
  if ((k === 'moveball' || k === 'swap') && danger < 60) return null;
  if (POWERS[k].use === 'bobble') { const q = k === 'moveplayer' ? whoToMove(m, team, us) : us[0]; return m.use(team, { i: q.i, team: q.team }) ? k : null; }
  if (POWERS[k].use === 'now') return m.use(team) ? k : null;
  const guard = k === 'goo' || k === 'block', gx = (guard ? own : -own) * AX;
  for (let n = 0; n < 30; n++) {
    const f = .25 + Math.random() * .4, x = b.x + (gx - b.x) * f, y = b.y * (1 - f) + R(n * 3);
    if (m.use(team, { x, y, a: Math.atan2(-y, gx - x) })) return k;
  }
  return null;
}
