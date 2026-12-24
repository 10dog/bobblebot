// Screens, aiming, power-up controls, and the main render/simulation loop.
import { TUNE, AX, AY, GOAL_W, DEEP, BOX_Y, STEP, MODES, FORMATIONS, POWERS, CORNERS, clamp, Match } from './rules.js';
import { BOTS, thinkAsync, botUse } from './bot.js';
import { TAU, rnd, K, KZ, build, BOX, paintBot, glow, Noise } from './bots.js';
import { W, H, rot, flat, P, depth, px, line, shape, oval, ringOf, Stage, drawPiece, drawCrate, bumper, rollBall, drawBall, goalParts } from './stage.js';
import { DBG, debugReset, debugHit, debugTrail, debugDraw, tunePanel, tuned, $tip } from './debug.js';

const $ = q => document.querySelector(q), canvas = $('#view'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, stage = new Stage(canvas), G = stage.g, snd = new Noise(); snd.heavy = true;
const SIDES = { spin: { name: 'Spinner', c: '#73bed3', d: '#253a5e' }, ram: { name: 'Plough', c: '#cf573c', d: '#752438' }, flip: { name: 'Flipper', c: '#e8c170', d: '#884b2b' }, axe: { name: 'Hammer', c: '#a8ca58', d: '#25562e' }, grab: { name: 'Pincer', c: '#c65197', d: '#402751' } };
const VOX = Object.fromEntries(Object.keys(SIDES).map(k => [k, build(k, {})])), REVEAL = .8, LONG = 135;
const set = { mode: 'qualifier', foe: 'normal', side: 'spin', turned: null }; try { Object.assign(set, JSON.parse(localStorage.headknock || '{}')); } catch {} if (!MODES[set.mode]) set.mode = 'qualifier'; if (!BOTS[set.foe] && set.foe !== 'friend') set.foe = 'normal'; if (!SIDES[set.side]) set.side = 'spin';
const save = () => { try { localStorage.headknock = JSON.stringify(set); } catch {} }, choose = l => l[Math.floor(Math.random() * l.length)];
let atk = 0, picking = 0;
const formsFor = t => Object.entries(FORMATIONS).filter(([, f]) => f.side === (t === atk ? 'Attack' : 'Defence'));
let m = null, kinds = [set.side, 'ram'], phase = 'menu', who = 0, plans = [[], []], left = 0, drag = null, sel = null, placing = false, spot = null, wait = 0, then = null, acc = 0, looks = [], bits = [], waves = [], shake = 0, kick = 0, flash = 0, forms = [], M3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], boxAge = 9, clock = 0, pops = {}, asked = 0;
const friend = () => set.foe === 'friend', T = t => SIDES[kinds[t]], later = (s, f) => { wait = s; then = f; }, turned = () => set.turned ?? document.documentElement.clientHeight > document.documentElement.clientWidth * 1.1;

const ICON = { beach: '..#####../.#.#.#.#./#..#.#..#/#..#.#..#/#########/#..#.#..#/#..#.#..#/.#.#.#.#./..#####..', moveball: '....#..../...###.../....#..../.#..#..#./#########/.#..#..#./....#..../...###.../....#....', swap: '..#....../.#######./#########/.#######./..#...#../.#######./#########/.#######./......#..', bumpers: '##.....##/###...###/.#.....#./...###.../...###.../...###.../.#.....#./###...###/##.....##', boost: '#...#..../.#...#.../..#...#../...#...#./....#...#/...#...#./..#...#../.#...#.../#...#....', goo: '....#..../...###.../...###.../..#####../.#######./.#.#####./.#..####./..#####../...###...', ramp: '........#/.......##/......###/.....####/....#####/...######/..#######/.########/#########', block: '#########/#..#....#/#########/#....#..#/#########/#....#..#/#########/#..#....#/#########', bighead: '.#######./#########/##..#..##/##..#..##/#########/#########/.#######./...###.../..#####..', ghost: '..#####../.#######./##..#..##/##..#..##/#########/#########/#########/#########/#.##.##.#', moveplayer: '...###.../...###.../....#..../..#####../.#.###.#./....#..../...#.#.../..#...#../.##...##.' };
const icon = k => `<svg viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${(ICON[k] || '........./...###.../..#...#../......#../....##.../....#..../........./....#..../.........').split('/').map((r, y) => [...r.slice(0, 9)].map((c, x) => c === '#' ? `M${x} ${y}h1v1h-1z` : '').join('')).join('')}"/></svg>`;
function face(c, k) { c.width = c.height = BOX; const d = document.createElement('canvas'); d.width = d.height = BOX; paintBot(d.getContext('2d'), VOX[k], { yaw: .55, tum: 0, arm: .25, kind: k }); c.width = 60; c.height = 45; c.getContext('2d').drawImage(d, -26, -38); }

