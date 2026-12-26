// Screens, lobby, online sync, aiming, power-up controls, and the main render/simulation loop.
import { TUNE, AX, AY, BOX_Y, STEP, MODES, FORMATIONS, POWERS, clamp, Match } from './rules.js';
import { BOTS, thinkAsync, botUse } from './bot.js';
import { TAU, rnd, Noise } from './bots.js';
import { Stage, BALLS } from './stage.js';
import { CLUBS, carThumb, makeIdlePreview, damageCar } from './cars.js';
import { CREST, clubBadge } from './badges.js';
import { Net } from './net.js';
import { DBG, debugReset, debugHit, debugTrail, debugDraw, tunePanel, tuned, $tip } from './debug.js';

const $ = q => document.querySelector(q), canvas = $('#view'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, stage = new Stage(canvas), snd = new Noise(); snd.heavy = true;
const SIDES = CLUBS, CLUB_KEYS = Object.keys(SIDES), REVEAL = .8;
const set = { mode: 'qualifier', foe: 'normal', side: 'beetle', oppSide: 'hatch', seat: 0, name: 'Player', turned: null, aim: 'drag', ball: 'classic', carBtn: 'left' };
try { Object.assign(set, JSON.parse(localStorage.headknock || '{}')); } catch {}
if (!MODES[set.mode]) set.mode = 'qualifier';
if (!BOTS[set.foe] && set.foe !== 'friend') set.foe = 'normal';
if (!SIDES[set.side]) set.side = 'beetle';
if (!SIDES[set.oppSide] || set.oppSide === set.side) set.oppSide = set.side === 'hatch' ? 'beetle' : 'hatch';
if (set.seat !== 0 && set.seat !== 1) set.seat = 0;
if (set.aim !== 'click') set.aim = 'drag';
if (!BALLS[set.ball]) set.ball = 'classic';
if (!['left', 'right', 'off'].includes(set.carBtn)) set.carBtn = 'left';
stage.setBall(set.ball);
const save = () => { try { localStorage.headknock = JSON.stringify(set); } catch {} }, choose = l => l[Math.floor(Math.random() * l.length)];

let atk = 0, picking = 0, names = ['You', 'Normal bot'];
const formsFor = t => Object.entries(FORMATIONS).filter(([, f]) => f.side === (t === atk ? 'Attack' : 'Defence'));
let m = null, kinds = [set.side, set.oppSide], phase = 'menu', who = 0, plans = [[], []], pre = [], left = 0, drag = null, sel = null, undo = null, placing = false, spot = null, wait = 0, then = null, acc = 0, looks = [], bits = [], waves = [], shake = 0, flash = 0, forms = [], wear = [], frameDt = 0, boxAge = 9, clock = 0, pops = {}, asked = 0, pace = 1, tape = [], film = null, reel = 0;
let netNotice = '', oppReady = false, oppFormReady = false, myLocked = false;
let netSeats = [[], []], netBot = 'normal', myCars = [0, 1, 2, 3], offSeat = -1, idleCars = [];

const net = new Net(onNet);
const online = () => net.online;
const mySide = () => online() ? net.side : (friend() ? who : (offSeat >= 0 ? offSeat : set.seat));
const botSide = () => {
  if (online()) return netSeats[0].length === 0 ? 0 : netSeats[1].length === 0 ? 1 : -1;
  return friend() ? -1 : 1 - (offSeat >= 0 ? offSeat : set.seat);
};
const isCoop = () => online() && (netSeats[mySide()]?.length || 0) > 1;
const isMine = b => online() && b.team === mySide() && myCars.includes(b.i);
const canControl = b => b && b.team === who && (online() ? myCars.includes(b.i) : true);
const friend = () => !online() && set.foe === 'friend';
const T = t => SIDES[kinds[t]], later = (s, f) => { wait = s; then = f; };
const isTouch = () => matchMedia('(pointer: coarse)').matches;
const isPhoneSize = () => Math.min(document.documentElement.clientWidth, document.documentElement.clientHeight) <= 560;
const portraitLock = () => (isTouch() || isPhoneSize()) && document.documentElement.clientHeight > document.documentElement.clientWidth * 1.05;
const turned = () => (isTouch() || isPhoneSize()) ? false : (set.turned ?? document.documentElement.clientHeight > document.documentElement.clientWidth * 1.1);
const lockLandscape = () => { if (isTouch()) screen.orientation?.lock?.('landscape').catch(() => {}); };
const aimedCount = () => { const list = phase === 'plan' ? plans[who] : pre, cars = online() ? myCars : [0, 1, 2, 3]; let n = 0; for (const i of cars) if (list[i] && Math.hypot(...list[i]) > .04) n++; return n; };

const ICON = { drag: '....#####/......###/.....#.##/....#...#/...#....#/..#....../###....../###....../###......', click: '#......../##......./###....../####...../#####..../######.../###....../#.##...../...##....', turn: '..####.../.#....#.#/#......##/#.....###/#......../#......../#......#./.#....#../..####...', sound: '....#..../...##..#./####.#..#/####..#.#/####..#.#/####..#.#/####.#..#/...##..#./....#....', mute: '....#..../...##..../####.#.#./####..#../####.#.#./####...../####...../...##..../....#....', menu: '#########/#########/........./#########/#########/........./#########/#########/.........', next: '..##...../..###..../..####.../.######../#########/..####.../..###..../..##...../.........', mystery: '..#####../.##...##./......##./....###../....##.../........./....##.../....##.../.........',
  beach: '..#####../.#.#.#.#./#..#.#..#/#..#.#..#/#########/#..#.#..#/#..#.#..#/.#.#.#.#./..#####..', moveball: '....#..../...###.../....#..../.#..#..#./#########/.#..#..#./....#..../...###.../....#....', swap: '..#....../.#######./#########/.#######./..#...#../.#######./#########/.#######./......#..', bumpers: '##.....##/###...###/.#.....#./...###.../...###.../...###.../.#.....#./###...###/##.....##', boost: '#...#..../.#...#.../..#...#../...#...#./....#...#/...#...#./..#...#../.#...#.../#...#....', goo: '....#..../...###.../...###.../..#####../.#######./.#.#####./.#..####./..#####../...###...', ramp: '........#/.......##/......###/.....####/....#####/...######/..#######/.########/#########', block: '#########/#..#....#/#########/#....#..#/#########/#....#..#/#########/#..#....#/#########', bighead: '.#######./#########/##..#..##/##..#..##/#########/#########/.#######./...###.../..#####..', ghost: '..#####../.#######./##..#..##/##..#..##/#########/#########/#########/#########/#.##.##.#', moveplayer: '...###.../...###.../....#..../..#####../.#.###.#./....#..../...#.#.../..#...#../.##...##.' };
const icon = k => `<svg viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${(ICON[k] || '........./...###.../..#...#../......#../....##.../....#..../........./....#..../.........').split('/').map((r, y) => [...r.slice(0, 9)].map((c, x) => c === '#' ? `M${x} ${y}h1v1h-1z` : '').join('')).join('')}"/></svg>`;
function face(c, k) { if (!c || !SIDES[k]) return; const t = carThumb(k, SIDES[k].c, SIDES[k].d); c.width = t.width; c.height = t.height; c.getContext('2d').drawImage(t, 0, 0); }

// Cosmetic wear: heavy knocks add up over a match and only change how a car looks.
function scuff(b, hit) { const i = m.bobbles.indexOf(b); if (i < 0 || hit < 240) return; wear[i] = Math.min(1, (wear[i] || 0) + (hit - 160) / 2600); damageCar(stage.cars[i], wear[i]); }
function crunch(b, x, y, hit) { const i = m.bobbles.indexOf(b); if (i < 0) return; stage.dent(i, b, looks[i].yaw, x, y, hit); if (hit > 300) puff(x, y, 9, [T(b.team).c, T(b.team).d, '#b4cbd6'], Math.min(7, hit / 110), 150, 2); scuff(b, hit); }
const hang = to => { if (!calm) pace = Math.min(pace, to); };

function puff(x, y, z, c, n, up = 120, s = 3) { if (calm) n /= 3; for (let i = 0; i < n; i++) bits.push({ x, y, z, vx: rnd(-130, 130), vy: rnd(-130, 130), vz: rnd(30, up), c: Array.isArray(c) ? choose(c) : c, t: rnd(.3, .8), s: rnd(s * .7, s * 1.3) }); }
function wave(x, y, w) { waves.unshift([x, y, 0, w]); waves.length = Math.min(6, waves.length); }
const look = b => looks[m.all.indexOf(b)], twirl = (b, v, p = .3) => { const l = look(b); if (l && !b.ball) { l.w += clamp(v, -16, 16); l.lean = Math.min(.45, l.lean + .06 + p * .28); } }, SPARK = ['#ebede9', '#e8c170', '#de9e41'];
const HEAR = {
  knock: d => { if (d.hit < 25) return; const p = Math.min(1, d.hit / 420); if (d.hit > 220) cheer = Math.max(cheer, Math.min(.6, d.hit / 620)); if (d.ball) { snd.thud(.25 + p * .7); snd.hiss(700, 1, .2 * p, .06); stage.squeeze(Math.atan2(d.ny, d.nx), d.hit); if (d.hit > 420) { wave(d.x, d.y, p * .35); hang(.3); } stage.dent(m.bobbles.indexOf(d.a), d.a, look(d.a).yaw, d.x, d.y, d.hit * .35); if (d.hit > 90) { look(d.a).arm = 1; look(d.a).lean = Math.min(.45, look(d.a).lean + p * .12); } } else { snd.clang(.15 + p * .7); puff(d.x, d.y, 12, SPARK, 3 + p * 12); twirl(d.a, rnd(-9, 9) * p, p); twirl(d.b, rnd(-14, 14) * p, p); if (d.hit > 260) wave(d.x, d.y, p * .7); if (d.hit > 480) hang(.12); crunch(d.a, d.x, d.y, d.hit); crunch(d.b, d.x, d.y, d.hit); } shake = Math.max(shake, p * 5); },
  wall: d => { if (d.hit > 60) { snd.thud(Math.min(.5, d.hit / 700)); twirl(d.b, rnd(-5, 5), Math.min(1, d.hit / 600)); crunch(d.b, d.x, d.y, d.hit * .7); if (d.b.ball) stage.squeeze(Math.atan2(d.y - d.b.y, d.x - d.b.x), d.hit * .8); } },
  bumper: d => { pops[d.corner] = clock; snd.tone(520, 900, .2, .14, 'square'); snd.clang(.4); puff(d.x, d.y, 10, SPARK, 10); wave(d.x, d.y, .6); if (d.b.ball) stage.squeeze(Math.atan2(d.y - d.b.y, d.x - d.b.x), d.hit); else stage.dent(m.bobbles.indexOf(d.b), d.b, look(d.b).yaw, d.x, d.y, d.hit * .5); twirl(d.b, rnd(-14, 14), .8); },
  boost: b => { snd.tone(200, 900, .25, .3, 'sawtooth'); puff(b.x, b.y, 4, '#e8c170', 12); },
  goo: b => { snd.tone(180, 60, .5, .25); puff(b.x, b.y, 4, ['#a8ca58', '#468232'], 10); },
  ramp: () => snd.tone(140, 420, .4, .3),
  land: b => { snd.thud(.4); puff(b.x, b.y, 0, '#7a6a3c', 7, 60); },
  box: d => { [523, 659, 784].forEach((f, i) => setTimeout(() => snd.tone(f, f, .25, .18, 'square'), i * 70)); puff(d.x, d.y, 14, ['#e8c170', '#de9e41', '#ebede9'], 22); wave(d.x, d.y, .7); const showName = !friend() && d.b.team === mySide(); shout(showName ? POWERS[d.kind].name : 'Power-up', d.b.team, true); },
};
function shout(t, team, small) { const s = document.createElement('span'), o = $('#shout'); s.textContent = t; o.className = small ? 'small' : ''; o.style.setProperty('--c', team === undefined ? '#a53030' : T(team).c); o.replaceChildren(s); }

function goalBoard(t) { const o = $('#shout'), n = i => i === t ? `<b class="flip"><s aria-hidden="true">${m.score[i] - 1}</s><u>${m.score[i]}</u></b>` : `<b>${m.score[i]}</b>`; o.className = 'goal'; o.style.setProperty('--c', T(t).c); o.innerHTML = `<div><strong>GOAL</strong><em>${T(t).club}</em><p>${n(0)}<i>to</i>${n(1)}</p></div>`; }

function label(t) {
  if (online()) return names[t] || `Player ${t + 1}`;
  if (friend()) return `Player ${t + 1}`;
  return t === set.seat ? 'You' : BOTS[set.foe].name + ' bot';
}

function setupBoard() {
  $('#board').style.cssText = `--a:${T(0).c};--b:${T(1).c}`;
  [0, 1].forEach(t => { const f = $('#f' + t); face(f, kinds[t]); f.setAttribute('aria-label', T(t).club); });
  $('#shout').replaceChildren();
}

function start() {
  save();
  const s = offSeat >= 0 ? offSeat : set.seat;
  set.seat = s;
  myCars = [0, 1, 2, 3];
  kinds = s === 0 ? [set.side, set.oppSide] : [set.oppSide, set.side];
  names = [label(0), label(1)];
  atk = Math.random() < .5 ? 0 : 1;
  m = new Match(set.mode, Math.random() * 2 ** 32);
  listen(); repair(); m.kickoff('zone', 'zone'); fresh(); setupBoard();
  pickForms(friend() ? 0 : s);
}

function startOnline(msg) {
  kinds = [...msg.clubs];
  netSeats = msg.seats || [[], []];
  netBot = msg.bot || 'normal';
  names = [0, 1].map(s => netSeats[s].length ? netSeats[s].map(p => p.name).join(' & ') : `${BOTS[netBot].name} bot`);
  const meEntry = netSeats.flat().find(p => p.id === net.id);
  myCars = meEntry ? meEntry.cars : [0, 1, 2, 3];
  atk = msg.atk;
  m = new Match(msg.mode, msg.seed);
  listen(); repair(); m.kickoff('zone', 'zone'); fresh(); setupBoard();
  oppFormReady = false; oppReady = false; myLocked = false; matePlans = {}; sentAim = '';
  // Host submits CPU formation automatically when one side is CPU.
  const bs = botSide();
  if (bs >= 0 && net.isHost) net.send({ type: 'form', side: bs, form: choose(formsFor(bs))[0] });
  const ms = mySide();
  if (ms >= 0 && netSeats[ms][0]?.id === net.id) pickForms(ms);
  else { phase = 'wait_form'; close(); hud(); }
}

// Fresh cars and a clean pitch: for a new match and after every goal.
function repair() { wear = []; stage.cast(kinds, SIDES); stage.wipe(); }
function listen() { m.say = (k, d) => { if (k === 'knock') debugHit(d, m); HEAR[k]?.(d); }; }
function fresh() { bits = []; tape = []; film = null; reel = 0; pace = 1; pre = []; pops = {}; looks = m.all.map(b => ({ yaw: b.team ? Math.PI : 0, w: 0, arm: 0, spin: 0, lean: 0, prec: 0, tilt: 0, way: 0, tum: 0, speed: 0, steer: 0, roll: 0, fwd: 1 })); }

function pickForms(t) {
  phase = 'form'; picking = t; oppFormReady = false; myLocked = false;
  const v = turned(), list = formsFor(t), w = t ? 1 : -1;
  if (!list.some(([k]) => k === forms[t])) forms[t] = list[0][0];
  if (!online() && !friend()) forms[1 - t] = choose(formsFor(1 - t))[0];
  else if (!online() && friend() && !t) forms[1] = formsFor(1)[0][0];
  else if (online()) forms[1 - t] = formsFor(1 - t)[0][0];
  hud();
  const show = k => { forms[t] = k; m.kickoff(...forms); fresh(); $('#menu').querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); };
  const view = v ? t ? '-232 -345 464 435' : '-232 -90 464 435' : t ? '-90 -232 435 464' : '-345 -232 435 464', ball = 26 * (atk ? 1 : -1);
  const sideCls = v ? (t ? 'opp-bottom' : 'opp-top') : (t ? 'opp-left' : 'opp-right');
  const head = online() || friend() ? `<small>${label(t)}</small>` : '';
  menu(`<h2>${head}${t === atk ? 'Attack' : 'Defend'}</h2><div class="forms">${list.map(([k, f]) => `<button data-k="${k}"><svg viewBox="${view}" shape-rendering="crispEdges" aria-hidden="true"><g transform="${v ? 'rotate(-90)' : ''}"><path d="M0-203V203M-330-203H330V203H-330ZM${330 * w}-136H${235 * w}V136H${330 * w}" stroke="#efe8d5" stroke-opacity=".6" stroke-width="6" fill="none"/><circle r="71" stroke="#efe8d5" stroke-opacity=".6" stroke-width="6" fill="none"/><path d="M${330 * w}-105V105" stroke="${T(t).c}" stroke-width="16"/><circle cx="${ball}" r="17" fill="#ebede9" stroke="#090a14" stroke-width="7"/>${f.at.map(([x, y]) => `<rect x="${(t ? -x : x) - 23}" y="${y - 23}" width="46" height="46" fill="${T(t).c}" stroke="#090a14" stroke-width="9"/>`).join('')}</g></svg><span><b>${f.name}</b><small>${f.note.join('<br>')}</small></span></button>`).join('')}</div><button class="main" id="play">Line up</button>`, `strip ${sideCls}`);
  $('#menu').querySelectorAll('[data-k]').forEach(b => b.onclick = () => show(b.dataset.k)); show(forms[t]);
  $('#play').onclick = () => {
    if (online()) {
      net.send({ type: 'form', form: forms[t] });
      phase = 'wait_form';
      close();
      hud();
      return;
    }
    if (!t && friend()) return pickForms(1);
    kickoffPlay();
  };
}

