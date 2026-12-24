// Debug panel: hitboxes, forecast, live TUNE sliders, and turn redo tools (D key).
import { TUNE, AX, AY, GOAL_W, DEEP, ROUND, padOf, POWERS, PIECE, HALF, POSTS } from './rules.js';
import { TAU } from './bots.js';
import { flat, P, px, line } from './stage.js';

export const DBG = { on: false, boxes: true, forecast: true, paths: true, freeze: false, move: false, speed: 1, key: '', guess: null, trail: [], hits: [], text: '' };
const flatDeg = (x, y) => { const [u, v] = flat(x, y); return (Math.atan2(-v, u) * 180 / Math.PI + 360) % 360; };
const deg = (x, y) => `${Math.round(flatDeg(x, y) * 10) / 10}°`;

export function debugReset() { DBG.key = ''; DBG.guess = null; DBG.trail = []; DBG.hits = []; }
export function debugHit(d, m) { DBG.hits.push({ ...d, av: [d.a.vx, d.a.vy], bv: [d.b.vx, d.b.vy], a: d.a, b: d.b, t: m.t }); if (DBG.hits.length > 40) DBG.hits.shift(); }
export function debugTrail(m) { const n = DBG.trail.length; if (!n || m.t - DBG.trail[n - 1].t > .025) DBG.trail.push({ t: m.t, at: m.all.map(b => [b.x, b.y, b.z]) }); }

export function debugGuess(m, plans) {
  const key = JSON.stringify([TUNE, plans, m.fields, m.fx, m.all.map(b => [b.x, b.y, b.r])]); if (key === DBG.key) return; DBG.key = key;
  const c = m.clone(), path = []; let first = null; c.say = (k, d) => { if (k === 'knock' && d.ball && !first) first = { ...d, bv: [d.b.vx, d.b.vy] }; }; c.launch(plans);
  for (let i = 0, end = false; !end && i < 1000; i++) { if (i % 3 === 0) path.push(c.all.map(b => [b.x, b.y, b.z])); end = c.step(); } DBG.guess = { path, first, scored: c.scored };
}