function puff(x, y, z, c, n, up = 120) { if (calm) n /= 3; for (let i = 0; i < n; i++) bits.push({ x, y, z, vx: rnd(-130, 130), vy: rnd(-130, 130), vz: rnd(30, up), c: Array.isArray(c) ? choose(c) : c, t: rnd(.3, .8) }); }
function wave(x, y, w) { const [a, b] = P(x, y); waves.unshift([a, b, 0, w]); waves.length = Math.min(6, waves.length); }
const look = b => looks[m.all.indexOf(b)], twirl = (b, v, p = .3) => { const l = look(b); if (l && !b.ball) { l.w += clamp(v, -16, 16); l.lean = Math.min(.45, l.lean + .06 + p * .28); } }, SPARK = ['#ebede9', '#e8c170', '#de9e41'];
const HEAR = {
  knock: d => { if (d.hit < 25) return; const p = Math.min(1, d.hit / 420); if (d.ball) { snd.thud(.25 + p * .7); snd.hiss(700, 1, .2 * p, .06); if (d.hit > 90) { look(d.a).arm = 1; look(d.a).lean = Math.min(.45, look(d.a).lean + p * .12); } } else { snd.clang(.15 + p * .7); puff(d.x, d.y, 12, SPARK, 3 + p * 12); twirl(d.a, rnd(-9, 9) * p, p); twirl(d.b, rnd(-14, 14) * p, p); if (d.hit > 260) { wave(d.x, d.y, p * .7); kick = 2; } } shake = Math.max(shake, p * 5); },
  wall: d => { if (d.hit > 60) { snd.thud(Math.min(.5, d.hit / 700)); twirl(d.b, rnd(-5, 5), Math.min(1, d.hit / 600)); } },
  bumper: d => { pops[d.corner] = clock; snd.tone(520, 900, .2, .14, 'square'); snd.clang(.4); puff(d.x, d.y, 10, SPARK, 10); wave(d.x, d.y, .6); twirl(d.b, rnd(-14, 14), .8); },
  boost: b => { snd.tone(200, 900, .25, .3, 'sawtooth'); puff(b.x, b.y, 4, '#e8c170', 12); },
  goo: b => { snd.tone(180, 60, .5, .25); puff(b.x, b.y, 4, ['#a8ca58', '#468232'], 10); },
  ramp: () => snd.tone(140, 420, .4, .3),
  land: b => { snd.thud(.4); puff(b.x, b.y, 0, '#7a6a3c', 7, 60); },
  box: d => { [523, 659, 784].forEach((f, i) => setTimeout(() => snd.tone(f, f, .25, .18, 'square'), i * 70)); puff(d.x, d.y, 14, ['#e8c170', '#de9e41', '#ebede9'], 22); wave(d.x, d.y, .7); shout(POWERS[d.kind].name, d.b.team, true); },
};
function shout(t, team, small) { const s = document.createElement('span'), o = $('#shout'); s.textContent = t; o.className = small ? 'small' : ''; o.style.setProperty('--c', team === undefined ? '#a53030' : T(team).c); o.replaceChildren(s); }

function start() { save(); kinds = [set.side, choose(Object.keys(SIDES).filter(k => k !== set.side))]; atk = Math.random() < .5 ? 0 : 1; m = new Match(set.mode, Math.random() * 2 ** 32); listen(); m.kickoff('zone', 'zone'); fresh(); $('#board').style.cssText = `--a:${T(0).c};--b:${T(1).c}`; face($('#f0'), kinds[0]); face($('#f1'), kinds[1]); pickForms(0); }
function listen() { m.say = (k, d) => { if (k === 'knock') debugHit(d, m); HEAR[k]?.(d); }; }
function fresh() { bits = []; pops = {}; looks = m.all.map(b => ({ yaw: b.team ? Math.PI : 0, w: 0, arm: 0, spin: 0, lean: 0, prec: 0, tilt: 0, way: 0, tum: 0 })); stage.wipe(); }
const label = t => friend() ? `Player ${t + 1}` : t ? BOTS[set.foe].name + ' bot' : 'You';

