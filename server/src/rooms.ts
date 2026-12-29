import { randomBytes, randomInt } from 'node:crypto';
import { CATEGORY_IDS, imposterCount, markUsed, pickWord, shuffle, type Pick } from '@imposter/shared';
import { config } from './config.js';
import { Game } from './game.js';
import { cleanMessage } from './text.js';
import type { ChatEvent, ChatMessage, ErrorCode, Outcome, Player, RoomPhase, RoomSettings, RoomView, ServerMessage } from './types.js';

const MAX_PLAYERS = 12;
const MAX_NAME = 20;
const COLOR_COUNT = 10;
const MIN_PLAYERS = 3;
const MAX_CHAT = 100;
const MAX_RECENT = 500;

export type Send = (message: ServerMessage) => void;

interface Member {
  player: Player;
  token: string;
  send: Send | null;
  timer: NodeJS.Timeout | null;
}

export class Room {
  code: string;
  phase: RoomPhase = 'lobby';
  round = 0;
  hostId: string;
  settings: RoomSettings;
  members = new Map<string, Member>();
  game: Game | null = null;
  chat: ChatMessage[] = [];
  chatId = 0;
  usedWords = new Set<string>();

  constructor(code: string, settings: RoomSettings) {
    this.code = code;
    this.settings = settings;
    this.hostId = '';
  }

  view(forId = ''): RoomView {
    return {
      code: this.code,
      phase: this.phase,
      round: this.round,
      hostId: this.hostId,
      settings: this.settings,
      players: [...this.members.values()].map((m) => m.player),
      game: this.game ? this.game.view(forId) : null,
      secret: this.game ? this.game.secret(forId) : null,
    };
  }

  broadcast(message: ServerMessage, exceptId?: string) {
    for (const [id, member] of this.members) {
      if (id !== exceptId) member.send?.(message);
    }
  }

  broadcastState() {
    for (const [id, member] of this.members) {
      member.send?.({ type: 'state', room: this.view(id) });
    }
  }

  addChat(message: Omit<ChatMessage, 'id'>) {
    const full = { ...message, id: ++this.chatId };
    this.chat = [...this.chat.slice(-(MAX_CHAT - 1)), full];
    this.broadcast({ type: 'chat', message: full });
  }

  system(event: ChatEvent, extra: { name?: string; text?: string; n?: number; outcome?: Outcome } = {}) {
    this.addChat({ kind: 'system', event, ...extra });
  }

  post(kind: 'chat' | 'hint', playerId: string, text: string) {
    const member = this.members.get(playerId);
    if (!member) return;
    const { name, color } = member.player;
    this.addChat({ kind, playerId, name, color, text });
  }

  say(playerId: string, raw: unknown) {
    const text = cleanMessage(raw);
    if (text) this.post('chat', playerId, text);
  }

  skipWords(recent: unknown) {
    if (!Array.isArray(recent)) return;
    for (const word of recent.slice(-MAX_RECENT)) {
      if (typeof word === 'string') markUsed(this.usedWords, word.slice(0, 60));
    }
  }

  startRound(): ErrorCode | null {
    const present = [...this.members.values()].filter((m) => m.player.connected).map((m) => m.player);
    if (present.length < MIN_PLAYERS) return 'not_enough_players';
    const pick: Pick | null = pickWord(this.settings.categories, this.usedWords, randomInt);
    if (!pick) return 'bad_request';
    const shuffled = shuffle(present, randomInt);
    const count = imposterCount(present.length, this.settings.imposters);
    const imposters = shuffled.slice(0, count).map((p) => p.id);
    this.game?.stop();
    this.round += 1;
    this.phase = 'playing';
    this.game = new Game(
      this,
      present.map((p) => ({ id: p.id, name: p.name, color: p.color })),
      imposters,
      pick.word,
      pick.category,
    );
    this.game.begin();
    return null;
  }