const offText = d => { const o = Math.round(d.off * 10) / 10; return Math.abs(o) < .5 ? 'dead centre' : `${Math.abs(o)} off centre`; };
export function debugDraw(g, m, plans, phase, who, sel, colour) {
  const at = (x, y, z = 0) => P(x, y, z), dots = (pts, c, w) => { for (const p of pts) px(g, ...at(...p), w, w, c); };
  const loop = (pts, c, shut = true) => pts.forEach((p, i) => { if (i || shut) line(g, at(...pts.at(i - 1)), at(...p), 1, c); }), circle = (x, y, r, c, z = 0) => loop(Array.from({ length: 28 }, (_, i) => [x + Math.cos(i / 28 * TAU) * r, y + Math.sin(i / 28 * TAU) * r, z]), c);
  const mine = phase === 'plan', shown = mine ? [0, 1].map(t => t === who ? plans[t] : []) : plans; if (mine || phase === 'show') debugGuess(m, shown);
  if (DBG.boxes) {
    const p = padOf(m.fx.bumpers), W1 = '#73bed3';
    for (const s of [-1, 1]) {
      loop([[-AX + ROUND, AY * s], [AX - ROUND, AY * s]], W1, false);
      loop([[AX * s, -AY + ROUND], [AX * s, -GOAL_W], [(AX + DEEP) * s, -GOAL_W], [(AX + DEEP) * s, GOAL_W], [AX * s, GOAL_W], [AX * s, AY - ROUND]], W1, false);
      for (const q of [-1, 1]) {
        const c = (u, w) => [s * (AX - ROUND + u), q * (AY - ROUND + w)];
        loop(Array.from({ length: 9 }, (_, i) => c(Math.cos(i / 8 * TAU / 4) * ROUND, Math.sin(i / 8 * TAU / 4) * ROUND)), W1, false);
        loop([-1, 1].map(k => c((p.face + k * p.half) * HALF, (p.face - k * p.half) * HALF)), '#e8c170', false);
      }
    }
    for (const [x, y] of POSTS) circle(x, y, 4, '#e8c170');
    if (m.box) circle(m.box.x, m.box.y, 19, '#e8c170');
    for (const f of m.fields) {
      const q = PIECE[f.kind], c = Math.cos(f.a || 0), s = Math.sin(f.a || 0);
      if (q.hx) loop([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [f.x + i * q.hx * c - j * q.hy * s, f.y + i * q.hx * s + j * q.hy * c]), '#e8c170');
      else circle(f.x, f.y, q.r, '#e8c170');
      if (f.kind === 'boost') line(g, at(f.x, f.y), at(f.x + c * 60, f.y + s * 60), 1, '#e8c170');
    }
  }
  const tint = i => i === m.all.length - 1 ? '#ebede9' : colour(m.all[i].team);
  if (DBG.guess && DBG.forecast) m.all.forEach((b, i) => { const a = DBG.guess.path.map(f => f[i]); if (Math.hypot(a.at(-1)[0] - a[0][0], a.at(-1)[1] - a[0][1]) > 1) { dots(a, tint(i), 2); circle(a.at(-1)[0], a.at(-1)[1], b.r, tint(i)); } });
  if (!mine && DBG.paths) m.all.forEach((b, i) => loop(DBG.trail.map(f => f.at[i]), tint(i), false));
  for (const d of mine || !DBG.paths ? [] : DBG.hits) { line(g, at(d.x - d.nx * 14, d.y - d.ny * 14), at(d.x + d.nx * 14, d.y + d.ny * 14), 1, '#df84a5'); px(g, ...at(d.x, d.y), 3, 3, '#df84a5'); }
  if (DBG.boxes) m.all.forEach((b, i) => { circle(b.x, b.y, b.r, tint(i), b.z); px(g, ...at(b.x, b.y, b.z), 2, 2, '#ebede9'); if (Math.hypot(b.vx, b.vy) > 5) line(g, at(b.x, b.y, b.z), at(b.x + b.vx * .2, b.y + b.vy * .2, b.z), 1, '#a8ca58'); });
  const out = [`hitbox radius: robot ${m.bobbles[0].r}, ball ${m.ball.r}`, 'angles: 0 right, 90 up'], a = sel && plans[sel.team][sel.i], f = DBG.guess?.first, name = b => b.ball ? 'ball' : `P${b.team + 1} #${b.i + 1}`;
  if (mine) { if (a) out.push(`aim ${name(sel)}: ${deg(...a)}  power ${Math.round(Math.hypot(...a) * 100)}%`); out.push(f ? `forecast: ${name(f.a)} hits ball ${offText(f)}, ball leaves at ${deg(...f.bv)}` : 'forecast: nobody hits the ball', DBG.guess?.scored != null ? 'forecast: GOAL' : '', '(forecast ignores the other team)'); }
  else { out.push(`time ${m.t.toFixed(2)}s  ball ${Math.round(Math.hypot(m.ball.vx, m.ball.vy))}/s at ${deg(m.ball.vx, m.ball.vy)}`); for (const d of DBG.hits.slice(-3)) out.push(`${d.t.toFixed(2)}s ${name(d.a)} > ${name(d.b)}: ${Math.round(d.hit)} hard, ${offText(d)}, leaves at ${deg(...d.bv)}`); }
  DBG.text = out.filter(Boolean).join('\n');
}