function pickForms(t) {
  phase = 'form'; picking = t; const v = turned(), list = formsFor(t), w = t ? 1 : -1; if (!list.some(([k]) => k === forms[t])) forms[t] = list[0][0]; if (!t) forms[1] = formsFor(1)[0][0]; hud();
  const show = k => { forms[t] = k; m.kickoff(...forms); fresh(); $('#menu').querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); };
  const view = v ? t ? '-232 -345 464 435' : '-232 -90 464 435' : t ? '-90 -232 435 464' : '-345 -232 435 464', ball = 26 * (atk ? 1 : -1);
  menu(`<h2>${friend() ? label(t) + ': ' : ''}${t === atk ? 'Attack' : 'Defend'}</h2><div class="forms">${list.map(([k, f]) => `<button data-k="${k}"><svg viewBox="${view}" shape-rendering="crispEdges" aria-hidden="true"><g transform="${v ? 'rotate(-90)' : ''}"><path d="M0-203V203M-330-203H330V203H-330ZM${330 * w}-136H${235 * w}V136H${330 * w}" stroke="#ebede9" stroke-opacity=".6" stroke-width="6" fill="none"/><circle r="71" stroke="#ebede9" stroke-opacity=".6" stroke-width="6" fill="none"/><path d="M${330 * w}-105V105" stroke="${T(t).c}" stroke-width="16"/><circle cx="${ball}" r="17" fill="#ebede9" stroke="#090a14" stroke-width="7"/>${f.at.map(([x, y]) => `<rect x="${(t ? -x : x) - 23}" y="${y - 23}" width="46" height="46" fill="${T(t).c}" stroke="#090a14" stroke-width="9"/>`).join('')}</g></svg><span><b>${f.name}</b><small>${f.note.join('<br>')}</small></span></button>`).join('')}</div><button class="main" id="play">Line up</button>`, 'side ' + (v ? t ? 'bottom' : 'top' : t ? 'left' : 'right'));
  $('#menu').querySelectorAll('[data-k]').forEach(b => b.onclick = () => show(b.dataset.k)); show(forms[t]);
  $('#play').onclick = () => { if (!t && friend()) return pickForms(1); if (!friend()) forms[1] = choose(formsFor(1))[0]; m.kickoff(...forms); fresh(); close(); [440, 440, 880].forEach((f, i) => setTimeout(() => snd.tone(f * 2, f * 2, .15, i === 2 ? .4 : .12, 'square'), i * 160)); newTurn(); };
}

function newTurn() { debugReset(); m.startTurn(); plans = [[], []]; if (m.fresh) { boxAge = 0; snd.tone(900, 300, .12, .4, 'triangle'); } if (!friend()) { const k = botUse(m, 1); if (k) { shout(POWERS[k].name, 1, true); snd.tone(500, 180, .3, .3, 'square'); } } snap = m.clone(); foePlan = null; aim(0); }
let snap = null, foePlan = null;
function again() { if (!snap || !m || !/plan|show|play|rest/.test(phase) || m.winner !== null) return; const mine = plans; then = null; wait = 0; if (phase !== 'plan') foePlan = plans[1]; debugReset(); m = snap.clone(); listen(); m.resize(); fresh(); plans = [mine[0], []]; aim(0); }
function aim(t) { who = t; phase = 'plan'; left = TUNE.planTime; placing = false; drag = sel = spot = null; hud(); }
function lock() {
  if (phase !== 'plan') return; placing = false; drag = sel = spot = null; snd.tone(300, 600, .2, .1, 'square');
  if (friend() && !who) { phase = 'pass'; hud(); menu(`<h2>Player 2 to aim</h2><p>Player 1’s arrows are hidden. Hand over, then start the clock.</p><button class="main" id="ready">Start</button>`); $('#ready').onclick = () => { close(); aim(1); }; return; }
  phase = 'think'; hud(); const mine = ++asked;
  setTimeout(async () => {
    const plan = friend() ? null : foePlan || await thinkAsync(m, 1, set.foe); if (phase !== 'think' || mine !== asked) return; // they left, or started another match
    if (plan) plans[1] = plan; phase = 'show'; later(REVEAL, () => { m.launch(plans); phase = 'play'; acc = 0; snd.tone(90, 240, .5, .3, 'sawtooth'); });
  }, 30);
}
function over() {
  const goal = m.scored, r = m.settle(); phase = 'rest'; hud();
  if (goal !== null) { atk = 1 - goal; shout('GOAL', goal); snd.crowd(1); snd.thud(1); shake = calm ? 0 : 10; flash = calm ? 0 : .35; kick = 3; wave(m.ball.x, m.ball.y, 1); puff(m.ball.x, m.ball.y, 20, [T(goal).c, '#ebede9', '#e8c170'], 60, 260); } else if (r === 'golden') shout('Next goal wins', undefined, true);
  later(goal !== null ? 2.6 : r === 'golden' ? 1.4 : .25, () => r === 'end' ? ended() : goal !== null ? pickForms(0) : newTurn());
}
function ended() { phase = 'menu'; const w = m.winner; menu(`<h1>${friend() ? label(w) + ' wins' : w ? 'You lose' : 'You win'}</h1><p>${m.score[0]} to ${m.score[1]} after ${m.turn} turn${m.turn > 1 ? 's' : ''}.</p><div class="row"><button class="main" id="again">Play again</button><button id="home">Change match</button></div>`); $('#again').onclick = start; $('#home').onclick = title; }
function menu(html, how = '') { $('#menu').className = how; $('#menu').innerHTML = `<div>${html}</div>`; $('#menu').hidden = false; $('#board').hidden = $('#dock').hidden = !m || phase === 'menu'; $('#menu').onpointerdown = () => snd.wake(); }
function close() { $('#menu').hidden = true; $('#board').hidden = $('#dock').hidden = false; }
function title() {
  phase = 'menu'; then = null; const row = (key, l) => `<div class="row">${l.map(([k, a, b]) => `<button data-s="${key}" data-k="${k}" aria-pressed="${set[key] === k}">${a}${b ? `<small>${b}</small>` : ''}</button>`).join('')}</div>`;
  menu(`<h1>BobbleBot</h1><p>Robot football. Aim all four, then both sides move at once.</p><fieldset><legend>Your team (looks only)</legend><div class="faces">${Object.entries(SIDES).map(([k, s]) => `<button data-s="side" data-k="${k}" aria-pressed="${set.side === k}"><canvas class="face"></canvas>${s.name}</button>`).join('')}</div></fieldset><fieldset><legend>Match</legend>${row('mode', Object.entries(MODES).map(([k, q]) => [k, q.name, `${q.goals} goal${q.goals > 1 ? 's' : ''}, ${q.turns} turns`]))}</fieldset><fieldset><legend>Against</legend>${row('foe', [...Object.entries(BOTS).map(([k, b]) => [k, b.name + ' bot']), ['friend', 'Friend here']])}</fieldset><button class="main" id="play">Kick off</button>
  <details id="powers"><summary>How to play, and the eleven power-ups</summary><p>Drag from a robot to aim it. Or tap it, then drag anywhere, so your thumb stays out of the way. A box lands at one of two spots on the halfway line. Drive into it to use what’s inside from next turn. You hold one at a time.</p><dl>${Object.values(POWERS).map(p => `<div><dt>${p.name}</dt><dd>${p.text}</dd></div>`).join('')}</dl></details>`);
  $('#menu').querySelectorAll('.faces button').forEach(b => face(b.firstChild, b.dataset.k)); $('#menu').querySelectorAll('[data-s]').forEach(b => b.onclick = () => { const { s, k } = b.dataset; set[s] = k; if (s === 'side' && !m) kinds = [k, k === 'ram' ? 'spin' : 'ram']; $('#menu').querySelectorAll(`[data-s="${s}"]`).forEach(o => o.setAttribute('aria-pressed', o === b)); save(); }); $('#play').onclick = start;
}