  backToLobby() {
    this.game?.stop();
    this.game = null;
    this.phase = 'lobby';
    this.broadcastState();
  }

  pickColor() {
    const used = new Set([...this.members.values()].map((m) => m.player.color));
    const free = Array.from({ length: COLOR_COUNT }, (_, i) => i).filter((i) => !used.has(i));
    const pool = free.length ? free : [...Array(COLOR_COUNT).keys()];
    return pool[randomInt(pool.length)];
  }

  nameTaken(name: string) {
    const lower = name.toLowerCase();
    return [...this.members.values()].some((m) => m.player.name.toLowerCase() === lower);
  }

  addPlayer(name: string, send: Send) {
    const id = randomBytes(6).toString('hex');
    const token = randomBytes(18).toString('hex');
    const player: Player = { id, name, color: this.pickColor(), connected: true, score: 0 };
    this.members.set(id, { player, token, send, timer: null });
    if (!this.hostId) this.hostId = id;
    return { id, token };
  }

  findByToken(token: string) {
    for (const member of this.members.values()) {
      if (member.token === token) return member;
    }
    return null;
  }

  attach(member: Member, send: Send) {
    if (member.timer) clearTimeout(member.timer);
    member.timer = null;
    member.player.connected = true;
    member.send = send;
  }

  reconnected() {
    this.game?.presence();
  }

  detach(playerId: string, send: Send, onEmpty: () => void) {
    const member = this.members.get(playerId);
    if (!member || member.send !== send) return;
    member.send = null;
    member.player.connected = false;
    this.broadcastState();
    const grace = playerId === this.hostId ? config.hostGraceMs : config.graceMs;
    member.timer = setTimeout(() => this.remove(playerId, onEmpty), grace);
    this.game?.presence();
  }

  remove(playerId: string, onEmpty: () => void) {
    const member = this.members.get(playerId);
    if (!member) return;
    if (member.timer) clearTimeout(member.timer);
    this.members.delete(playerId);
    if (this.members.size === 0) {
      this.game?.stop();
      onEmpty();
      return;
    }
    this.system('left', { name: member.player.name });
    if (playerId === this.hostId) this.passHost();
    else this.broadcastState();
    this.game?.playerLeft(playerId);
  }

  passHost() {
    const next =
      [...this.members.values()].find((m) => m.player.connected && m.player.id !== this.hostId) ??
      [...this.members.values()].find((m) => m.player.id !== this.hostId);
    if (!next) return;
    this.hostId = next.player.id;
    this.system('host', { name: next.player.name });
    this.broadcastState();
  }

  get isFull() {
    return this.members.size >= MAX_PLAYERS;
  }
}

export function cleanName(raw: unknown) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
}

export function cleanSettings(raw: unknown): RoomSettings | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<RoomSettings>;
  const privacy = s.privacy === 'public' ? 'public' : 'private';
  const imposters = Number.isInteger(s.imposters) && s.imposters! >= 0 && s.imposters! <= 3 ? s.imposters! : 0;
  const categories = Array.isArray(s.categories)
    ? [...new Set(s.categories.filter((c): c is string => CATEGORY_IDS.includes(c as string)))]
    : [];
  if (categories.length === 0) return null;
  const lang = s.lang === 'nl' ? 'nl' : 'en';
  return { privacy, imposters, hints: Boolean(s.hints), lang, categories };
}

export class RoomStore {
  rooms = new Map<string, Room>();

  generateCode() {
    for (;;) {
      const code = String(randomInt(100000, 1000000));
      if (!this.rooms.has(code)) return code;
    }
  }

  create(settings: RoomSettings) {
    const room = new Room(this.generateCode(), settings);
    this.rooms.set(room.code, room);
    return room;
  }

  get(code: string) {
    return this.rooms.get(code) ?? null;
  }

  drop(code: string) {
    this.rooms.delete(code);
  }
}

export type Failure = { error: ErrorCode };