const TUNE0 = JSON.parse(JSON.stringify(TUNE));
const SLIDERS = {
  Robots: [
    ['Launch speed', 'launch', 100, 1200, 10, 'How fast a robot sets off with a full-length arrow. Higher means harder hits and longer runs.'],
    ['Hitbox size', 'bobble.r', 8, 35, .5, 'How big the robot is for hitting things. Bigger makes the ball easier to hit and gaps harder to fit through.'],
    ['Weight', 'bobble.mass', .2, 4, .1, 'Heavier robots knock the ball and other robots further, and get pushed back less themselves.'],
    ['Air drag', 'bobble.drag', 0, 4, .05, 'Slows fast robots the most. Higher makes big launches die down sooner.'],
    ['Floor friction', 'bobble.rub', 0, 200, 5, 'Slows robots by the same amount at any speed. Higher makes them stop cleanly instead of creeping along.'],
    ['Wall bounce', 'bobble.bounce', 0, 1.2, .01, 'How much speed is kept off a wall. 0 stops dead, 1 keeps it all, above 1 speeds up.']],
  Ball: [
    ['Hitbox size', 'ball.r', 6, 35, .5, 'How big the ball is. The picture grows too. The whole ball has to cross the line to score.'],
    ['Weight', 'ball.mass', .1, 3, .02, 'A lighter ball flies off faster when hit. A heavy one barely moves and pushes robots back.'],
    ['Air drag', 'ball.drag', 0, 4, .02, 'Slows a fast ball the most. Higher takes the sting out of long shots.'],
    ['Floor friction', 'ball.rub', 0, 200, 2, 'Slows the ball by the same amount at any speed. Higher stops slow rolls sooner, like longer grass.'],
    ['Wall bounce', 'ball.bounce', 0, 1.2, .01, 'How much speed the ball keeps off a wall. 0 stops dead, 1 keeps it all.']],
  Hits: [
    ['Bounciness', 'hit', 1, 2.4, .05, 'How hard things spring apart when they collide. 1 is a dull thud, 2 is a perfect bounce, above 2 adds speed.'],
    ['Pad width', 'pad.wide', 10, 90, 1, 'How wide the corner pads are. Wider catches more shots along the walls.'],
    ['Pad thickness', 'pad.out', 2, 60, 1, 'How far the corner pads stick out into the pitch.'],
    ['Pad height', 'pad.tall', 10, 90, 1, 'How tall the corner pads are. Anything flying higher than this clears them.'],
    ['Pad pop', 'pad.pop', 0, 400, 4, 'How far a gentle touch rolls back out of a corner pad. The pitch is 660 long.'],
    ['Pad bounce', 'pad.back', 0, 1.5, .05, 'How much of a hard hit a corner pad gives back, on top of the pop.'],
    ['Pad top speed', 'pad.top', 100, 1200, 10, 'The fastest a corner pad can throw anything out.'],
    ['Spin: from hits', 'spin.grip', 0, 1, .05, 'How much an off-centre hit spins the ball. 0 is none.'],
    ['Spin: bend', 'spin.curve', 0, .08, .005, 'How much a spinning ball curves as it rolls.'],
    ['Spin: off walls', 'spin.wall', 0, 1, .05, 'How much spin changes the angle the ball leaves a wall or pad.'],
    ['Spin: fade', 'spin.fade', 0, 4, .1, 'How quickly the ball stops spinning.']],
  Powers: [
    ['Boost: minimum', 'boost.least', 100, 1200, 10, 'Boost: the slowest anything leaves it, however slowly it rolled on.'],
    ['Boost: multiply', 'boost.times', 1, 4, .1, 'Boost: how many times faster things leave than they arrived.'],
    ['Boost: maximum', 'boost.top', 200, 1600, 10, 'Boost: the fastest anything can leave it.'],
    ['Big pads: width', 'pad.bigWide', 10, 110, 1, 'Big Bumpers: how wide the corner pads grow.'],
    ['Big pads: thick', 'pad.bigOut', 2, 80, 1, 'Big Bumpers: how far the corner pads grow into the pitch.'],
    ['Big pads: height', 'pad.bigTall', 10, 110, 1, 'Big Bumpers: how tall the corner pads grow.'],
    ['Big pads: pop', 'pad.bigPop', 0, 500, 5, 'Big Bumpers: how far a gentle touch rolls back out.'],
    ['Big pads: bounce', 'pad.bigBack', 0, 1.5, .05, 'Big Bumpers: how much of a hard hit comes back, on top of the pop.'],
    ['Big pads: top speed', 'pad.bigTop', 100, 1400, 10, 'Big Bumpers: the fastest a corner pad can throw anything out.'],
    ['Big Head: size', 'bighead.r', 15, 45, .5, 'Big Head: how big that robot is for hitting things.'],
    ['Big Head: weight', 'bighead.mass', .5, 5, .1, 'Big Head: heavier shoves everything harder.'],
    ['Big Head: speed', 'bighead.launch', .2, 1.5, .05, 'Big Head: its launch speed compared with a normal robot. 1 is the same.'],
    ['Big Head: kick', 'bighead.kick', 1, 3, .05, 'Big Head: extra speed on the ball when it hits it. 1 is none.'],
    ['Beach Ball: size', 'beach.r', 10, 50, .5, 'Beach Ball: how big the ball gets.'],
    ['Beach Ball: weight', 'beach.mass', .1, 2, .05, 'Beach Ball: lighter gets knocked further by every touch.'],
    ['Gravity', 'grav', 100, 1200, 10, 'How fast things fall after a Ramp or a Beach Ball bounce. Lower means longer, higher jumps.']],
  Timing: [
    ['Aim time', 'planTime', 5, 60, 1, 'Seconds you get to line up your moves. Takes effect next turn.'],
    ['Move time limit', 'longest', 2, 15, .5, 'A turn normally ends when everything stops. If something is still rolling after this many seconds, it ends anyway.'],
    ['Turns per box', 'boxEvery.0', 1, 6, 1, 'A new power-up box appears after this many turns. Takes effect after the next box.']],
};

