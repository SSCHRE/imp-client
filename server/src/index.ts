import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { RoomStore, cleanName, cleanSettings, type Room } from './rooms.js';
import type { ClientMessage, ErrorCode, ServerMessage } from './types.js';

const port = Number(process.env.PORT ?? 3001);
const here = dirname(fileURLToPath(import.meta.url));
const clientDir = join(here, '..', '..', 'client', 'dist');

const indexFile = join(clientDir, 'index.html');
const build = existsSync(indexFile) ? createHash('sha256').update(readFileSync(indexFile)).digest('hex').slice(0, 12) : 'dev';

const mimeTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
};

const store = new RoomStore();

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: store.rooms.size }));
    return;
  }
  if (!existsSync(clientDir)) {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Client not built. Run npm run build first.');
    return;
  }
  let file = normalize(join(clientDir, decodeURIComponent(url.pathname)));
  if (!file.startsWith(clientDir)) {
    res.writeHead(403).end();
    return;
  }
  if (!existsSync(file) || !statSync(file).isFile()) file = indexFile;
  const type = mimeTypes[extname(file)] ?? 'application/octet-stream';
  const cache = file.includes(`${join('assets')}`) ? 'public, max-age=31536000, immutable' : 'no-cache';
  res.writeHead(200, { 'content-type': type, 'cache-control': cache });
  res.end(readFileSync(file));
});

const wss = new WebSocketServer({ server, path: '/ws' });

interface Session {
  room: Room;
  playerId: string;
}

wss.on('connection', (socket: WebSocket) => {
  let session: Session | null = null;

  const send = (message: ServerMessage) => {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
  };
  send({ type: 'hello', build });
  const fail = (code: ErrorCode) => send({ type: 'error', code });
  const dropRoom = (room: Room) => () => store.drop(room.code);

  const enter = (room: Room, playerId: string, token: string) => {
    session = { room, playerId };
    send({ type: 'joined', token, playerId, room: room.view(playerId), chat: room.chat });
  };

  const leave = () => {
    if (!session) return;
    session.room.remove(session.playerId, dropRoom(session.room));
    session = null;
  };

  socket.on('message', (data) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return fail('bad_request');
    }
    handle(msg);
  });

  socket.on('close', () => {
    if (!session) return;
    const { room, playerId } = session;
    room.detach(playerId, send, dropRoom(room));
    session = null;
  });

  function handle(msg: ClientMessage) {
    switch (msg.type) {
      case 'create': {
        if (session) leave();
        const name = cleanName(msg.name);
        if (!name) return fail('name_required');
        const settings = cleanSettings(msg.settings);
        if (!settings) return fail('bad_request');
        const room = store.create(settings);
        room.skipWords(msg.recent);
        const { id, token } = room.addPlayer(name, send);
        enter(room, id, token);
        return;
      }
      case 'join': {
        if (session) leave();
        const name = cleanName(msg.name);
        if (!name) return fail('name_required');
        const room = typeof msg.code === 'string' ? store.get(msg.code.trim()) : null;
        if (!room) return fail('room_not_found');
        if (room.isFull) return fail('room_full');
        if (room.nameTaken(name)) return fail('name_taken');
        const { id, token } = room.addPlayer(name, send);
        enter(room, id, token);
        room.system('joined', { name });
        room.broadcastState();
        return;
      }
      case 'rejoin': {
        if (session) leave();
        const room = typeof msg.code === 'string' ? store.get(msg.code.trim()) : null;
        const member = room && typeof msg.token === 'string' ? room.findByToken(msg.token) : null;
        if (!room || !member) return fail('session_expired');
        room.attach(member, send);
        enter(room, member.player.id, member.token);
        room.broadcastState();
        room.reconnected();
        return;
      }
      case 'settings': {
        if (!session) return fail('bad_request');
        const { room, playerId } = session;
        if (room.hostId !== playerId) return fail('not_host');
        if (room.phase !== 'lobby') return fail('not_in_lobby');
        const settings = cleanSettings(msg.settings);
        if (!settings) return fail('bad_request');
        room.settings = settings;
        room.broadcastState();
        return;
      }
      case 'start':
      case 'next': {
        if (!session) return fail('bad_request');
        const { room, playerId } = session;
        if (room.hostId !== playerId) return fail('not_host');
        const expected = msg.type === 'start' ? 'lobby' : 'reveal';
        if (room.phase !== expected) return fail('not_allowed');
        const error = room.startRound();
        if (error) fail(error);
        return;
      }
      case 'lobby': {
        if (!session) return fail('bad_request');
        const { room, playerId } = session;
        if (room.hostId !== playerId) return fail('not_host');
        if (room.phase !== 'reveal') return fail('not_allowed');
        room.backToLobby();
        return;
      }
      case 'hint': {
        if (!session) return fail('bad_request');
        const { room, playerId } = session;
        const game = room.phase === 'playing' ? room.game : null;
        if (!game?.hint(playerId, String(msg.text ?? ''))) room.say(playerId, msg.text);
        return;
      }
      case 'vote': {
        if (!session) return fail('bad_request');
        const { room, playerId } = session;
        const game = room.phase === 'playing' ? room.game : null;
        if (!game) return fail('not_playing');
        if (!game.vote(playerId, String(msg.target ?? ''))) fail('not_allowed');
        return;
      }
      case 'guess': {
        if (!session) return fail('bad_request');
        const { room, playerId } = session;
        if (room.phase === 'playing') room.game?.guess(playerId, String(msg.text ?? ''));
        return;
      }
      case 'endVote': {
        if (!session) return fail('bad_request');
        const { room, playerId } = session;
        if (room.hostId !== playerId) return fail('not_host');
        const game = room.phase === 'playing' ? room.game : null;
        if (!game?.endVote()) fail('not_allowed');
        return;
      }
      case 'chat': {
        if (!session) return fail('bad_request');
        session.room.say(session.playerId, msg.text);
        return;
      }
      case 'leave': {
        leave();
        send({ type: 'left' });
        return;
      }
      default:
        fail('bad_request');
    }
  }
});

server.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