function hud() {
  if (!m) return; const on = phase === 'plan'; [0, 1].forEach(t => $('#s' + t).textContent = m.score[t]); $('#turn').textContent = m.golden ? 'Golden' : `${Math.max(1, m.turn)}/${MODES[m.mode].turns}`; $('#box').textContent = !m.turn ? 'Turns' : m.fresh ? 'New box' : `Box in ${m.untilBox}`;
  $('#go').disabled = !on; ticks(); const bot = !friend(); [0, 1].forEach(t => { const b = $('#p' + t), k = m.hand[t], p = POWERS[k], mine = t === who && !(t && bot), now = mine && on && p; b.disabled = !now; b.className = 'power' + (p ? ' has' : ''); b.setAttribute('aria-pressed', !!(now && placing)); b.innerHTML = `${icon(k)}<span><b>${p ? now && placing ? p.use === 'bobble' ? k === 'moveplayer' ? 'Tap any robot' : 'Tap your robot' : p.aim ? 'Place and turn it' : 'Tap the pitch' : p.name : 'No power-up'}</b><small>${p ? p.text : t && bot ? 'They have nothing' : 'Hit a box to get one'}</small></span>${now && !placing ? '<em>Use (P)</em>' : ''}`; });
}
function ticks() { const n = phase === 'plan' ? Math.ceil(left) : 0; $('#clock').textContent = phase === 'plan' ? Math.max(0, n) : ''; $('#ticks').className = n <= 5 ? 'low' : ''; [...$('#ticks').children].forEach((e, i) => e.className = i < n ? 'on' : ''); }
$('#ticks').innerHTML = '<i></i>'.repeat(15);
function spent(k) { placing = false; spot = null; snd.tone(500, 1000, .3, .2, 'square'); const p = POWERS[k]; if (p.resets) left = TUNE.planTime; hud(); }
const usePower = () => { snd.wake(); const k = m.hand[who]; if (phase !== 'plan' || !k) return; if (POWERS[k].use === 'now') { if (m.use(who)) { if (k === 'swap') shake = 6; spent(k); } } else { placing = !placing; sel = spot = null; hud(); } };
$('#p0').onclick = () => who || usePower(); $('#p1').onclick = () => who && usePower();
$('#go').onclick = () => { snd.wake(); lock(); }; $('#mute').onclick = () => { snd.wake(); snd.on = !snd.on; $('#mute').textContent = snd.on ? 'Sound on' : 'Sound off'; }; $('#quit').onclick = title; $('#turnit').onclick = () => { set.turned = !turned(); drag = null; save(); if (phase === 'form') pickForms(picking); };
let wasTurned = turned(); addEventListener('resize', () => { if (turned() !== wasTurned) { wasTurned = turned(); if (phase === 'form') pickForms(picking); } });
addEventListener('keydown', e => { if (/BUTTON|SUMMARY|SELECT/.test(e.target.tagName)) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); snd.wake(); lock(); } if (e.key === 'p' || e.key === 'P') usePower(); if (e.key === 'd' || e.key === 'D') debugFlip(); if (DBG.on && (e.key === 'r' || e.key === 'R')) again(); if (e.key === 'Escape') { placing = false; sel = spot = null; if (phase === 'plan') hud(); } });