function kickoffPlay() {
  m.kickoff(...forms); fresh(); close();
  [440, 440, 880].forEach((f, i) => setTimeout(() => snd.tone(f * 2, f * 2, .15, i === 2 ? .4 : .12, 'square'), i * 160));
  newTurn();
}

// Teammates' arrows online. One can arrive before this side has finished its turn, so each is kept with its turn number.
let matePlans = {}, sentAim = '';
function showMates() {
  for (const p of netSeats[mySide()] || []) {
    const got = matePlans[p.id]; if (p.id === net.id || got?.turn !== m.turn) continue;
    for (const i of p.cars) { const v = got.plan?.[i]; plans[mySide()][i] = Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) ? v : undefined; }
  }
}
function sendAim() {
  if (!online() || phase !== 'plan' || drag || undo || (netSeats[mySide()]?.length || 0) < 2) return;
  const plan = [0, 1, 2, 3].map(i => myCars.includes(i) && plans[mySide()][i] || null), now = m.turn + JSON.stringify(plan);
  if (now !== sentAim) { sentAim = now; net.send({ type: 'aim', turn: m.turn, plan }); }
}

function newTurn() {
  debugReset(); m.startTurn(); stage.heal(.08);
  const mine = mySide();
  plans = [[], []];
  if (!friend()) plans[mine] = pre;
  pre = []; if (online()) showMates();
  oppReady = false; myLocked = false;
  if (m.fresh) { boxAge = 0; snd.tone(900, 300, .12, .4, 'triangle'); }
  const bs = botSide();
  if (bs >= 0) { const k = botUse(m, bs); if (k) { shout(POWERS[k].name, bs, true); snd.tone(500, 180, .3, .3, 'square'); } }
  snap = m.clone(); foePlan = null;
  aim(friend() ? 0 : mine, !!(drag && !drag.shift) || !!sel);
}

