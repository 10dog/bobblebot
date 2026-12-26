// Cloudflare version of server.mjs: same rooms, running in one Durable Object.
import { DurableObject } from 'cloudflare:workers';
import { newClient, handleMsg, leaveRoom } from './rooms.mjs';

const MAX_PLAYERS = 200;
const MAX_MESSAGE = 64 * 1024;
const MAX_PER_SECOND = 30;

export class Rooms extends DurableObject {
  online = 0;

  fetch() {
    if (this.online >= MAX_PLAYERS) return new Response('Server is full', { status: 503 });
    const { 0: browser, 1: socket } = new WebSocketPair();
    socket.accept();
    this.online++;
    const client = newClient({ send: msg => { try { socket.send(JSON.stringify(msg)); } catch {} } });
    let open = true, second = 0, count = 0;
    const close = () => { if (!open) return; open = false; this.online--; leaveRoom(client); };
    socket.addEventListener('message', e => {
      const now = Math.floor(Date.now() / 1000);
      if (now !== second) { second = now; count = 0; }
      if (++count > MAX_PER_SECOND || typeof e.data !== 'string' || e.data.length > MAX_MESSAGE) { socket.close(1008); close(); return; }
      try { handleMsg(client, JSON.parse(e.data)); } catch {}
    });
    socket.addEventListener('close', () => { try { socket.close(); } catch {} close(); });
    socket.addEventListener('error', close);
    return new Response(null, { status: 101, webSocket: browser });
  }
}

export default {
  fetch(req, env) {
    if (new URL(req.url).pathname !== '/bobblecars/ws') return env.ASSETS.fetch(req);
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Not found', { status: 404 });
    // Named after the published version, so an update never lands on a server still running old code.
    return env.ROOMS.get(env.ROOMS.idFromName(env.VERSION.id)).fetch(req);
  },
};