const near = (e, any) => {
  const [gx, gy] = stage.world(e), [bx, by] = stage.world(e, 10);
  let best = null, d = Math.max(38, (e.pointerType === 'mouse' ? 30 : 42) / stage.scale);
  for (const b of m.bobbles) { const q = Math.min(Math.hypot(b.x - gx, b.y - gy), Math.hypot(b.x - bx, b.y - by)); if ((any || b.team === who) && q < d) { d = q; best = b; } }
  return best;
};
const setAim = (b, e, direct, ox, oy) => {
  const [x, y] = stage.world(e);
  let dx = x - ox, dy = y - oy;
  if (direct) {
    const k = m.ball, lift = k.r * KZ, [ux, uy] = stage.world(e, lift), over = clamp(2.5 - Math.hypot(ux - k.x, uy - k.y) / k.r * 1.5, 0, 1), [ax, ay] = stage.world(e, lift * over);
    dx = ax - b.x; dy = ay - b.y;
    const far = Math.hypot(dx, dy) || 1, n = Math.max(0, far - 8) / far; dx *= n; dy *= n;
  }
  dx /= LONG; dy /= LONG; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
  plans[who][b.i] = l < .03 ? undefined : [dx, dy];
};
canvas.onpointerdown = e => { snd.wake(); if (phase !== 'plan' || drag) return; const [x, y] = stage.world(e), k = m.hand[who]; canvas.setPointerCapture(e.pointerId);
  if (DBG.move) { const [px, py] = stage.world(e, 5), b = m.all.reduce((a, b) => Math.hypot(b.x - px, b.y - py) < Math.hypot(a.x - px, a.y - py) ? b : a); if (Math.hypot(b.x - px, b.y - py) < 40) drag = { b, id: e.pointerId, shift: true }; return; }
  if (placing) { if (POWERS[k].use === 'bobble') { const b = near(e, k === 'moveplayer'); if (b && m.use(who, { i: b.i, team: b.team })) spent(k); } else spot = { x, y, a: who ? Math.PI : 0, down: true }; return; }
  const on = near(e), b = on || sel; if (!b) return; if (b !== sel) snd.tone(400, 500, .12, .06, 'square'); sel = b;
  const tapAim = !on && e.pointerType === 'mouse';
  drag = { b, x, y, id: e.pointerId, moved: tapAim, direct: !!on || e.pointerType === 'mouse', on: !!on };
  if (tapAim) setAim(b, e, true, x, y); };
canvas.onpointermove = e => { if (phase !== 'plan') return; const [x, y] = stage.world(e);
  if (placing) { if (POWERS[m.hand[who]].use !== 'field') return; if (spot?.down) { if (Math.hypot(x - spot.x, y - spot.y) > 14) spot.a = Math.atan2(y - spot.y, x - spot.x); } else if (e.pointerType === 'mouse') spot = { x, y, a: who ? Math.PI : 0 }; return; }
  if (!drag || e.pointerId !== drag.id) return; if (drag.shift) { drag.b.x = clamp(x, -AX + 30, AX - 30); drag.b.y = clamp(y, -AY + 30, AY - 30); return; } if (Math.hypot(x - drag.x, y - drag.y) > 4) drag.moved = true; if (!drag.moved) return;
  setAim(drag.b, e, drag.direct, drag.x, drag.y); };
canvas.onpointerup = e => { if (drag?.shift) snap = m.clone(); if (drag && !drag.shift && !drag.on && !drag.moved && phase === 'plan') setAim(drag.b, e, true, drag.x, drag.y); drag = null; if (phase === 'plan' && placing && spot?.down) { const k = m.hand[who]; if (m.use(who, spot)) spent(k); else { spot = null; snd.tone(160, 100, .4, .2, 'square'); } } };
canvas.onpointercancel = () => { drag = spot = null; };

function debugFlip() { DBG.on = !DBG.on; $tip(); if (!DBG.on) { DBG.freeze = DBG.move = false; DBG.speed = 1; $('#tune').innerHTML = ''; } else tunePanel($('#tune'), { again, shut: debugFlip, changed: () => m?.resize(), give: k => { if (!m || phase !== 'plan') return; m.hand[who] = k; if (snap) snap.hand[who] = k; placing = false; spot = null; hud(); } }); $('#tune').hidden = !DBG.on; document.body.classList.toggle('tuning', DBG.on); }
$('#fps').onclick = debugFlip;

