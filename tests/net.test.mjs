import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

function connectWs(port) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const queue = [];
    const waiters = [];
    ws.onmessage = e => {
      const msg = JSON.parse(e.data);
      if (waiters.length) waiters.shift()(msg);
      else queue.push(msg);
    };
    ws.onopen = () => resolve({
      ws,
      send: o => ws.send(JSON.stringify(o)),
      next: (pred = () => true) => new Promise((res, rej) => {
        const timer = setTimeout(() => rej(new Error('timeout waiting for ws message')), 3000);
        const pull = () => {
          while (queue.length) {
            const m = queue.shift();
            if (pred(m)) { clearTimeout(timer); return res(m); }
          }
          waiters.push(m => {
            if (pred(m)) { clearTimeout(timer); res(m); }
            else pull();
          });
        };
        pull();
      }),
      close: () => ws.close(),
    });
    ws.onerror = reject;
  });
}

test('multiplayer room supports 1v1 and 2vCPU co-op with bench seats', async () => {
  const port = 3456 + Math.floor(Math.random() * 400);
  const proc = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('server did not start')), 3000);
    proc.stdout.on('data', d => { if (String(d).includes('running')) { clearTimeout(t); resolve(); } });
  });

  try {
    const p1 = await connectWs(port);
    const p2 = await connectWs(port);

    // Players start on the bench (seat -1)
    p1.send({ type: 'create', name: 'Alice', club: 'beetle', mode: 'scrimmage' });
    const r1 = await p1.next(m => m.type === 'room');
    assert.equal(r1.code.length, 4);
    assert.equal(r1.players[0].seat, -1);

    p2.send({ type: 'join', code: r1.code, name: 'Bob' });
    const r2 = await p2.next(m => m.type === 'room' && m.players.length === 2);
    assert.equal(r2.players[1].seat, -1);

    // Both join Left (seat 0) for 2vCPU co-op
    p1.send({ type: 'seat', side: 0 });
    p2.send({ type: 'seat', side: 0 });
    await p2.next(m => m.type === 'room' && m.players.filter(p => p.seat === 0).length === 2);

    // Host starts 2vCPU match
    p1.send({ type: 'start' });
    const [s1, s2] = await Promise.all([
      p1.next(m => m.type === 'match_start'),
      p2.next(m => m.type === 'match_start'),
    ]);
    assert.equal(s1.seed, s2.seed);
    assert.deepEqual(s1.seats[0][0].cars, [0, 1]);
    assert.deepEqual(s1.seats[0][1].cars, [2, 3]);
    assert.equal(s1.seats[1].length, 0); // CPU side

    // Formations (p1 for Left, host for CPU Right)
    p1.send({ type: 'form', side: 0, form: 'forward' });
    p1.send({ type: 'form', side: 1, form: 'zone' });
    const [k1, k2] = await Promise.all([
      p1.next(m => m.type === 'kickoff'),
      p2.next(m => m.type === 'kickoff'),
    ]);
    assert.deepEqual(k1.forms, ['forward', 'zone']);
    assert.deepEqual(k2.forms, ['forward', 'zone']);

    // Placed arrows show for the teammate before anyone locks in
    p1.send({ type: 'aim', turn: 1, plan: [[.5, 0], null, null, null] });
    const mate = await p2.next(m => m.type === 'mate_plan');
    assert.deepEqual([mate.turn, mate.plan], [1, [[.5, 0], null, null, null]]);

    // Turn 1: p1 submits cars 0-1, p2 submits cars 2-3 -> server asks host for bot_plan -> merged launch
    p1.send({ type: 'plan', turn: 1, plan: [[.5, 0], [.4, .1], null, null] });
    p2.send({ type: 'plan', turn: 1, plan: [null, null, [.3, -.1], [.2, 0]] });
    const need = await p1.next(m => m.type === 'need_bot');
    assert.equal(need.side, 1);
    p1.send({ type: 'bot_plan', turn: 1, plan: [[-.5, 0], null, null, null] });

    const [l1, l2] = await Promise.all([
      p1.next(m => m.type === 'launch'),
      p2.next(m => m.type === 'launch'),
    ]);
    assert.deepEqual(l1.plans[0], [[.5, 0], [.4, .1], [.3, -.1], [.2, 0]]);
    assert.deepEqual(l1.plans[1], [[-.5, 0], null, null, null]);
    assert.deepEqual(l1.plans, l2.plans);

    p1.close();
    p2.close();
  } finally {
    proc.kill();
  }
});
