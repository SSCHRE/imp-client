import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const WebSocket = createRequire(join(root, 'server', 'package.json'))('ws');

export const URL = process.env.WS_URL ?? 'ws://localhost:3001/ws';
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const settings = { privacy: 'private', imposters: 0, hints: true, lang: 'en', categories: ['easy', 'food'] };

export function check(name, ok) {
  console.log(ok ? 'PASS' : 'FAIL', name);
  if (!ok) process.exitCode = 1;
}

export async function until(fn, label, ms = 3000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (fn()) return true;
    await wait(25);
  }
  console.log('timeout waiting for', label);
  return false;
}

export class Client {
  constructor(ws) {
    this.ws = ws;
    this.raw = [];
    this.log = [];
    this.room = null;
    this.id = '';
    this.token = '';
    ws.on('message', (d) => {
      const text = d.toString();
      const m = JSON.parse(text);
      this.raw.push(text);
      this.log.push(m);
      if (m.type === 'joined') {
        this.id = m.playerId;
        this.token = m.token;
        this.room = m.room;
      }
      if (m.type === 'state') this.room = m.room;
    });
  }

  static open() {
    return new Promise((res) => {
      const w = new WebSocket(URL);
      w.on('open', () => res(new Client(w)));
    });
  }

  send(m) {
    this.ws.send(JSON.stringify(m));
  }

  errors() {
    return this.log.filter((m) => m.type === 'error').map((m) => m.code);
  }

  get secret() {
    return this.room?.secret;
  }
}

export async function makeRoom(count, roomSettings = settings, recent = []) {
  const players = [await Client.open()];
  players[0].send({ type: 'create', name: 'P0', settings: roomSettings, recent });
  await until(() => players[0].room, 'create');
  for (let i = 1; i < count; i++) {
    const p = await Client.open();
    p.send({ type: 'join', code: players[0].room.code, name: `P${i}` });
    players.push(p);
  }
  await until(() => players.every((p) => p.room?.players.length === count), `${count} players joined`, 5000);
  return players;
}

export async function playHints(players) {
  const host = players[0];
  for (let i = 0; i < players.length; i++) {
    await until(() => host.room.game.turnId !== null || host.room.game.stage !== 'hints', 'turn');
    const turn = host.room.game.turnId;
    if (!turn) break;
    players.find((x) => x.id === turn).send({ type: 'hint', text: `clue${i}` });
    await until(() => host.room.game.hints.length === i + 1, 'hint');
  }
}