function arrow(g, b, [ux, uy], c) { const l = Math.hypot(ux, uy), dx = ux / l, dy = uy / l, a = b.r + 4, n = b.r + 6 + LONG * l, q = (s, o) => P(b.x + dx * s - dy * o, b.y + dy * s + dx * o); shape(g, [q(a, -5), q(Math.max(a, n - 10), -5), q(Math.max(a, n - 10), -13), q(n + 6, 0), q(Math.max(a, n - 10), 13), q(Math.max(a, n - 10), 5), q(a, 5)], c); for (let s = a + 6 + clock * 40 % 16; s < n - 12; s += 16) line(g, q(s, -3), q(s, 3), 2, '#ebede9'); }
function idle(l, kind, i, still) {
  l.iy = l.ia = l.ix = l.iz = 0; if (calm || !still) return; const t = clock + i * 1.37, wave = Math.sin(t * 2.2);
  l.iz = wave > .3 ? 1 : 0; l.iy = Math.sin(t * .8) * .13;
  if (kind === 'ram') { l.ix = Math.sin(t * 1.4) > 0 ? Math.floor(t * 14) % 2 : 0; l.iy *= 1.8; }
  if (kind === 'flip') l.ia = Math.max(0, Math.sin(t * 1.5)) ** 10 * .45;
  if (kind === 'axe') l.ia = (.5 + .5 * Math.sin(t * 1.7)) * .22;
  if (kind === 'grab') l.ia = (.5 + .5 * Math.sin(t * 2.4)) * .5;
}
const poses = new Map();
function pose(kind, l) {
  const yaw = l.yaw + (l.iy || 0) - rot * Math.PI / 2, arm = Math.max(l.arm, l.ia || 0);
  // The impact wobble goes round and round; the launch tilt holds one direction on the pitch. Add them into one lean.
  const way = l.way - rot * Math.PI / 2, tx = l.lean * Math.cos(l.prec) + l.tilt * Math.cos(way), ty = l.lean * Math.sin(l.prec) + l.tilt * Math.sin(way);
  // The Spinner's three blades look the same every third of a turn, so 8 blade poses are 24 to the lap. Its body is nearly round, so it needs fewer headings.
  const lap = (v, n) => ((Math.round(v / TAU * n) % n) + n) % n, turns = kind === 'spin' ? 36 : 72, lean = Math.round(Math.hypot(tx, ty) * 16), n = [lap(yaw, turns), kind === 'spin' ? 0 : Math.round(arm * 14), lean, lean ? lap(Math.atan2(ty, tx), 8) : 0, lap(l.tum, 20), kind === 'spin' ? lap(l.spin, 24) % 8 : 0], key = kind + n;
  let c = poses.get(key); if (!c) { if (poses.size > 1200) poses.delete(poses.keys().next().value); c = document.createElement('canvas'); c.width = c.height = BOX; paintBot(c.getContext('2d'), VOX[kind], { kind, yaw: n[0] / turns * TAU, arm: n[1] / 14, spin: n[5] / 24 * TAU, lean: lean / 16, prec: n[3] / 8 * TAU, tum: n[4] / 20 * TAU }); poses.set(key, c); } return c;
}
function robot(g, b, l) {
  const c = pose(kinds[b.team], l);
  const [X, Y] = P(b.x, b.y, b.z), s = b.big ? 1.45 : 1, z = Math.round(BOX * s); g.globalAlpha = b.ghost ? .5 : 1; g.drawImage(c, X - z / 2 + (l.ix || 0), Math.round(Y - (BOX / 2 + 14) * s) - (l.iz || 0), z, z); g.globalAlpha = 1;
}

let bars = null;
function room() {
  const els = [$('#board'), $('#dock')], hid = els.map(e => e.hidden), k = canvas.clientWidth + 'x' + canvas.clientHeight + turned(); if (bars?.k === k && hid[1]) return bars;
  const wide = canvas.clientWidth > canvas.clientHeight, fit = wide ? Math.min(canvas.clientWidth / 1280, canvas.clientHeight / 800) : Math.min(canvas.clientWidth / 600, canvas.clientHeight / 900), z = matchMedia('(pointer: coarse)').matches ? Math.max(1, fit) : Math.max(.45, fit), w = canvas.clientWidth / z, h = canvas.clientHeight / z, ui = $('#ui');
  if (bars?.k !== k) { ui.style.cssText = `width:${w}px;height:${h}px;transform:scale(${z});--vw:${w / 100}px;--vh:${h / 100}px`; for (const [c, on] of [['w860', w <= 860], ['w700', w <= 700], ['h460', h <= 460]]) ui.classList.toggle(c, on); }
  els.forEach(e => e.hidden = false); const [top, bottom] = els.map(e => e.offsetHeight * z); els.forEach((e, i) => e.hidden = hid[i]);
  return bars = { k, top, bottom: Math.max(bottom + (w <= 860 && h > 460 ? 66 : 14) * z, bars?.k === k ? bars.bottom : 0) };
}

