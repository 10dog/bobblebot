// Room rules for online play. Used by server.mjs (local) and worker.mjs (Cloudflare).
// --- Room management ---
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const rooms = new Map();
let nextId = 1;
const randomBytes = n => crypto.getRandomValues(new Uint8Array(n));

export function newClient(ws = null) {
  return { id: nextId++, name: 'Player', seat: -1, ready: false, room: null, ws };
}

function makeCode() {
  for (let n = 0; n < 40; n++) {
    let c = '';
    const b = randomBytes(4);
    for (let i = 0; i < 4; i++) c += CHARS[b[i] % CHARS.length];
    if (!rooms.has(c)) return c;
  }
  return String(Date.now()).slice(-4);
}

const sidePlayers = (r, s) => [...r.clients].filter(c => c.seat === s);
const seatedPlayers = r => [...r.clients].filter(c => c.seat === 0 || c.seat === 1);

function roomView(r) {
  return {
    type: 'room',
    code: r.code,
    host: r.host,
    mode: r.mode,
    bot: r.bot,
    clubs: [...r.clubs],
    phase: r.phase,
    players: [...r.clients].map(c => ({ id: c.id, name: c.name, seat: c.seat, ready: c.ready })),
  };
}

function broadcast(r, msg, exceptId = null) {
  for (const c of r.clients) if (c.id !== exceptId) c.ws.send(msg);
}

export function leaveRoom(client) {
  const r = client.room;
  if (!r) return;
  const wasSeat = client.seat;
  client.room = null;
  client.seat = -1;
  r.clients.delete(client);
  if (r.clients.size === 0) { rooms.delete(r.code); return; }
  if (r.host === client.id) r.host = [...r.clients][0].id;
  if (r.phase === 'match' && (wasSeat === 0 || wasSeat === 1)) {
    r.phase = 'lobby';
    r.forms = [null, null];
    r.plans = new Map();
    r.botPlan = null;
    for (const c of r.clients) c.ready = false;
    broadcast(r, { type: 'opp_left', name: client.name });
  }
  broadcast(r, roomView(r));
}

// Shows a player's arrows to teammates only. The other side never gets them before launch.
function showMates(r, client, turn, plan) {
  for (const c of sidePlayers(r, client.seat)) if (c !== client) c.ws.send({ type: 'mate_plan', id: client.id, turn, plan });
}

function tryLaunch(r) {
  const seated = seatedPlayers(r);
  if (!seated.every(c => r.plans.has(c.id))) return;
  const cpuSide = sidePlayers(r, 0).length === 0 ? 0 : sidePlayers(r, 1).length === 0 ? 1 : -1;
  if (cpuSide >= 0 && !r.botPlan) {
    const host = [...r.clients].find(c => c.id === r.host);
    if (host) host.ws.send({ type: 'need_bot', turn: r.planTurn, side: cpuSide });
    return;
  }
  const merged = [[null, null, null, null], [null, null, null, null]];
  for (const s of [0, 1]) {
    const list = sidePlayers(r, s);
    if (list.length === 0 && r.botPlan) {
      merged[s] = r.botPlan;
    } else {
      list.forEach((c, idx) => {
        const p = r.plans.get(c.id) || [];
        const cars = list.length === 1 ? [0, 1, 2, 3] : (idx === 0 ? [0, 1] : [2, 3]);
        for (const i of cars) merged[s][i] = p[i] || null;
      });
    }
  }
  const turn = r.planTurn;
  r.plans = new Map();
  r.botPlan = null;
  broadcast(r, { type: 'launch', turn, plans: merged });
}

