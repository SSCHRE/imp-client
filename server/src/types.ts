export type RoomPhase = 'lobby' | 'playing' | 'reveal';

export type Lang = 'en' | 'nl';

export type Stage = 'hints' | 'vote' | 'guess';

export type Outcome = 'crew' | 'imposters' | 'cancelled';

export type Privacy = 'private' | 'public';

export interface RoomSettings {
  privacy: Privacy;
  imposters: number;
  hints: boolean;
  lang: Lang;
  categories: string[];
}

export interface Player {
  id: string;
  name: string;
  color: number;
  connected: boolean;
  score: number;
}

export interface Seat {
  id: string;
  name: string;
  color: number;
}

export interface HintEntry {
  playerId: string;
  text: string | null;
}

export interface Guess {
  playerId: string;
  text: string;
  correct: boolean;
}

export interface Reveal {
  word: string;
  category: string;
  imposters: string[];
  votes: Record<string, string>;
  guesses: Guess[];
  outcome: Outcome;
}

export interface GameView {
  stage: Stage | null;
  seats: Seat[];
  hints: HintEntry[];
  turnId: string | null;
  timeLeft: number | null;
  duration: number | null;
  guessed: boolean;
  voted: string[];
  myVote: string | null;
  reveal: Reveal | null;
}

export interface Secret {
  role: 'crew' | 'imposter';
  word: string | null;
  category: string | null;
}

export type ChatEvent = 'joined' | 'left' | 'host' | 'round' | 'skipped' | 'voting' | 'guessing' | 'reveal';

export interface ChatMessage {
  id: number;
  kind: 'chat' | 'hint' | 'system';
  playerId?: string;
  name?: string;
  color?: number;
  text?: string;
  event?: ChatEvent;
  outcome?: Outcome;
  n?: number;
}

export interface RoomView {
  code: string;
  phase: RoomPhase;
  round: number;
  hostId: string;
  settings: RoomSettings;
  players: Player[];
  game: GameView | null;
  secret: Secret | null;
}

export type ClientMessage =
  | { type: 'create'; name: string; settings: RoomSettings; recent?: string[] }
  | { type: 'join'; code: string; name: string }
  | { type: 'rejoin'; code: string; token: string }
  | { type: 'settings'; settings: RoomSettings }
  | { type: 'start' }
  | { type: 'next' }
  | { type: 'lobby' }
  | { type: 'hint'; text: string }
  | { type: 'vote'; target: string }
  | { type: 'endVote' }
  | { type: 'guess'; text: string }
  | { type: 'chat'; text: string }
  | { type: 'leave' };

export type ServerMessage =
  | { type: 'hello'; build: string }
  | { type: 'joined'; token: string; playerId: string; room: RoomView; chat: ChatMessage[] }
  | { type: 'state'; room: RoomView }
  | { type: 'chat'; message: ChatMessage }
  | { type: 'left' }
  | { type: 'error'; code: ErrorCode };

export type ErrorCode =
  | 'room_not_found'
  | 'room_full'
  | 'name_required'
  | 'name_taken'
  | 'session_expired'
  | 'not_host'
  | 'not_in_lobby'
  | 'not_available'
  | 'not_enough_players'
  | 'not_playing'
  | 'not_allowed'
  | 'bad_request';