let snap = null, foePlan = null;
function again() { if (online() || !snap || !m || !/plan|show|play|rest/.test(phase) || m.winner !== null) return; const mine = plans, s = set.seat; then = null; wait = 0; if (phase !== 'plan') foePlan = plans[1 - s]; debugReset(); m = snap.clone(); listen(); m.resize(); fresh(); plans = [[], []]; plans[s] = mine[s]; aim(s); }
const canPre = () => !friend() && (phase === 'play' || (phase === 'rest' && m?.scored === null));
const readyCar = b => b && b.team === mySide() && (!online() || myCars.includes(b.i)) && Math.hypot(b.vx, b.vy) < 40 && b.z <= 1;
const activePlans = () => phase === 'plan' ? plans[who] : pre;
function aim(t, keep = false) { who = t; phase = 'plan'; left = TUNE.planTime; placing = false; spot = null; if (!keep) drag = sel = undo = null; hud(); }
function drop() { if (undo) activePlans()[undo.b.i] = undo.p; undo = drag = sel = null; hud(); }
const hold = b => { sel = b; undo = { b, p: activePlans()[b.i] }; };

function lock() {
  if (phase !== 'plan') return;
  placing = false; drag = sel = spot = undo = null; snd.tone(300, 600, .2, .1, 'square');
  if (online()) {
    myLocked = true; phase = 'wait_net';
    net.send({ type: 'plan', turn: m.turn, plan: plans[mySide()].map(p => p || null) });
    hud();
    return;
  }
  if (friend() && !who) { phase = 'pass'; hud(); menu(`<h2>Player 2 to aim</h2><p>Player 1’s arrows are hidden. Hand over, then start the clock.</p><button class="main" id="ready">Start</button>`); $('#ready').onclick = () => { close(); aim(1); }; return; }
  phase = 'think'; hud(); const mine = ++asked, bs = botSide();
  setTimeout(async () => {
    const plan = bs < 0 ? null : foePlan || await thinkAsync(m, bs, set.foe);
    if (phase !== 'think' || mine !== asked) return;
    if (plan) plans[bs] = plan;
    revealAndLaunch();
  }, 30);
}

function revealAndLaunch() {
  phase = 'show'; hud();
  later(REVEAL, () => {
    m.launch(plans); phase = 'play'; acc = 0; tape = []; reel = 0;
    tape.push({ t: 0, at: m.all.map(({ x, y, z, vx, vy, r }) => ({ x, y, z, vx, vy, r })), looks: looks.map(l => ({ ...l, phase: 'play' })) });
    snd.rev(); kickOff(); hud();
  });
}

const MUD = ['#5f4d32', '#7c6a41', '#4a7a3a'];
function kickOff() { for (const b of m.bobbles) { const v = Math.hypot(b.vx, b.vy); if (v < 220) continue; const n = calm ? 1 : Math.round(v / 130); for (let i = 0; i < n; i++) bits.push({ x: b.x - b.vx / v * 14 + rnd(-7, 7), y: b.y - b.vy / v * 14 + rnd(-7, 7), z: 2, vx: -b.vx * rnd(.1, .3) + rnd(-30, 30), vy: -b.vy * rnd(.1, .3) + rnd(-30, 30), vz: rnd(50, 130), c: choose(MUD), t: rnd(.35, .7), s: rnd(2, 4.5) }); } }

function over() {
  const goal = m.scored, r = m.settle(); phase = 'rest'; if (goal !== null || r === 'end') { pre = []; drag = sel = undo = null; } hud();
  if (goal !== null) { atk = 1 - goal; film = { goal: reel }; goalBoard(goal); snd.crowd(1); snd.thud(1); shake = calm ? 0 : 10; flash = calm ? 0 : .35; wave(m.ball.x, m.ball.y, 1); puff(m.ball.x, m.ball.y, 20, [T(goal).c, '#ebede9', '#e8c170'], 60, 260); } else if (r === 'golden') shout('Next goal wins', undefined, true);
  const next = () => {
    if (r === 'end') return ended();
    if (goal !== null) {
      repair();
      if (online()) {
        const bs = botSide();
        if (bs >= 0 && net.isHost) net.send({ type: 'form', side: bs, form: choose(formsFor(bs))[0] });
        const ms = mySide();
        if (ms >= 0 && netSeats[ms][0]?.id === net.id) pickForms(ms);
        else { phase = 'wait_form'; close(); hud(); }
      } else pickForms(friend() ? 0 : set.seat);
      return;
    }
    newTurn();
  };
  later(goal !== null ? 2.25 : r === 'golden' ? 1.4 : .25, goal !== null && !calm && tape.length > 8 ? () => replay(next) : next);
}

// Replay only the scoring turn: clean cut from the goal board to turn launch (up to 3.5s before the goal), 1x forward with brief slow-mo at the line.
function replay(next) {
  phase = 'replay'; const end = tape.at(-1).t;
  film = { t: Math.max(tape[0].t, film.goal - 3.5), end: Math.min(end, film.goal + .85), goal: film.goal, m: m.clone(), looks: looks.map(l => ({ ...l })), next, i: 0 };
  film.m.say = null;
  flash = .28;
  roll(0);
  const s = document.createElement('span'), o = $('#shout'); s.textContent = 'Replay · Tap to skip'; o.className = 'replay'; o.replaceChildren(s); hud();
}
function cutFilm() { if (!film) return; const f = film.next; $('#shout').replaceChildren(); film = null; f(); }
function roll(dt) {
  const f = film, was = f.m.ball;
  if (dt > 0) {
    f.t += dt * (f.t > f.goal - .45 && f.t < f.goal + .2 ? .45 : 1);
    if (f.t >= f.end) return cutFilm();
  }
  while (f.i < tape.length - 2 && tape[f.i + 1].t <= f.t) f.i++;
  const a = tape[f.i], b = tape[Math.min(tape.length - 1, f.i + 1)], k = clamp((f.t - a.t) / Math.max(.001, b.t - a.t), 0, 1), x = was.x, y = was.y, on = f.on; f.on = true;
  f.m.all.forEach((q, i) => { for (const p of ['x', 'y', 'z', 'vx', 'vy', 'r']) q[p] = a.at[i][p] + (b.at[i][p] - a.at[i][p]) * k; const l = f.looks[i], A = a.looks[i], B = b.looks[i]; Object.assign(l, A); l.yaw = A.yaw + Math.atan2(Math.sin(B.yaw - A.yaw), Math.cos(B.yaw - A.yaw)) * k; });
  if (dt > 0 && on) stage.roll(f.m.ball.x - x, f.m.ball.y - y);
}

function ended() {
  phase = 'menu'; const w = m.winner;
  const side = t => `<div class="${t === w ? 'won' : ''}" style="--c:${T(t).c}">${clubBadge(kinds[t], T(t).c, T(t).d)}<canvas class="face"></canvas><span>${T(t).club}<small>${label(t)}</small></span><b>${m.score[t]}</b></div>`;
  const heading = online() ? (w === mySide() ? 'You win' : 'You lose') : friend() ? label(w) + ' wins' : w === set.seat ? 'You win' : 'You lose';
  const acts = online()
    ? `<button id="home">Leave room</button><button class="main" id="again">Back to lobby</button>`
    : `<button id="home">Match lobby</button><button class="main" id="again">Play again</button>`;
  menu(`<h1>${heading}</h1><div class="final">${side(0)}${side(1)}</div><p>Full time after ${m.turn} turn${m.turn > 1 ? 's' : ''}</p><div class="acts">${acts}</div>`, 'end');
  $('#menu').querySelectorAll('.face').forEach((c, t) => face(c, kinds[t]));
  $('#again').onclick = () => { if (online()) net.send({ type: 'lobby' }); else start(); };
  $('#home').onclick = () => { if (online()) { net.leave(); title(); } else lobby(); };
}

