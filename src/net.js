// Lightweight WebSocket client for Bobble Cars online rooms.
export class Net {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.ws = null;
    this.id = null;
    this.room = null;
    this.beat = null;
  }

  get online() { return !!(this.ws && this.ws.readyState === WebSocket.OPEN && this.room); }
  get me() { return this.room?.players?.find(p => p.id === this.id) || null; }
  get side() { return this.me ? this.me.seat : -1; }
  get isHost() { return !!(this.room && this.room.host === this.id); }

  connect() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return Promise.resolve();
    if (this.ws) { try { this.ws.close(); } catch {} }
    return new Promise((resolve, reject) => {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${location.host}${location.pathname.replace(/[^/]*$/, '')}ws`);
      this.ws = ws;
      let settled = false;
      const fail = () => { if (!settled) { settled = true; reject(new Error('Could not connect to server')); } };
      ws.onopen = () => {
        settled = true;
        clearInterval(this.beat);
        this.beat = setInterval(() => this.send({ type: 'ping' }), 20000);
        resolve();
      };
      ws.onerror = fail;
      ws.onclose = () => {
        clearInterval(this.beat);
        if (!settled) fail();
        else if (this.room) { this.room = null; this.onEvent({ type: 'disconnected' }); }
      };
      ws.onmessage = e => {
        let msg;
        try { msg = JSON.parse(e.data); } catch { return; }
        if (msg.type === 'pong') return;
        if (msg.type === 'you') { this.id = msg.id; return; }
        if (msg.type === 'room') this.room = msg;
        this.onEvent(msg);
      };
    });
  }

  send(msg) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  async create(name, club, mode) {
    await this.connect();
    this.send({ type: 'create', name, club, mode });
  }

  async join(code, name, club) {
    await this.connect();
    this.send({ type: 'join', code, name, club });
  }

  leave() {
    this.send({ type: 'leave' });
    this.room = null;
    clearInterval(this.beat);
    if (this.ws) { try { this.ws.close(); } catch {} this.ws = null; }
  }
}