export function handleMsg(client, msg) {
  const { type } = msg || {};
  if (type === 'ping') { client.ws.send({ type: 'pong' }); return; }

  if (type === 'create') {
    leaveRoom(client);
    const code = makeCode();
    client.name = String(msg.name || 'Player 1').slice(0, 18);
    client.seat = -1;
    client.ready = false;
    const club0 = String(msg.club || 'beetle');
    const club1 = club0 === 'hatch' ? 'beetle' : 'hatch';
    const r = {
      code, host: client.id, mode: msg.mode || 'qualifier', bot: 'normal',
      clubs: [club0, club1], phase: 'lobby', clients: new Set([client]),
      forms: [null, null], plans: new Map(), planTurn: 0, botPlan: null,
    };
    rooms.set(code, r);
    client.room = r;
    client.ws.send({ type: 'you', id: client.id });
    broadcast(r, roomView(r));
    return;
  }

  if (type === 'join') {
    const code = String(msg.code || '').trim().toUpperCase();
    const r = rooms.get(code);
    if (!r) { client.ws.send({ type: 'err', text: `Room ${code || '????'} not found` }); return; }
    if (r.phase !== 'lobby') { client.ws.send({ type: 'err', text: 'Match already in progress' }); return; }
    if (r.clients.size >= 4) { client.ws.send({ type: 'err', text: 'Room is full' }); return; }
    leaveRoom(client);
    client.name = String(msg.name || `Player ${r.clients.size + 1}`).slice(0, 18);
    client.seat = -1;
    client.ready = false;
    r.clients.add(client);
    client.room = r;
    client.ws.send({ type: 'you', id: client.id });
    broadcast(r, roomView(r));
    return;
  }

  const r = client.room;
  if (!r) return;

  if (type === 'leave') { leaveRoom(client); return; }

  if (type === 'seat' && r.phase === 'lobby') {
    const want = msg.side === 0 ? 0 : msg.side === 1 ? 1 : -1;
    if (want !== -1 && client.seat !== want && sidePlayers(r, want).length >= 2) {
      client.ws.send({ type: 'err', text: 'That side already has 2 players' });
      return;
    }
    client.seat = want;
    client.ready = false;
    broadcast(r, roomView(r));
    return;
  }

  if (type === 'club' && r.phase === 'lobby') {
    const s = msg.side === 1 ? 1 : 0;
    if (client.seat === s || client.id === r.host) {
      r.clubs[s] = String(msg.club || r.clubs[s]);
      broadcast(r, roomView(r));
    }
    return;
  }

  if (type === 'mode' && r.phase === 'lobby' && client.id === r.host) {
    r.mode = String(msg.mode || r.mode);
    broadcast(r, roomView(r));
    return;
  }

  if (type === 'bot' && r.phase === 'lobby' && client.id === r.host) {
    r.bot = String(msg.level || r.bot);
    broadcast(r, roomView(r));
    return;
  }

  if (type === 'ready' && r.phase === 'lobby') {
    client.ready = !!msg.ready;
    broadcast(r, roomView(r));
    return;
  }

  if (type === 'start' && r.phase === 'lobby' && client.id === r.host) {
    const s0 = sidePlayers(r, 0), s1 = sidePlayers(r, 1);
    if (s0.length === 0 && s1.length === 0) {
      client.ws.send({ type: 'err', text: 'At least one player must join Left or Right' });
      return;
    }
    r.phase = 'match';
    r.forms = [null, null];
    r.plans = new Map();
    r.botPlan = null;
    r.planTurn = 0;
    const seed = new DataView(randomBytes(4).buffer).getUint32(0);
    const atk = randomBytes(1)[0] & 1;
    const buildSeat = list => list.map((c, idx) => ({
      id: c.id,
      name: c.name,
      cars: list.length === 1 ? [0, 1, 2, 3] : (idx === 0 ? [0, 1] : [2, 3]),
    }));
    broadcast(r, {
      type: 'match_start',
      seed,
      atk,
      mode: r.mode,
      bot: r.bot,
      clubs: [...r.clubs],
      seats: [buildSeat(s0), buildSeat(s1)],
    });
    return;
  }

  if (type === 'form' && r.phase === 'match') {
    const s = msg.side === 0 || msg.side === 1 ? msg.side : client.seat;
    if (s !== 0 && s !== 1) return;
    r.forms[s] = String(msg.form || 'zone');
    broadcast(r, { type: 'opp_form', side: s }, client.id);
    if (r.forms[0] && r.forms[1]) {
      const forms = [...r.forms];
      r.forms = [null, null];
      r.plans = new Map();
      r.botPlan = null;
      broadcast(r, { type: 'kickoff', forms });
    }
    return;
  }

  if (type === 'power' && r.phase === 'match') {
    const s = msg.side === 0 || msg.side === 1 ? msg.side : client.seat;
    if (s !== 0 && s !== 1) return;
    broadcast(r, { type: 'power', side: s, kind: msg.kind, at: msg.at || {} });
    return;
  }

  if (type === 'aim' && r.phase === 'match' && (client.seat === 0 || client.seat === 1)) {
    showMates(r, client, Number(msg.turn || 0), Array.isArray(msg.plan) ? msg.plan.slice(0, 4) : []);
    return;
  }

  if (type === 'plan' && r.phase === 'match' && (client.seat === 0 || client.seat === 1)) {
    const turn = Number(msg.turn || 0);
    if (turn > r.planTurn) { r.planTurn = turn; r.plans = new Map(); r.botPlan = null; }
    if (turn < r.planTurn) return;
    r.plans.set(client.id, Array.isArray(msg.plan) ? msg.plan : []);
    showMates(r, client, turn, r.plans.get(client.id));
    broadcast(r, { type: 'player_ready', id: client.id, name: client.name, side: client.seat, turn }, client.id);
    tryLaunch(r);
    return;
  }

  if (type === 'bot_plan' && r.phase === 'match' && client.id === r.host) {
    const turn = Number(msg.turn || 0);
    if (turn !== r.planTurn) return;
    r.botPlan = Array.isArray(msg.plan) ? msg.plan : [];
    tryLaunch(r);
    return;
  }

  if (type === 'lobby') {
    r.phase = 'lobby';
    r.forms = [null, null];
    r.plans = new Map();
    r.botPlan = null;
    for (const c of r.clients) c.ready = false;
    broadcast(r, roomView(r));
  }
}