// --- Network event handler ---
function onNet(msg) {
  if (msg.type === 'err') { netNotice = msg.text; if (phase === 'menu') { if (online()) lobby(); else onlineMenu(); } else shout(msg.text, undefined, true); return; }
  if (msg.type === 'disconnected') { netNotice = 'Disconnected from room'; m = null; title(); return; }
  if (msg.type === 'opp_left') { netNotice = 'Opponent left the room'; phase = 'menu'; then = null; lobby(); return; }
  if (msg.type === 'room') { netNotice = ''; if (phase === 'menu' || phase === 'end') lobby(); return; }
  if (msg.type === 'match_start') { startOnline(msg); return; }
  if (msg.type === 'opp_form') { oppFormReady = true; hud(); return; }
  if (msg.type === 'kickoff') { forms = msg.forms; kickoffPlay(); return; }
  if (msg.type === 'power') {
    if (m && m.use(msg.side, msg.at)) {
      if (msg.kind === 'swap') shake = 6;
      if (msg.side !== mySide()) shout(POWERS[msg.kind].name, msg.side, true);
      spent(msg.kind);
    }
    return;
  }
  if (msg.type === 'mate_plan') { matePlans[msg.id] = msg; if (m && (phase === 'plan' || phase === 'wait_net')) showMates(); return; }
  if (msg.type === 'player_ready') { if (msg.side !== mySide()) oppReady = true; hud(); return; }
  if (msg.type === 'need_bot') {
    thinkAsync(m, msg.side, netBot).then(plan => net.send({ type: 'bot_plan', turn: msg.turn, plan: plan.map(p => p || null) }));
    return;
  }
  if (msg.type === 'launch') {
    plans = msg.plans.map(p => (p || []).map(v => v || undefined));
    revealAndLaunch();
  }
}

function menu(html, how = '') { const el = $('#menu'), had = el.contains(document.activeElement), off = !m || phase === 'menu'; el.className = how; el.innerHTML = `<div>${html}</div>`; el.hidden = false; el.scrollTop = 0; $('#board').hidden = $('#corner').hidden = off; $('#dock').hidden = off || phase === 'form' || phase === 'wait_form'; $('#hint').hidden = true; el.onpointerdown = () => snd.wake(); if (had) el.querySelector('.main')?.focus(); }
function close() { $('#menu').hidden = true; $('#board').hidden = $('#corner').hidden = $('#dock').hidden = false; }
const opts = (key, l) => `<div class="row">${l.map(([k, a, b]) => `<button data-s="${key}" data-k="${k}" aria-pressed="${set[key] === k}">${a}${b ? `<small>${b}</small>` : ''}</button>`).join('')}</div>`;
function choices(after) {
  const all = $('#menu').querySelectorAll('[data-s]');
  all.forEach(b => b.onclick = () => {
    const { s, k } = b.dataset; set[s] = k;
    all.forEach(o => { if (o.dataset.s === s) o.setAttribute('aria-pressed', o === b); });
    save(); tools(); after?.(s, k);
  });
}

function title() {
  if (online()) net.leave();
  phase = 'menu'; then = null; m = null; $('#shout').replaceChildren();
  const note = netNotice ? `<p class="notice">${netNotice}</p>` : '';
  menu(`<div class="tgrid"><div class="top">${CREST}<div class="brand"><small class="sub">Car Football League</small><h1>Bobble Cars</h1><div class="cta"><button class="main" id="play">Play Match</button><button id="online">Online Room</button></div></div></div>${note}<div class="tsets"><fieldset><legend>Aiming</legend>${opts('aim', [['drag', 'Drag', 'Pull an arrow out of a car'], ['click', 'Click to aim', 'Pick a car, then a spot']])}</fieldset><fieldset class="gap"><legend>Ball</legend>${opts('ball', Object.entries(BALLS).map(([k, b]) => [k, b.name, b.note]))}</fieldset><fieldset class="gap"><legend>Next car button</legend>${opts('carBtn', [['left', 'Left thumb'], ['right', 'Right thumb'], ['off', 'Off']])}</fieldset></div></div>
  <details id="powers"><summary>How to play and power-ups</summary><p>Aim all four cars, then both teams move at once. Two grass stripes of aim is full power. To cancel an aim, bring it back to the car.</p><p>Drive into a box on the halfway line to win a power-up for next turn. You hold one at a time.</p><dl>${Object.entries(POWERS).map(([k, p]) => `<div>${icon(k)}<dt>${p.name}</dt><dd>${p.text}</dd></div>`).join('')}</dl></details>`, 'title');
  netNotice = '';
  choices((s, k) => { if (s === 'ball') stage.setBall(k); if (s === 'carBtn') { bars = null; hud(); } });
  $('#play').onclick = () => { lockLandscape(); offSeat = -1; lobby(); };
  $('#online').onclick = () => { lockLandscape(); onlineMenu(); };
}

function onlineMenu(prefill = '') {
  phase = 'menu'; then = null;
  const note = netNotice ? `<p class="notice">${netNotice}</p>` : '';
  menu(`<h2>Online Room</h2><p class="lead">Create a room and share the code, or join a friend's lobby.</p>${note}
    <div class="netform">
      <label>Your name<input id="pname" maxlength="16" value="${set.name.replace(/"/g, '')}" placeholder="Player"></label>
      <div class="netsplit">
        <div class="netbox">
          <h3>Host a match</h3>
          <p>Start a fresh room and pick your side.</p>
          <button class="main" id="create">Create room</button>
        </div>
        <div class="netbox">
          <h3>Join with code</h3>
          <input id="rcode" maxlength="4" value="${prefill.toUpperCase()}" placeholder="ABCD" autocomplete="off">
          <button class="main" id="join">Join room</button>
        </div>
      </div>
    </div>
    <div class="acts"><button id="back">Back</button></div>`, 'online');
  const getName = () => { const v = ($('#pname').value || '').trim() || 'Player'; set.name = v; save(); return v; };
  $('#create').onclick = async () => {
    $('#create').disabled = true; netNotice = '';
    try { await net.create(getName(), set.side, set.mode); } catch (e) { netNotice = e.message; onlineMenu($('#rcode').value); }
  };
  $('#join').onclick = async () => {
    const code = ($('#rcode').value || '').trim().toUpperCase();
    if (code.length < 3) { netNotice = 'Enter a 4-letter room code'; onlineMenu(code); return; }
    $('#join').disabled = true; netNotice = '';
    try { await net.join(code, getName(), set.side); } catch (e) { netNotice = e.message; onlineMenu(code); }
  };
  $('#back').onclick = () => { netNotice = ''; title(); };
}