function draw() {
  const { top, bottom } = room(); stage.fit(turned(), top, bottom, [T(0), T(1)]);
  const men = !m ? [] : phase === 'form' ? m.bobbles.slice(0, picking ? 8 : 4) : m.bobbles, g = G.over, l = G.light, now = performance.now(); g.clearRect(0, 0, W, H); l.fillStyle = '#000'; l.fillRect(0, 0, W, H); const list = [];
  for (const [x, y] of CORNERS) list.push([depth(x * AX, y * AY), () => bumper(g, x, y, m?.fx.bumpers, calm ? 9 : clock - (pops[[x, y]] ?? -9))]);
  for (const s of [-1, 1]) { const own = m && m.home[1] === s ? 1 : m ? 0 : s < 0 ? 0 : 1; if (m && m.home[0] === 1) { const c = [[AX, -GOAL_W], [AX + DEEP, -GOAL_W], [AX + DEEP, GOAL_W], [AX, GOAL_W]].map(([x, y]) => P(x * s, y)); g.globalAlpha = .75; shape(g, c, T(own).c, null); g.globalAlpha = 1; } goalParts(s, T(own)).forEach(([d, f]) => list.push([d, () => f(g)])); }
  if (m) {
    for (const y of [-BOX_Y, BOX_Y]) ringOf(g, 0, y, 19, '#ebede9', 2, 16);
    for (const f of m.fields) if (f.kind === 'goo' || f.kind === 'boost') { drawPiece(g, f, now); if (f.kind === 'boost') { const [x, y] = P(f.x, f.y); l.drawImage(glow(50, '#de9e41'), x - 50, y - 50); } } else list.push([depth(f.x, f.y), () => drawPiece(g, f, now)]);
    for (const b of [...men, m.ball]) { oval(g, b.x, b.y, 0, b.r * (b.ball ? 1 : 1.25) * Math.max(.6, 1 - b.z / 300), '#00000070'); if (!b.ball) ringOf(g, b.x, b.y, b.r + 7, T(b.team).c, 2); else if (phase === 'plan') ringOf(g, b.x, b.y, b.r + 2, '#ebede9', 1); }
    if (phase === 'plan') for (const b of m.bobbles) { const k = placing && m.hand[who], hot = b.team === who && (sel === b || k && POWERS[k].use === 'bobble') || k === 'moveplayer'; if (hot) ringOf(g, b.x, b.y, b.r + 11 + Math.sin(now / 120) * 1.5, '#ebede9', 3); }
    if (phase === 'plan' || phase === 'show') for (const b of m.bobbles) { const p = plans[b.team][b.i]; if (p && Math.hypot(...p) > .04 && (phase === 'show' || b.team === who)) arrow(g, b, p, T(b.team).c); }
    men.forEach((b, i) => list.push([depth(b.x, b.y), () => robot(g, b, looks[i])])); list.push([depth(m.ball.x, m.ball.y), () => drawBall(g, m.ball, M3, m.fx.beach)]); if (m.box) list.push([depth(m.box.x, m.box.y), () => drawCrate(g, l, m.box, now, boxAge)]);
  }
  list.sort((a, b) => a[0] - b[0]).forEach(q => q[1]());
  if (placing && spot) { const k = m.hand[who]; g.globalAlpha = m.canPlace(k, spot.x, spot.y) ? .85 : .3; drawPiece(g, { kind: k, ...spot }, now); g.globalAlpha = 1; }
  if (m) for (const b of men) { const [x, y] = P(b.x, b.y); l.globalAlpha = .16; l.drawImage(glow(34, T(b.team).c), x - 34, y - 34); l.globalAlpha = 1; }
  for (const b of bits) { const [x, y] = P(b.x, b.y, Math.max(0, b.z)), s = b.t > .3 ? 3 : 2; px(g, x, y, s, s, b.c); }
  if (phase === 'rest' && m.scored !== null && !calm) for (let i = 0; i < 3; i++) { const x = rnd(W), y = rnd(20); px(g, x, y, 2, 2, '#fff'); l.drawImage(glow(26, '#ffffff'), x - 26, y - 26); }
  if (DBG.on && $('#dbg') && m && /plan|show|play|rest/.test(phase)) { debugDraw(g, m, plans, phase, who, sel, t => T(t).c); if ($('#dbg').textContent !== DBG.text) $('#dbg').textContent = DBG.text; }
  const w = [...waves, ...Array(6).fill([0, 0, 0, 0])].slice(0, 6); stage.draw({ off: calm ? [0, 0] : [Math.round(rnd(-shake, shake)), Math.round(rnd(-shake, shake))], kick: calm ? 0 : kick, flash, dim: 1, wave: w, spots, time: calm ? 0 : clock % 1000, hype: calm ? 0 : cheer });
}