const tuneAt = (p, o = TUNE) => p.split('.').reduce((a, k) => a[k], o);
const tuneSet = (p, v) => { const k = p.split('.'), last = k.pop(); k.reduce((a, q) => a[q], TUNE)[last] = v; };
const tuneAll = Object.values(SLIDERS).flat();
export const tuned = () => Object.fromEntries(tuneAll.filter(s => tuneAt(s[1]) !== tuneAt(s[1], TUNE0)).map(s => [s[1], tuneAt(s[1])]));
try { const old = JSON.parse(localStorage.headknockTune || '{}'); for (const [, p, lo, hi] of tuneAll) if (typeof old[p] === 'number' && old[p] >= lo && old[p] <= hi) tuneSet(p, old[p]); } catch {}

export function tunePanel(el, game) {
  const check = (k, t, tip) => `<label class="check" data-tip="${tip}"><input type="checkbox" data-c="${k}" ${DBG[k] ? 'checked' : ''}>${t}</label>`, tabs = ['Test', ...Object.keys(SLIDERS)], tab = t => { DBG.tab = t; el.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === t)); el.querySelectorAll('section').forEach(s => s.hidden = s.dataset.in !== t); el.scrollTop = 0; };
  el.innerHTML = `<div class="btns"><button data-do="again" data-tip="Puts everything back to the start of this turn, with your same aim and the same enemy moves.">Redo turn (R)</button><button data-do="shut">Close (D)</button></div><div class="tabs">${tabs.map(t => `<button data-tab="${t}">${t}</button>`).join('')}</div>
  <section data-in="Test">${check('freeze', 'Stop the aim clock', 'Take as long as you like to aim.')}${check('move', 'Drag things around', 'Drag any robot or the ball to put it where you want. Untick to aim again.')}${check('boxes', 'Show hitboxes', 'The real edges of everything. Two circles touching is a hit. Green lines are speed and direction.')}${check('forecast', 'Show forecast', 'Dots show where everything will go if the other team stays still.')}${check('paths', 'Show real paths', 'Solid lines show where things really went. Pink ticks are hits.')}<label data-tip="Slow motion. 0.1 is a tenth of normal speed.">Game speed<input type="range" data-speed min=".1" max="1" step=".1" value="${DBG.speed}"><output>${DBG.speed}</output></label><select aria-label="Give yourself a power-up"><option value="">Give me a power-up</option>${Object.entries(POWERS).map(([k, p]) => `<option value="${k}">${p.name}</option>`).join('')}</select><pre id="dbg"></pre></section>
  ${Object.entries(SLIDERS).map(([h, l]) => `<section data-in="${h}">` + l.map(([n, p, lo, hi, st, tip]) => `<label data-tip="${tip}">${n}<input type="range" data-p="${p}" min="${lo}" max="${hi}" step="${st}"><output></output></label>`).join('') + '</section>').join('')}
  <div class="btns"><button data-do="reset" data-tip="Every number back to normal.">Reset all</button><button data-do="copy" data-tip="Copies only the numbers you changed.">Copy changes</button></div><textarea readonly aria-label="Changed numbers"></textarea>`;
  const tip = $tip(); let soon; const say = (r, ms) => { clearTimeout(soon); if (!r) { tip.hidden = true; return; } soon = setTimeout(() => { if (!r.isConnected) return; const b = r.getBoundingClientRect(), p = el.getBoundingClientRect(); tip.textContent = r.dataset.tip; tip.hidden = false; const under = p.left < 240; tip.style.left = (under ? 10 : p.left - tip.offsetWidth - 8) + 'px'; tip.style.top = Math.max(6, Math.min(innerHeight - tip.offsetHeight - 6, under ? b.top - tip.offsetHeight - 6 : b.top - 4)) + 'px'; }, ms); };
  let row = null; el.onpointerover = e => { const r = e.target.closest('[data-tip]'); if (r === row) return; row = r; tip.hidden = true; say(r, e.pointerType === 'mouse' ? 450 : 0); }; el.onpointerleave = () => { row = null; say(null); }; el.onscroll = () => say(null);
  const show = () => { el.querySelectorAll('[data-p]').forEach(i => { const v = tuneAt(i.dataset.p); i.value = v; i.nextElementSibling.textContent = v; i.parentNode.classList.toggle('off', v !== tuneAt(i.dataset.p, TUNE0)); }); const t = tuned(); el.querySelector('textarea').value = Object.keys(t).length ? JSON.stringify(t, null, 1) : 'Nothing changed'; try { localStorage.headknockTune = JSON.stringify(t); } catch {} game.changed(); };
  el.oninput = e => { const i = e.target; if (i.dataset.p) { tuneSet(i.dataset.p, +i.value); show(); } else if ('speed' in i.dataset) { DBG.speed = +i.value; i.nextElementSibling.textContent = i.value; } else if (i.dataset.c) DBG[i.dataset.c] = i.checked; };
  el.onchange = e => { if (e.target.tagName === 'SELECT' && e.target.value) { game.give(e.target.value); e.target.value = ''; } e.target.blur(); };
  el.onclick = e => { const n = e.target.closest('[data-tab]'); if (n) { tab(n.dataset.tab); n.blur(); return; } const b = e.target.closest('[data-do]'); if (!b) return; const d = b.dataset.do; b.blur(); if (d === 'again') game.again(); if (d === 'shut') game.shut(); if (d === 'reset') { for (const s of tuneAll) tuneSet(s[1], tuneAt(s[1], TUNE0)); show(); } if (d === 'copy') { const t = el.querySelector('textarea'); t.select(); if (!document.execCommand('copy')) navigator.clipboard?.writeText(t.value).catch(() => {}); } };
  tab(DBG.tab || 'Test'); show();
}

export const $tip = () => { let t = document.querySelector('#tip'); if (!t) { t = document.createElement('div'); t.id = 'tip'; t.setAttribute('role', 'tooltip'); document.body.append(t); } t.hidden = true; return t; };