// Clean Bobble-League-style split lobby: empty slots on entry, arrow team switcher, players bar at bottom, 1v1 & 2vCPU.
function lobby() {
  phase = 'menu'; then = null;
  const isNet = online(), r = net.room;
  const clubs = isNet ? r.clubs : (offSeat === 1 ? [set.oppSide, set.side] : [set.side, set.oppSide]);
  const curMode = isNet ? r.mode : set.mode;
  const curBot = isNet ? r.bot : set.foe;
  const mySeat = isNet ? net.side : offSeat;
  const pLeft = isNet ? r.players.filter(p => p.seat === 0) : (offSeat === 0 ? [{ name: 'You', me: true }] : friend() ? [{ name: 'Player 1', me: true }] : []);
  const pRight = isNet ? r.players.filter(p => p.seat === 1) : (offSeat === 1 ? [{ name: 'You', me: true }] : friend() ? [{ name: 'Player 2', me: true }] : []);
  const bench = isNet ? r.players.filter(p => p.seat === -1) : (offSeat === -1 && !friend() ? [{ name: 'You', me: true }] : []);
  const hasCpu = isNet ? (pLeft.length === 0 || pRight.length === 0) : !friend();

  const sidePanel = (s, club, list) => {
    const C = SIDES[club];
    const tag = s === 0 ? 'Home · Left' : 'Away · Right';
    const isMine = isNet ? mySeat === s : (friend() || offSeat === s);
    const canCycle = isNet ? (mySeat === s || net.isHost) : true;
    const cpuLabel = list.length === 0 && (isNet ? (pLeft.length + pRight.length > 0) : offSeat >= 0 && !friend())
      ? `${BOTS[curBot === 'friend' ? 'normal' : curBot].name} CPU`
      : '';
    const seatsHtml = list.length
      ? list.map((p, idx) => `<span class="pill${p.id === net.id || p.me ? ' me' : ''}">${p.name}${list.length === 2 ? ` · ${idx ? 'Cars 3-4' : 'Cars 1-2'}` : ''}${p.ready ? ' ✓' : ''}</span>`).join('')
      : (cpuLabel ? `<span class="pill empty">${cpuLabel}</span>` : '');
    const joinBtn = isNet
      ? (mySeat === s
          ? `<button class="seatbtn" data-seat="-1">Leave side</button>`
          : list.length < 2 ? `<button class="seatbtn" data-seat="${s}">${list.length === 1 ? 'Join co-op (2vCPU)' : `Join ${s ? 'Right' : 'Left'}`}</button>` : '')
      : (!friend()
          ? (offSeat === s ? `<button class="seatbtn" data-seat="-1">Leave side</button>` : `<button class="seatbtn" data-seat="${s}">Join ${s ? 'Right' : 'Left'}</button>`)
          : '');
    return `<section class="side${isMine ? ' mine' : ''}" style="--c:${C.c}">
      <header><span>${tag}</span><div class="slots">${seatsHtml}</div></header>
      <div class="carousel">
        <button class="arr" data-step="${s}" data-dir="-1"${canCycle ? '' : ' disabled'} aria-label="Previous club">◀</button>
        <div class="show" style="--c:${C.c}">
          ${clubBadge(club, C.c, C.d)}
          <canvas class="face" data-club="${club}"></canvas>
          <div><b>${C.club}</b><i>${C.name}</i><small>${C.note}</small></div>
        </div>
        <button class="arr" data-step="${s}" data-dir="1"${canCycle ? '' : ' disabled'} aria-label="Next club">▶</button>
      </div>
      ${joinBtn}
    </section>`;
  };

  const head = isNet
    ? `<div class="lhead"><h2>Match Lobby</h2><div class="roombar"><span class="code">Room <b>${r.code}</b></span><button id="copy">Copy link</button></div></div>`
    : `<div class="lhead"><h2>Match Lobby</h2><div class="modebar"><button data-offmode="bot" aria-pressed="${!friend()}">vs CPU</button><button data-offmode="friend" aria-pressed="${friend()}">Local 2P</button></div></div>`;

  const note = netNotice ? `<p class="notice">${netNotice}</p>` : '';
  const matchTag = isNet
    ? (pLeft.length === 2 && pRight.length === 0 || pRight.length === 2 && pLeft.length === 0 ? '2vCPU Co-op' : pLeft.length > 0 && pRight.length > 0 ? `${pLeft.length}v${pRight.length} Online` : pLeft.length + pRight.length === 1 ? '1vCPU' : 'Pick a side to play')
    : (friend() ? 'Local 2 Players' : offSeat >= 0 ? '1vCPU' : 'Pick Left or Right below');

  const playersBar = `<div class="bench"><b>Players</b><div class="plist">${
    bench.length
      ? bench.map(p => `<span class="pill${p.id === net.id || p.me ? ' me' : ''}">${p.name}</span>`).join('')
      : `<span class="muted">Everyone seated</span>`
  }</div><span class="mtag">${matchTag}</span></div>`;

  const modeRow = isNet && !net.isHost
    ? `<p class="linfo">${MODES[curMode].name} (${MODES[curMode].goals}g · ${MODES[curMode].turns}t)${hasCpu ? ` · ${BOTS[curBot].name} CPU` : ''} · Waiting for host</p>`
    : `<div class="lopts"><fieldset><legend>Match</legend><div class="row">${Object.entries(MODES).map(([k, q]) => `<button data-lmode="${k}" aria-pressed="${curMode === k}">${q.name}<small>${q.goals}g</small></button>`).join('')}</div></fieldset>${
        hasCpu ? `<fieldset><legend>CPU</legend><div class="row">${Object.entries(BOTS).map(([k, b]) => `<button data-lbot="${k}" aria-pressed="${(curBot === 'friend' ? 'normal' : curBot) === k}">${b.name}</button>`).join('')}</div></fieldset>` : ''
      }</div>`;

  const readyToStart = isNet ? (net.isHost && (pLeft.length > 0 || pRight.length > 0)) : (friend() || offSeat >= 0);
  const me = isNet ? net.me : null;
  const mainBtn = isNet
    ? (net.isHost
        ? `<button class="main" id="play"${readyToStart ? '' : ' disabled'}>${readyToStart ? 'Kick off' : 'Join a side first'}</button>`
        : `<button class="main" id="ready"${mySeat >= 0 ? '' : ' disabled'}>${me?.ready ? 'Not ready' : 'Ready up'}</button>`)
    : `<button class="main" id="play"${readyToStart ? '' : ' disabled'}>${readyToStart ? 'Kick off' : 'Pick a side'}</button>`;

  menu(`${head}${note}<div class="split2">${sidePanel(0, clubs[0], pLeft)}${sidePanel(1, clubs[1], pRight)}</div>${playersBar}${modeRow}<div class="acts"><button id="back">${isNet ? 'Leave room' : 'Back'}</button>${mainBtn}</div>`, 'lobby');

  idleCars = [...$('#menu').querySelectorAll('canvas[data-club]')].map(c => {
    const k = c.dataset.club, p = makeIdlePreview(k, SIDES[k].c, SIDES[k].d);
    p.tick(c, .016, calm);
    return { c, p };
  });

  $('#menu').querySelectorAll('[data-step]').forEach(b => b.onclick = () => {
    const s = Number(b.dataset.step), dir = Number(b.dataset.dir);
    const cur = CLUB_KEYS.indexOf(clubs[s]);
    const next = CLUB_KEYS[(cur + dir + CLUB_KEYS.length) % CLUB_KEYS.length];
    if (isNet) { net.send({ type: 'club', side: s, club: next }); if (s === mySeat) { set.side = next; save(); } return; }
    if ((offSeat === 1 && s === 1) || (offSeat !== 1 && s === 0)) set.side = next; else set.oppSide = next;
    save(); lobby();
  });

  $('#menu').querySelectorAll('[data-seat]').forEach(b => b.onclick = () => {
    const s = Number(b.dataset.seat);
    if (isNet) { net.send({ type: 'seat', side: s }); return; }
    offSeat = s; if (s >= 0) { set.seat = s; save(); } lobby();
  });

  $('#menu').querySelectorAll('[data-lmode]').forEach(b => b.onclick = () => {
    if (isNet) net.send({ type: 'mode', mode: b.dataset.lmode });
    else { set.mode = b.dataset.lmode; save(); lobby(); }
  });
  $('#menu').querySelectorAll('[data-lbot]').forEach(b => b.onclick = () => {
    if (isNet) net.send({ type: 'bot', level: b.dataset.lbot });
    else { set.foe = b.dataset.lbot; save(); lobby(); }
  });
  $('#menu').querySelectorAll('[data-offmode]').forEach(b => b.onclick = () => {
    set.foe = b.dataset.offmode === 'friend' ? 'friend' : (BOTS[set.foe] ? set.foe : 'normal');
    save(); lobby();
  });

  if (isNet) {
    $('#copy').onclick = () => {
      const url = `${location.origin}${location.pathname}?room=${r.code}`;
      navigator.clipboard?.writeText(url).then(() => { $('#copy').textContent = 'Copied!'; setTimeout(() => { if ($('#copy')) $('#copy').textContent = 'Copy link'; }, 1400); }).catch(() => prompt('Share this link:', url));
    };
    if ($('#play')) $('#play').onclick = () => { lockLandscape(); net.send({ type: 'start' }); };
    if ($('#ready')) $('#ready').onclick = () => net.send({ type: 'ready', ready: !me?.ready });
    $('#back').onclick = () => { net.leave(); title(); };
  } else {
    $('#back').onclick = title;
    $('#play').onclick = () => { lockLandscape(); start(); };
  }
}