const SPOTS = [[-170, -95], [170, -95], [-170, 95], [170, 95]], spots = SPOTS.map(s => [...s]); let cheer = 0;
function lights(dt) {
  cheer = Math.max(0, cheer - dt * .3); const goal = phase === 'rest' && m?.scored !== null && m?.scored !== undefined; if (goal) cheer = 1; else if (phase === 'play') cheer = Math.max(cheer, Math.min(.5, Math.max(0, Math.abs(m.ball.x) - 190) / 200));
  spots.forEach((s, i) => { const [a, b] = SPOTS[i], t = clock * .5 + i * 1.9, to = calm ? [a, b] : goal ? [m.ball.x + Math.cos(clock * 2.4 + i * TAU / 4) * 55, m.ball.y + Math.sin(clock * 2.4 + i * TAU / 4) * 45] : phase === 'play' && i < 2 ? [m.ball.x, m.ball.y] : [a + Math.sin(t) * 70, b + Math.cos(t * 1.3) * 40]; for (const j of [0, 1]) s[j] += (to[j] - s[j]) * Math.min(1, dt * 3); });
}

let was = performance.now(), fpsT = was, fpsN = 0;
function frame(now) {
  requestAnimationFrame(frame); const gap = drag || placing ? 0 : 16; if (now - was < gap - 3) return;
  const dt = Math.min(.12, (now - was) / 1000); was = now; tick(dt); draw(); fpsN++;
  if (now - fpsT >= 500) { $('#fps').textContent = Math.round(fpsN * 1000 / (now - fpsT)) + ' fps' + (Object.keys(tuned()).length ? ' (numbers changed)' : ''); fpsT = now; fpsN = 0; }
}

function tick(dt) {
  clock += dt; boxAge += dt; lights(dt); shake = Math.max(0, shake - dt * 22); kick = Math.max(0, kick - dt * 9); flash = Math.max(0, flash - dt * 1.4); waves = waves.map(([x, y, t, w]) => [x, y, t + dt, w]).filter(w => w[2] < 1.2);
  if (phase === 'plan') { const a = Math.ceil(left); if (!DBG.freeze) left -= dt; if (Math.ceil(left) !== a) { ticks(); if (left < 5) snd.tone(880, 880, .12, .05, 'square'); } if (left <= 0) lock(); }
  const live = () => phase === 'play' || phase === 'rest' && m.scored !== null;
  if (live()) { acc += dt * DBG.speed; const had = m.box; while (acc >= STEP && live()) { acc -= STEP; debugTrail(m); const x = m.ball.x, y = m.ball.y, end = m.step(), [u, v] = flat((m.ball.x - x) / m.ball.r, (m.ball.y - y) / m.ball.r); M3 = rollBall(M3, u, v, m.ball.spin * STEP); if (end && phase === 'play') over(); } if (had && !m.box) hud(); }
  if (then && (wait -= dt) <= 0) { const f = then; then = null; f(); }
  if (m) m.bobbles.forEach((b, i) => {
    const l = looks[i], v = Math.hypot(b.vx, b.vy), p = plans[b.team][b.i], shown = p && (phase === 'show' || phase === 'plan' && b.team === who), to = shown ? Math.atan2(p[1], p[0]) : phase === 'plan' ? Math.atan2(m.ball.y - b.y, m.ball.x - b.x) : null;
    if (to !== null && (phase === 'plan' || phase === 'show')) { const d = Math.atan2(Math.sin(to - l.yaw), Math.cos(to - l.yaw)); l.yaw += d * Math.min(1, dt * 10); l.w = 0; }
    l.yaw += l.w * dt; l.w *= Math.exp(-2.2 * dt); l.arm = Math.max(0, l.arm - dt * 3); l.spin = (l.spin + dt * (phase === 'play' ? 10 + v * .06 : 4)) % TAU; l.lean = l.lean < .02 ? 0 : l.lean * Math.exp(-2.5 * dt);
    // Rock back while the arrows show, throw the weight forward off the line, then level out as it slows.
    if (phase === 'show' && shown) l.way = to; else if (v > 20) l.way = Math.atan2(b.vy, b.vx);
    const tilt = calm || b.z > 0 ? 0 : phase === 'show' && shown ? -.1 * Math.hypot(...p) : phase === 'play' ? .16 * Math.min(1, v / TUNE.launch) : 0; l.tilt += (tilt - l.tilt) * Math.min(1, dt * 12);
    idle(l, kinds[b.team], i, v < 15 && b.z <= 0 && phase !== 'play'); l.prec += dt * 14; l.tum = b.z > 0 ? l.tum + dt * 7 : 0;
    if (phase === 'play' && v > 90 && b.z <= 0 && !calm) { const [x, y] = P(b.x, b.y), s = v > 260 ? 2 : 1; for (const o of [-9, 9]) { const [q, r] = flat(-b.vy / v * o, b.vx / v * o); stage.mark(x + q, y + r * K, s, '#2b5226'); } }
  });
  bits = bits.filter(b => { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 420 * dt; return b.t > 0; });
}

window.headknock = { get m() { return m; }, get phase() { return phase; }, get plans() { return plans; }, get sel() { return sel; }, P, stage, hud, set left(v) { left = v; } };
addEventListener('pointerdown', () => snd.wake(), { once: true, capture: true });
title();
requestAnimationFrame(frame);
