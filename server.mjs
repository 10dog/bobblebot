// Zero-dependency static + WebSocket room server for Bobble Cars.
// Supports 1v1, 2vCPU co-op (2 players sharing a side, 2 cars each), and 2v2.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rooms, newClient, handleMsg, leaveRoom } from './rooms.mjs';

const ROOT = normalize(join(fileURLToPath(import.meta.url), '..'));
const PORT = Number(process.env.PORT || 3000);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

// --- Minimal RFC 6455 WebSocket wrapper ---
const MAGIC = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
function sendFrame(socket, opcode, payload) {
  if (socket.destroyed) return;
  const buf = typeof payload === 'string' ? Buffer.from(payload) : payload;
  const len = buf.length;
  let hdr;
  if (len < 126) { hdr = Buffer.alloc(2); hdr[0] = 0x80 | opcode; hdr[1] = len; }
  else if (len < 65536) { hdr = Buffer.alloc(4); hdr[0] = 0x80 | opcode; hdr[1] = 126; hdr.writeUInt16BE(len, 2); }
  else { hdr = Buffer.alloc(10); hdr[0] = 0x80 | opcode; hdr[1] = 127; hdr.writeBigUInt64BE(BigInt(len), 2); }
  socket.write(Buffer.concat([hdr, buf]));
}

function attachWs(socket, onMessage, onClose) {
  let buf = Buffer.alloc(0);
  let closed = false;
  const close = () => { if (closed) return; closed = true; onClose(); };
  socket.on('data', chunk => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const b0 = buf[0], b1 = buf[1], op = b0 & 0x0f, masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (len > 256 * 1024) { socket.destroy(); return; }
      const need = off + (masked ? 4 : 0) + len;
      if (buf.length < need) return;
      let data = buf.subarray(off + (masked ? 4 : 0), need);
      if (masked) {
        const mask = buf.subarray(off, off + 4);
        data = Buffer.from(data);
        for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
      }
      buf = buf.subarray(need);
      if (op === 0x8) { sendFrame(socket, 0x8, Buffer.alloc(0)); socket.end(); close(); return; }
      if (op === 0x9) { sendFrame(socket, 0xa, data); continue; }
      if (op === 0x1) { try { onMessage(JSON.parse(data.toString('utf8'))); } catch {} }
    }
  });
  socket.on('close', close);
  socket.on('error', close);
  return {
    send: obj => sendFrame(socket, 0x1, JSON.stringify(obj)),
    ping: () => sendFrame(socket, 0x9, Buffer.alloc(0)),
    close: () => { try { sendFrame(socket, 0x8, Buffer.alloc(0)); socket.end(); } catch {} close(); },
  };
}

// --- HTTP + Upgrade server ---
const server = createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok'); return; }
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const full = normalize(join(ROOT, rel));
  if (!full.startsWith(ROOT)) { res.writeHead(403).end('Forbidden'); return; }
  try {
    const data = await readFile(full);
    res.writeHead(200, { 'Content-Type': MIME[extname(full)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  } catch {
    res.writeHead(404).end('Not found');
  }
});

server.on('upgrade', (req, socket) => {
  if ((req.headers.upgrade || '').toLowerCase() !== 'websocket') { socket.destroy(); return; }
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return; }
  const accept = createHash('sha1').update(key + MAGIC).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  const client = newClient();
  client.ws = attachWs(socket, msg => handleMsg(client, msg), () => leaveRoom(client));
});

setInterval(() => {
  for (const r of rooms.values()) for (const c of r.clients) c.ws.ping();
}, 25000).unref();

server.listen(PORT, () => {
  console.log(`Bobble Cars running at http://localhost:${PORT}`);
});