function hud() {
  if (!m) return;
  const on = phase === 'plan', aimed = on ? aimedCount() : 0;
  [0, 1].forEach(t => $('#s' + t).textContent = m.score[t]);
  $('#turn').textContent = m.golden ? 'Golden' : `${Math.max(1, m.turn)}/${MODES[m.mode].turns}`;
  $('#box').textContent = !m.turn ? 'Turns' : m.fresh ? 'New box' : `Box in ${m.untilBox}`;
  const go = $('#go'), total = online() ? myCars.length : 4;
  go.disabled = !on;
  go.classList.toggle('all', on && aimed === total);
  go.textContent = phase === 'wait_net' ? 'Locked' : !on ? 'Ready' : aimed === total ? `Go! ${total}/${total}` : aimed > 0 ? `Ready ${aimed}/${total}` : 'Ready';
  ticks();
  const bs = botSide();
  [0, 1].forEach(t => {
    const b = $('#p' + t), k = m.hand[t], p = POWERS[k];
    const mine = t === who && t !== bs && (!online() || t === mySide());
    const now = mine && on && p;
    b.disabled = !now; b.className = 'power' + (p ? ' has' : '') + (mine ? ' mine' : ' alt');
    b.setAttribute('aria-pressed', !!(now && placing));
    if (!mine) {
      b.innerHTML = p ? `${icon('mystery')}<span><b>Power-up</b><small>Hidden</small></span>` : '';
      return;
    }
    b.innerHTML = `${icon(k)}<span><b>${p ? now && placing ? p.use === 'bobble' ? k === 'moveplayer' ? 'Tap any car' : 'Tap your car' : p.aim ? 'Place & turn' : 'Tap pitch' : p.name : 'No power-up'}</b><small>${p ? p.text : 'Hit a box to win one'}</small></span>${now ? placing ? '<em>Cancel</em>' : '<em>Use<i> (P)</i></em>' : ''}`;
  });
  const nc = $('#nextcar'), showNc = set.carBtn !== 'off' && (on || canPre()) && !placing;
  nc.hidden = !showNc;
  if (showNc) nc.innerHTML = `${icon('next')}<span>Next car</span>`;
  $('#ui').classList.toggle('cb-left', set.carBtn === 'left');
  $('#ui').classList.toggle('cb-right', set.carBtn === 'right');
  const h = $('#hint'); let msg = '';
  if (phase === 'wait_form') msg = 'Formation locked — waiting for opponent…';
  else if (phase === 'wait_net') msg = 'Moves locked — waiting for opponent…';
  else if (online() && phase === 'form' && oppFormReady) msg = 'Opponent is lined up — pick your formation';
  else if (online() && on && oppReady) msg = 'Opponent is ready!';
  else if (on && placing && m.hand[who]) { const k = m.hand[who], p = POWERS[k]; msg = p.use === 'bobble' ? (k === 'moveplayer' ? `Tap any car for ${p.name}` : `Tap one of your cars for ${p.name}`) : p.aim ? `Drag on the pitch to place & aim ${p.name}` : `Tap the pitch to place ${p.name}`; }
  else if (on && m.turn <= 1 && aimed === 0) msg = set.aim === 'click' ? `Tap a car, then tap where to aim it (up to ${online() ? myCars.length : 4})` : `Drag any of your ${online() ? myCars.length : 4} cars to aim, then tap Ready`;
  h.textContent = msg; h.hidden = !msg;
}
function ticks() { const on = phase === 'plan', n = on ? Math.max(0, Math.ceil(left)) : 0, c = $('#clock'); c.textContent = on ? n : ''; c.className = on && n <= 5 ? 'low' : ''; }
function tools() { for (const [id, i, t, tip] of [['aimode', set.aim, set.aim === 'drag' ? 'Drag aim' : 'Click aim', 'Switch between dragging and clicking to aim'], ['turnit', 'turn', 'Rotate', 'Rotate the pitch'], ['mute', snd.on ? 'sound' : 'mute', snd.on ? 'Sound on' : 'Sound off', 'Turn sound on or off'], ['quit', 'menu', 'Menu', 'Leave the match']]) { const b = $('#' + id); b.innerHTML = `${icon(i)}<span>${t}</span>`; b.title = tip; b.setAttribute('aria-label', t); } }
function spent(k) { placing = false; spot = null; snd.tone(500, 1000, .3, .2, 'square'); const p = POWERS[k]; if (p.resets) left = TUNE.planTime; hud(); }
const usePower = () => {
  snd.wake(); const k = m?.hand[who]; if (phase !== 'plan' || !k) return;
  if (undo) drop();
  if (POWERS[k].use === 'now') {
    if (online()) { net.send({ type: 'power', kind: k, at: {} }); return; }
    if (m.use(who)) { if (k === 'swap') shake = 6; spent(k); }
  } else { placing = !placing; sel = spot = null; hud(); }
};
function cycleCar() {
  const preAim = canPre();
  if (!m || (phase !== 'plan' && !preAim) || placing) return;
  snd.wake();
  if (undo) drop();
  const list = m.bobbles.filter(b => canControl(b) && (!preAim || readyCar(b)));
  if (!list.length) return;
  const plan = activePlans(), idx = list.indexOf(sel);
  const ordered = idx >= 0 ? [...list.slice(idx + 1), ...list.slice(0, idx + 1)] : list;
  const next = ordered.find(b => !plan[b.i] || Math.hypot(...plan[b.i]) <= .04) || ordered[0];
  sel = next;
  snd.tone(420, 520, .09, .05, 'square');
}
$('#nextcar').onclick = e => { e.stopPropagation(); cycleCar(); };
$('#p0').onclick = () => who === 0 && usePower(); $('#p1').onclick = () => who === 1 && usePower();
$('#go').onclick = () => { snd.wake(); if (phase === 'plan') drop(); lock(); }; $('#mute').onclick = () => { snd.wake(); snd.on = !snd.on; tools(); }; $('#aimode').onclick = () => { drop(); set.aim = set.aim === 'drag' ? 'click' : 'drag'; save(); tools(); }; $('#quit').onclick = title; $('#turnit').onclick = () => { set.turned = !turned(); drop(); save(); if (phase === 'form') pickForms(picking); };
let wasTurned = turned(); addEventListener('resize', () => { if (turned() !== wasTurned) { wasTurned = turned(); if (phase === 'form') pickForms(picking); } });
$('#ui').addEventListener('click', e => { if (e.detail) document.activeElement?.blur?.(); });
addEventListener('keydown', e => {
  const on = e.target.tagName, go = e.key === 'Enter' || e.key === ' '; if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || on === 'SELECT' || go && /BUTTON|SUMMARY|INPUT|TEXTAREA/.test(on)) return;
  if (go) { e.preventDefault(); snd.wake(); if (phase === 'replay') cutFilm(); else if ($('#menu').hidden) lock(); else $('#menu .main')?.click(); }
  if (e.key === 'p' || e.key === 'P') usePower(); if (e.key === 'd' || e.key === 'D') debugFlip(); if (DBG.on && (e.key === 'r' || e.key === 'R')) again(); if (e.key === 'Escape' && (phase === 'plan' || canPre())) { placing = false; spot = null; drop(); hud(); }
});

const near = (e, any, onlyReady = false) => {
  const [gx, gy] = stage.world(e), [bx, by] = stage.world(e, 14);
  let best = null, d = Math.max(e.pointerType === 'mouse' ? 38 : 44, (e.pointerType === 'mouse' ? 30 : 50) / stage.scale);
  for (const b of m.bobbles) { const q = Math.min(Math.hypot(b.x - gx, b.y - gy), Math.hypot(b.x - bx, b.y - by)); if ((any || canControl(b)) && (!onlyReady || readyCar(b)) && q < d) { d = q; best = b; } }
  return best;
};
const DEAD = 10, HALFWAY = 55, FULL = 110, LEAST = 36, top = b => TUNE.launch * (b.big ? TUNE.bighead.launch : 1);
function rollOf(v) { const { drag: d, rub: r } = TUNE.bobble; return d < .001 ? r ? v * v / 2 / r : v : r ? v / d - r / d / d * Math.log1p(v * d / r) : v / d; }
const floorOf = b => Math.min(.4, LEAST / rollOf(top(b)));
function powerOf(b, d) {
  if (d < DEAD) return 0; if (d >= FULL) return 1; const least = floorOf(b), part = d < HALFWAY ? least + (.5 - least) * (d - DEAD) / (HALFWAY - DEAD) : d / FULL, v = top(b), far = part * rollOf(v);
  let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const q = (lo + hi) / 2; if (rollOf(v * q) < far) lo = q; else hi = q; } return hi;
}
function dragOf(b, l) { const v = top(b), part = Math.min(1, rollOf(v * l) / rollOf(v)), least = floorOf(b); return part >= .5 ? part * FULL : part > least ? DEAD + (part - least) / (.5 - least) * (HALFWAY - DEAD) : DEAD * part / least; }
const setAim = (b, e, direct, ox, oy) => {
  const [x, y] = stage.world(e);
  let dx = x - ox, dy = y - oy;
  if (direct) {
    const k = m.ball, lift = k.r, [ux, uy] = stage.world(e, lift), over = clamp(2.5 - Math.hypot(ux - k.x, uy - k.y) / k.r * 1.5, 0, 1), [ax, ay] = stage.world(e, lift * over);
    dx = ax - b.x; dy = ay - b.y;
  }
  const far = Math.hypot(dx, dy), l = powerOf(b, far), list = activePlans(), had = !!list[b.i];
  list[b.i] = l ? [dx / far * l, dy / far * l] : undefined;
  if (had !== !!list[b.i]) hud();
};
canvas.onpointerdown = e => { if (phase === 'replay') return cutFilm(); snd.wake(); const preAim = canPre(); if ((phase !== 'plan' && !preAim) || drag || e.button > 0) return; const [x, y] = stage.world(e), k = m.hand[who]; canvas.setPointerCapture(e.pointerId);
  if (!preAim && DBG.move && !online()) { const [px, py] = stage.world(e, 5), b = m.all.reduce((a, b) => Math.hypot(b.x - px, b.y - py) < Math.hypot(a.x - px, a.y - py) ? b : a); if (Math.hypot(b.x - px, b.y - py) < 40) drag = { b, id: e.pointerId, shift: true }; return; }
  if (!preAim && placing) {
    if (POWERS[k].use === 'bobble') {
      const b = near(e, k === 'moveplayer');
      if (b) {
        if (online()) net.send({ type: 'power', kind: k, at: { i: b.i, team: b.team } });
        else if (m.use(who, { i: b.i, team: b.team })) spent(k);
      }
    } else spot = { x, y, a: who ? Math.PI : 0, down: true };
    return;
  }
  const on = set.aim === 'click' && sel ? null : near(e, false, preAim), b = on || (preAim ? (readyCar(sel) ? sel : null) : sel); if (!b) return; if (b !== sel) snd.tone(400, 500, .12, .06, 'square');
  if (set.aim === 'click') { if (on) hold(b); else setAim(b, e, true); drag = { b, x, y, id: e.pointerId, moved: !on, direct: true, on: !!on, click: true }; return; }
  hold(b);
  const tapAim = !on && e.pointerType === 'mouse';
  drag = { b, x, y, id: e.pointerId, moved: tapAim, direct: !!on || e.pointerType === 'mouse', on: !!on };
  if (tapAim) setAim(b, e, true, x, y); };
