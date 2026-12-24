import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, AX, AY } from '../src/rules.js';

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
