import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import { networkInterfaces } from 'node:os';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import { Match } from './game/match.js';

const root = dirname(fileURLToPath(import.meta.url));
const publicDir = resolve(root, 'public');
const vendorDir = resolve(root, 'node_modules/three/build');
const mime = {
  '.mp4': 'video/mp4', '.m4s': 'video/iso.segment', '.webm': 'video/webm', '.mp3': 'audio/mpeg',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml'};

// Native media players request individual byte ranges to start and seek.
// A client requesting multiple ranges can use the full representation.
function serveFile(request, response, file, size) {
  const type = mime[extname(file)] ?? 'application/octet-stream';
  const headers = {'Content-Type': type, 'Content-Length': size};
  let range;
  if (type.startsWith('video/') || type.startsWith('audio/')) {
    headers['Accept-Ranges'] = 'bytes';
    const match = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.range ?? '');
    if (request.method === 'GET' && match && (match[1] || match[2])) {
      const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
      const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
      if (start > end || start >= size) {
        response.writeHead(416, {'Content-Range': 'bytes */' + size}).end();
        return;
      }
      range = {start, end};
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size;
      headers['Content-Length'] = end - start + 1;
    }
  }
  response.writeHead(range ? 206 : 200, headers);
  if (request.method === 'HEAD') return response.end();
  const stream = createReadStream(file, range);
  response.on('close', () => stream.destroy());
  stream.on('error', () => response.destroy()).pipe(response);
}

function publicFile(pathname) {
  if (/^\/(?:shared|game)\/[a-z0-9-]+\.js$/i.test(pathname)) return resolve(root, '.' + pathname);
  if (pathname === '/vendor/three.module.js') return resolve(vendorDir, 'three.module.js');
  if (pathname === '/vendor/three.core.js') return resolve(vendorDir, 'three.core.js');
  const path = resolve(publicDir, '.' + (pathname === '/' ? '/index.html' : pathname));
  return path.startsWith(publicDir + sep) ? path : null;
}

function lanAddress(port) {
  const addresses = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    list.filter(ip => ip.family === 'IPv4' && !ip.internal).map(ip => ({name, ip: ip.address})));
  const preferred = addresses.find(({name}) => /^en\d+$/.test(name)) ?? addresses[0];
  return preferred ? 'http://' + preferred.ip + ':' + port : null;
}

export function createGameServer({host = '127.0.0.1'} = {}) {
  const { CODESPACE_NAME, GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN } = process.env;
  const previewHost = CODESPACE_NAME && GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN
    ? `${CODESPACE_NAME}-${process.env.PORT || 4178}.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}`
    : null;
  const allowedPreview = process.env.GAME_PREVIEW_ORIGIN || (previewHost && 'https://' + previewHost);
  const rooms = new Map();
  const sockets = new WebSocketServer({noServer: true, maxPayload: 2048, perMessageDeflate: false});
  const server = http.createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'no-store');
    try {
      if (!['GET', 'HEAD'].includes(request.method)) {
        response.writeHead(405, {Allow: 'GET, HEAD'}).end();
        return;
      }
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      if (pathname === '/health' || pathname === '/network.json') {
        const value = pathname === '/health' ? {game: 'twin-spire-ctf'} : {
          lanOrigin: host === '0.0.0.0' ? lanAddress(server.address().port) : null,
        };
        response.writeHead(200, {'Content-Type': 'application/json'}).end(JSON.stringify(value));
        return;
      }
      const file = publicFile(pathname);
      const entry = file && await stat(file);
      if (!entry?.isFile()) throw new Error('missing file');
      serveFile(request, response, file, entry.size);
    } catch {
      response.writeHead(404).end('Page unavailable');
    }
  });

  server.on('upgrade', (request, socket, head) => {
    let url;
    try {
      url = new URL(request.url, 'http://localhost');
      if (url.pathname !== '/socket' ||
          (request.headers.origin && request.headers.origin !== allowedPreview &&
            new URL(request.headers.origin).host !== request.headers.host)) {
        socket.destroy();
        return;
      }
    } catch {
      socket.destroy();
      return;
    }
    sockets.handleUpgrade(request, socket, head, peer => {
      const code = (url.searchParams.get('room') ?? '').trim().toUpperCase();
      const name = (url.searchParams.get('name') ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 20) || 'Pilot';
      peer.on('error', () => peer.terminate());
      const reject = message => {
        peer.send(JSON.stringify({type: 'error', message}));
        peer.close(1008, message);
      };
      if (!/^[A-Z0-9-]{3,24}$/.test(code)) return reject('Invalid room code.');
      let room = rooms.get(code);
      if (!room) {
        // Only the creator chooses these settings. Joining by a bare code
        // or an outdated invite always uses the room's authoritative rules.
        const map = url.searchParams.get('map');
        const mode = url.searchParams.get('mode');
        const difficulty = url.searchParams.get('difficulty');
        room = {match: new Match(undefined, {map, mode, difficulty}), clients: new Map()};
        rooms.set(code, room);
      }
      const style = url.searchParams.get('style');
      const id = room.match.join(name, /^[0-9]$/.test(style) ? Number(style) : undefined);
      if (id === null) return reject('Room full. All eight seats are taken.');
      room.clients.set(peer, id);
      if (!pump) {
        last = performance.now();
        credit = 0;
        pump = setInterval(advanceRooms, 1000 / 60);
        pump.unref();
      }
      peer.send(JSON.stringify({type: 'welcome', room: code, id}));
      peer.send(JSON.stringify({type: 'state', state: room.match.snapshot()}));
      peer.on('message', (data, binary) => {
        if (binary) return;
        try {
          const input = JSON.parse(data.toString());
          if (input?.type === 'input') room.match.input(id, input);
        } catch {
          peer.close(1003, 'Invalid input');
        }
      });
      peer.on('close', () => {
        room.clients.delete(peer);
        room.match.leave(id);
        if (room.clients.size === 0) rooms.delete(code);
        if (rooms.size === 0) {
          clearInterval(pump);
          pump = null;
        }
      });
    });
  });

  let pump = null;
  let last = 0;
  let credit = 0;
  let tick = 0;
  function advanceRooms() {
    const now = performance.now();
    credit += Math.min((now - last) / 1000, 0.1);
    last = now;
    while (credit >= 1 / 60) {
      for (const room of rooms.values()) room.match.step(1 / 60);
      tick++;
      credit -= 1 / 60;
      if (tick % 3 !== 0) continue;
      for (const room of rooms.values()) {
        const packet = JSON.stringify({type: 'state', state: room.match.snapshot()});
        for (const peer of room.clients.keys()) {
          if (peer.readyState === WebSocket.OPEN && peer.bufferedAmount < 65536) peer.send(packet);
        }
      }
    }
  }
  server.on('close', () => { clearInterval(pump); sockets.close(); });
  return server;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const host = process.argv.includes('--lan') ? '0.0.0.0' : '127.0.0.1';
  const port = Number(process.env.PORT ?? 4178);
  const game = createGameServer({host});
  game.on('error', error => { console.error('Could not start Unreal Quake 2026:', error.message); process.exitCode = 1; });
  game.listen(port, host, () => {
    console.log('Play Unreal Quake 2026 at http://127.0.0.1:' + port);
    if (host === '0.0.0.0') console.log('Same-network players can open', lanAddress(port));
  });
}