canvas.onpointermove = e => { const preAim = canPre(); if (phase !== 'plan' && !preAim) return; const [x, y] = stage.world(e);
  if (!preAim && placing) { if (POWERS[m.hand[who]].use !== 'field') return; if (spot?.down) { if (Math.hypot(x - spot.x, y - spot.y) > 14) spot.a = Math.atan2(y - spot.y, x - spot.x); } else if (e.pointerType === 'mouse') spot = { x, y, a: who ? Math.PI : 0 }; return; }
  if (!drag && sel && set.aim === 'click' && e.pointerType === 'mouse') setAim(sel, e, true);
  if (!drag || e.pointerId !== drag.id) return; if (drag.shift) { drag.b.x = clamp(x, -AX + 30, AX - 30); drag.b.y = clamp(y, -AY + 30, AY - 30); return; } if (Math.hypot(x - drag.x, y - drag.y) > (drag.click ? 14 : 4)) drag.moved = true; if (!drag.moved) return;
  setAim(drag.b, e, drag.direct, drag.x, drag.y); };
canvas.onpointerup = e => { if (drag && e.pointerId !== drag.id) return; if (drag?.shift) snap = m.clone(); if (drag && !drag.shift && !drag.on && !drag.moved && (phase === 'plan' || canPre())) setAim(drag.b, e, true, drag.x, drag.y); if (drag && (!drag.click || drag.moved)) { undo = null; if (drag.click) sel = null; } drag = null;
  if (phase === 'plan' && placing && spot?.down) {
    const k = m.hand[who];
    if (m.canPlace(k, spot.x, spot.y)) {
      if (online()) { net.send({ type: 'power', kind: k, at: { x: spot.x, y: spot.y, a: spot.a } }); placing = false; spot = null; hud(); }
      else if (m.use(who, spot)) spent(k);
    } else { spot = null; snd.tone(160, 100, .4, .2, 'square'); }
  } };
canvas.onpointercancel = e => { spot = null; if (drag && e.pointerId === drag.id) { if (drag.shift) drag = null; else drop(); } };

function debugFlip() { DBG.on = !DBG.on; $tip(); if (!DBG.on) { DBG.freeze = DBG.move = false; DBG.speed = 1; $('#tune').innerHTML = ''; } else tunePanel($('#tune'), { again, shut: debugFlip, changed: () => m?.resize(), give: k => { if (!m || phase !== 'plan' || online()) return; m.hand[who] = k; if (snap) snap.hand[who] = k; placing = false; spot = null; hud(); } }); $('#tune').hidden = !DBG.on; document.body.classList.toggle('tuning', DBG.on); }
$('#fps').onclick = debugFlip;

let bars = null; document.fonts?.ready.then(() => { bars = null; });
function room() {
  const cw = canvas.clientWidth, ch = canvas.clientHeight, form = phase === 'form', lock = portraitLock();
  $('#rotate').hidden = !lock;
  const mob = cw > ch && (isTouch() || ch <= 500), k = [cw, ch, turned(), form && picking + 1, mob, lock].join(); if (bars?.k === k) return bars;
  const wide = cw > ch, fit = wide ? Math.min(cw / 1280, ch / 800) : Math.min(cw / 600, ch / 900);
  const z = mob ? Math.min(1, ch / 350) : isTouch() ? Math.max(1, fit) : Math.max(.45, fit), w = cw / z, h = ch / z, ui = $('#ui');
  ui.style.cssText = `width:${w}px;height:${h}px;transform:scale(${z});--vw:${w / 100}px;--vh:${h / 100}px`;
  for (const [c, on] of [['w860', w <= 860], ['w700', w <= 700], ['h460', h <= 460], ['mob', mob]]) ui.classList.toggle(c, on);
  const board = $('#board'), low = $('#dock'), startEl = $('#start'), hid = [board.hidden, low.hidden]; board.hidden = low.hidden = false;
  const top = (board.offsetTop + board.offsetHeight + (mob ? 4 : 8)) * z, bottom = (form || mob) ? (mob ? 6 : 10) * z : (h - (low.offsetTop + startEl.offsetTop) + 8) * z; [board.hidden, low.hidden] = hid;
  return bars = { k, top, bottom, mob };
}

function draw() {
  const { top, bottom, mob } = room(); stage.fit(turned(), top, bottom, mob); stage.begin();
  const film0 = phase === 'replay' && film?.m ? film : null, m0 = m, looks0 = looks;
  if (film0) { m = film0.m; looks = film0.looks; }
  try {
    const men = m ? m.bobbles : [];
    stage.sync(m, looks, men.length, T, { dt: frameDt, clock, calm, pops, boxAge });
    if (m && phase !== 'replay') {
      const beat = calm ? 0 : Math.sin(clock * 8) * 1.5, coop = isCoop(); for (const y of [-BOX_Y, BOX_Y]) stage.ring(0, y, 19, '#ebede9', 2, 12, .7);
      for (const b of men) { const mine = canControl(b), unAimed = phase === 'plan' && mine && !plans[who][b.i]; stage.ring(b.x, b.y, b.r + 6, T(b.team).c, unAimed ? 3.5 : 2.2, 0, unAimed ? .95 : mine ? .75 : .42); if (coop && phase === 'plan' && isMine(b)) stage.ring(b.x, b.y, b.r + 9.5, '#efe8d5', 1.8, 10, .7); }
      if (phase === 'plan') stage.ring(m.ball.x, m.ball.y, m.ball.r + 4, '#ebede9', 1.5);
      if (phase === 'plan') for (const b of m.bobbles) { const k = placing && m.hand[who], hot = k && (b.team === who && POWERS[k].use === 'bobble' || k === 'moveplayer'); if (hot) stage.ring(b.x, b.y, b.r + 11 + beat, '#efe8d5', 3); }
      if ((phase === 'plan' || canPre()) && sel && !placing) stage.ring(sel.x, sel.y, sel.r + 10 + beat * .45, '#f2da78', 2.8, 0, .92);
      const aiming = (drag && !drag.shift ? drag.b : null) || ((phase === 'plan' || canPre()) ? sel : null);
      if (aiming && !placing) { stage.ring(aiming.x, aiming.y, HALFWAY, '#efe8d5', 1.5, 16, .35); stage.ring(aiming.x, aiming.y, FULL, '#efe8d5', 1.5, 0, .24); }
      if (phase === 'plan' || phase === 'wait_net' || phase === 'show') for (const b of m.bobbles) { const p = plans[b.team][b.i], l = p && Math.hypot(...p); if (l > .04 && (phase === 'show' || b.team === who)) { const mate = coop && phase !== 'show' && b.team === who && !myCars.includes(b.i); stage.arrow(b.x, b.y, Math.atan2(p[1], p[0]), b.r + 4, b.r + 12 + dragOf(b, l), T(b.team).c, clock, mate ? .52 : 1); } }
      if (canPre()) for (const b of m.bobbles) { if (b.team !== mySide()) continue; const p = pre[b.i], l = p && Math.hypot(...p); if (l > .04) stage.arrow(b.x, b.y, Math.atan2(p[1], p[0]), b.r + 4, b.r + 12 + dragOf(b, l), T(mySide()).c, clock); }
      if (!calm) for (const [x, y, t, w] of waves) stage.ring(x, y, 12 + 190 * t, '#efe8d5', 5 * w + 1, 0, Math.exp(-t * 4) * w * .8);
    }
    const k = m && placing && spot && m.hand[who]; stage.preview(k, spot?.x, spot?.y, spot?.a, k && m.canPlace(k, spot.x, spot.y)); stage.bits(bits);
    if (DBG.on && $('#dbg') && m && /plan|show|play|rest/.test(phase)) { debugDraw(stage.g, m, plans, phase, who, sel, t => T(t).c); if ($('#dbg').textContent !== DBG.text) $('#dbg').textContent = DBG.text; }
    stage.draw({ shake: calm ? 0 : shake, flash, spots, clock: calm ? 0 : clock % 1000, hype: calm ? 0 : cheer, dt: frameDt });
  } finally { m = m0; looks = looks0; }
}

const SPOTS = [[-170, -95], [170, -95], [-170, 95], [170, 95]], spots = SPOTS.map(s => [...s]); let cheer = 0;
function lights(dt) {
  cheer = Math.max(0, cheer - dt * .3); const goal = phase === 'rest' && m?.scored !== null && m?.scored !== undefined; if (goal) cheer = 1; else if (phase === 'play') cheer = Math.max(cheer, Math.min(.5, Math.max(0, Math.abs(m.ball.x) - 190) / 200));
  spots.forEach((s, i) => { const [a, b] = SPOTS[i], t = clock * .5 + i * 1.9, to = calm ? [a, b] : goal ? [m.ball.x + Math.cos(clock * 2.4 + i * TAU / 4) * 55, m.ball.y + Math.sin(clock * 2.4 + i * TAU / 4) * 45] : phase === 'play' && i < 2 ? [m.ball.x, m.ball.y] : [a + Math.sin(t) * 70, b + Math.cos(t * 1.3) * 40]; for (const j of [0, 1]) s[j] += (to[j] - s[j]) * Math.min(1, dt * 3); });
}

let was = performance.now(), fpsT = was, fpsN = 0;
function frame(now) {
  requestAnimationFrame(frame); const gap = drag || placing || undo ? 0 : 16; if (now - was < gap - 3) return;
  const dt = Math.min(.12, (now - was) / 1000); was = now; tick(dt); draw(); fpsN++;
  if (now - fpsT >= 500) { $('#fps').textContent = Math.round(fpsN * 1000 / (now - fpsT)) + ' fps' + (Object.keys(tuned()).length ? ' (numbers changed)' : ''); fpsT = now; fpsN = 0; }
}

function tick(dt) {
  frameDt = dt; clock += dt; boxAge += dt; lights(dt); shake = Math.max(0, shake - dt * 22); flash = Math.max(0, flash - dt * 1.4); pace += (1 - pace) * Math.min(1, dt * 7); if (phase === 'replay' && film) roll(dt); waves = waves.map(([x, y, t, w]) => [x, y, t + dt, w]).filter(w => w[2] < 1.2);
  if (phase === 'menu' && idleCars.length && !$('#menu').hidden && $('#menu').className === 'lobby') {
    for (const item of idleCars) if (item.c.isConnected) item.p.tick(item.c, dt, calm);
  }
  sendAim();
  if (phase === 'plan') { const a = Math.ceil(left); if (!DBG.freeze && !portraitLock()) left -= dt; if (Math.ceil(left) !== a) { ticks(); if (left < 5) snd.tone(880, 880, .12, .05, 'square'); } if (left <= 0) lock(); }
  const live = () => phase === 'play' || phase === 'rest' && m.scored !== null;
  if (live()) {
    const go = dt * DBG.speed * pace; acc += go; reel += go; const had = m.box;
    while (acc >= STEP && live()) { acc -= STEP; debugTrail(m); const x = m.ball.x, y = m.ball.y, end = m.step(); stage.roll(m.ball.x - x, m.ball.y - y, m.ball.spin * STEP); if (end && phase === 'play') over(); }
    if (had && !m.box) hud();
    if (phase === 'play' || film && reel < film.goal + .95) tape.push({ t: reel, at: m.all.map(({ x, y, z, vx, vy, r }) => ({ x, y, z, vx, vy, r })), looks: looks.map(l => ({ ...l, phase: 'play' })) });
    while (tape.length && tape[0].t < reel - 10) tape.shift();
  }
  if (then && (wait -= dt) <= 0) { const f = then; then = null; f(); }
  if (m) m.bobbles.forEach((b, i) => {
    const l = looks[i], v = Math.hypot(b.vx, b.vy), qp = canPre() && b.team === mySide() ? pre[b.i] : null, p = plans[b.team][b.i], shown = p && (phase === 'show' || (phase === 'plan' || phase === 'wait_net') && b.team === who), to = shown ? Math.atan2(p[1], p[0]) : qp && v < 25 ? Math.atan2(qp[1], qp[0]) : null;
    l.steer = 0; l.roll = 0; l.fwd = 1;
    if (to !== null && (phase === 'plan' || phase === 'wait_net' || phase === 'show' || qp && v < 25)) {
      const d = Math.atan2(Math.sin(to - l.yaw), Math.cos(to - l.yaw)), step = clamp(d * 7, -6.5, 6.5) * dt;
      l.yaw += step; l.w = 0;
      if (Math.abs(d) > .04) { l.steer = clamp(d * .9, -.52, .52); l.roll = clamp(-step / Math.max(dt, .001) * .04, -.2, .2); }
    } else if (phase === 'play' && v > 25 && b.z <= 1) {
      const move = Math.atan2(b.vy, b.vx), diff = Math.atan2(Math.sin(move - l.yaw), Math.cos(move - l.yaw));
      if (Math.abs(diff) > 2.15) {
        const rev = Math.atan2(Math.sin(move + Math.PI - l.yaw), Math.cos(move + Math.PI - l.yaw));
        l.yaw += clamp(rev * 3.5, -4, 4) * dt; l.fwd = -1; l.steer = clamp(-rev * .8, -.45, .45); l.roll = clamp(rev * .3, -.25, .25);
      } else {
        const grip = Math.max(.15, 1 - Math.abs(l.w) / 10);
        l.yaw += clamp(diff * 4.5 * grip, -5.5, 5.5) * dt; l.steer = clamp(diff * .85, -.52, .52); l.roll = clamp(-diff * Math.min(1, v / 220) * .45, -.3, .3);
      }
    }
    l.yaw += l.w * dt; l.w *= Math.exp(-2.2 * dt); l.arm = Math.max(0, l.arm - dt * 3); l.spin = (l.spin + dt * (phase === 'play' ? 10 + v * .06 : 4)) % TAU; l.lean = l.lean < .02 ? 0 : l.lean * Math.exp(-2.5 * dt);
    if (phase === 'show' && shown) l.way = to; else if (v > 20) l.way = Math.atan2(b.vy, b.vx);
    const tilt = calm || b.z > 0 ? 0 : phase === 'show' && shown ? -.1 * Math.hypot(...p) : phase === 'play' ? .16 * Math.min(1, v / TUNE.launch) : 0; l.tilt += (tilt - l.tilt) * Math.min(1, dt * 12);
    l.prec += dt * 14; l.tum = b.z > 0 ? l.tum + dt * 7 : 0; Object.assign(l, { speed: v, air: b.z > 0, big: !!b.big, ghost: !!b.ghost, still: v < 15 && b.z <= 0 && phase !== 'play', phase, power: shown ? Math.hypot(...p) : 0, calm });
    if (phase === 'show' && shown && !calm && Math.hypot(...p) > .15 && Math.random() < dt * 5) {
      const c = Math.cos(l.yaw), s = Math.sin(l.yaw), side = Math.random() < .5 ? -6 : 6;
      bits.push({ x: b.x - c * 11 - s * side, y: b.y - s * 11 + c * side, z: 1.5, vx: -c * rnd(25, 55) + rnd(-15, 15), vy: -s * rnd(25, 55) + rnd(-15, 15), vz: rnd(20, 46), c: choose(MUD), t: rnd(.22, .42), s: rnd(1.3, 2.2) });
    }
    if (phase === 'play' && v > 70 && b.z <= 0) {
      const c = Math.cos(l.yaw), s = Math.sin(l.yaw), skid = Math.abs(b.vx * s - b.vy * c); for (const o of [-7, 7]) stage.mark(b.x - c * 9 - s * o, b.y - s * 9 + c * o, v > 260 || skid > 130 ? 3 : 2, '#3a3322', Math.min(.34, .1 + v / 1800 + skid / 1200));
      if (!calm && v > 110 && Math.random() < dt * (2.2 + v / 95)) {
        const side = Math.random() < .5 ? -6.5 : 6.5;
        bits.push({ x: b.x - c * 10 - s * side, y: b.y - s * 10 + c * side, z: 1.5, vx: -b.vx * .16 + rnd(-22, 22), vy: -b.vy * .16 + rnd(-22, 22), vz: rnd(18, 46), c: choose(MUD), t: rnd(.22, .42), s: rnd(1.3, 2.3) });
      }
      if (!calm && skid > 150 && Math.random() < dt * 12) bits.push({ x: b.x, y: b.y, z: 2, vx: b.vx * .18 + rnd(-35, 35), vy: b.vy * .18 + rnd(-35, 35), vz: rnd(34, 76), c: choose(MUD), t: rnd(.28, .5), s: rnd(1.8, 3.1) });
    }
  });
  bits = bits.filter(b => { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 420 * dt; return b.t > 0; });
}

window.headknock = { get m() { return m; }, get phase() { return phase; }, get plans() { return plans; }, get sel() { return sel; }, stage, hud, set left(v) { left = v; } };
addEventListener('pointerdown', () => snd.wake(), { once: true, capture: true });
tools();
const joinCode = new URLSearchParams(location.search).get('room');
if (joinCode) onlineMenu(joinCode); else title();
requestAnimationFrame(frame);
