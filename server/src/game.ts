import type { Room } from './rooms.js';
import { normalizeGuess, type Word } from '@imposter/shared';
import { config } from './config.js';
import { cleanMessage } from './text.js';
import type { GameView, Guess, HintEntry, Outcome, Reveal, Seat, Secret, Stage } from './types.js';

const MAX_GUESS = 40;

export class Game {
  stage: Stage = 'hints';
  seats: Seat[];
  order: string[];
  participants: Set<string>;
  imposters: Set<string>;
  word: Word;
  category: string;
  hints: HintEntry[] = [];
  votes = new Map<string, string>();
  guesses: Guess[] = [];
  outcome: Outcome | null = null;
  turnId: string | null = null;
  deadline = 0;
  duration = 0;
  timer: NodeJS.Timeout | null = null;

  constructor(
    private room: Room,
    seats: Seat[],
    imposters: string[],
    word: Word,
    category: string,
  ) {
    this.seats = seats;
    this.order = seats.map((s) => s.id);
    this.participants = new Set(this.order);
    this.imposters = new Set(imposters);
    this.word = word;
    this.category = category;
  }

  get finished() {
    return this.outcome !== null;
  }

  begin() {
    this.room.system('round', { n: this.room.round });
    this.settle();
  }

  stop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private arm(ms: number, fn: () => void) {
    this.stop();
    this.duration = ms;
    this.deadline = Date.now() + ms;
    this.timer = setTimeout(fn, ms);
  }

  private active(id: string) {
    return this.participants.has(id) && Boolean(this.room.members.get(id)?.player.connected);
  }

  private nameOf(id: string) {
    return this.seats.find((s) => s.id === id)?.name ?? '';
  }

  private settle() {
    if (this.finished || this.stage !== 'hints') return;
    for (;;) {
      const next = this.order[this.hints.length];
      if (!next) return this.startVote();
      if (this.active(next)) {
        if (this.turnId !== next) {
          this.turnId = next;
          this.arm(config.hintMs, () => this.skipTurn());
        }
        break;
      }
      this.hints.push({ playerId: next, text: null });
      this.turnId = null;
    }
    this.room.broadcastState();
  }

  private skipTurn() {
    const id = this.turnId;
    if (!id) return;
    this.hints.push({ playerId: id, text: null });
    this.turnId = null;
    this.room.system('skipped', { name: this.nameOf(id) });
    this.settle();
  }

  hint(playerId: string, raw: string) {
    if (this.stage !== 'hints' || this.turnId !== playerId) return false;
    const text = cleanMessage(raw);
    if (!text) return false;
    this.hints.push({ playerId, text });
    this.turnId = null;
    this.room.post('hint', playerId, text);
    this.settle();
    return true;
  }

  private startVote() {
    this.stage = 'vote';
    this.turnId = null;
    this.votes.clear();
    this.arm(config.voteMs, () => this.tally());
    this.room.system('voting');
    this.room.broadcastState();
  }

  vote(playerId: string, target: string) {
    if (this.stage !== 'vote' || !this.active(playerId)) return false;
    if (target === playerId || !this.participants.has(target)) return false;
    this.votes.set(playerId, target);
    if (this.allVoted()) this.tally();
    else this.room.broadcastState();
    return true;
  }

  private allVoted() {
    return [...this.participants].filter((id) => this.active(id)).every((id) => this.votes.has(id));
  }

  endVote() {
    if (this.stage !== 'vote') return false;
    this.tally();
    return true;
  }

  private tally() {
    if (this.stage !== 'vote') return;
    const counts = new Map<string, number>();
    for (const id of this.participants) counts.set(id, 0);
    for (const target of this.votes.values()) counts.set(target, (counts.get(target) ?? 0) + 1);
    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const live = [...this.imposters].filter((id) => this.participants.has(id));
    const n = live.length;
    const cutoff = ranked[n - 1]?.[1] ?? 0;
    const tie = ranked[n] !== undefined && ranked[n][1] === cutoff;
    const caught = cutoff > 0 && !tie && ranked.slice(0, n).every(([id]) => this.imposters.has(id));
    if (caught && live.some((id) => this.active(id))) this.startGuess();
    else this.finish(caught ? 'crew' : 'imposters');
  }

  private startGuess() {
    this.stage = 'guess';
    this.arm(config.guessMs, () => this.finish('crew'));
    this.room.system('guessing');
    this.room.broadcastState();
  }

  guess(playerId: string, raw: string) {
    if (this.stage !== 'guess' || !this.imposters.has(playerId) || !this.active(playerId)) return false;
    if (this.guesses.some((g) => g.playerId === playerId)) return false;
    const text = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_GUESS).trim();
    if (!text) return false;
    const correct = normalizeGuess(text) === normalizeGuess(this.word[this.room.settings.lang]);
    this.guesses.push({ playerId, text, correct });
    if (correct) this.finish('imposters');
    else this.checkGuessDone();
    return true;
  }

  private checkGuessDone() {
    const waiting = [...this.imposters].filter((id) => this.active(id) && !this.guesses.some((g) => g.playerId === id));
    if (waiting.length === 0) this.finish('crew');
    else this.room.broadcastState();
  }

  presence() {
    if (this.finished) return;
    if (this.stage === 'hints') this.settle();
    else if (this.stage === 'vote' && this.allVoted()) this.tally();
    else if (this.stage === 'guess') this.checkGuessDone();
    else this.room.broadcastState();
  }

  playerLeft(id: string) {
    if (this.finished || !this.participants.has(id)) return;
    this.participants.delete(id);
    this.votes.delete(id);
    for (const [voter, target] of this.votes) if (target === id) this.votes.delete(voter);
    const impostersLeft = [...this.imposters].filter((i) => this.participants.has(i)).length;
    if (this.participants.size < 3 || impostersLeft === 0 || impostersLeft === this.participants.size) {
      this.finish('cancelled');
      return;
    }
    this.presence();
  }

  private finish(outcome: Outcome) {
    if (this.finished) return;
    this.stop();
    this.outcome = outcome;
    this.turnId = null;
    for (const id of this.participants) {
      const member = this.room.members.get(id);
      if (!member) continue;
      const isImposter = this.imposters.has(id);
      if (outcome === 'crew' && !isImposter) member.player.score += 1;
      if (outcome === 'imposters' && isImposter) member.player.score += 2;
    }
    this.room.phase = 'reveal';
    this.room.system('reveal', { outcome });
    this.room.broadcastState();
  }

  view(forId: string): GameView {
    const reveal: Reveal | null = this.finished
      ? {
          word: this.word[this.room.settings.lang],
          category: this.category,
          imposters: [...this.imposters],
          votes: Object.fromEntries(this.votes),
          guesses: this.guesses,
          outcome: this.outcome!,
        }
      : null;
    return {
      stage: this.finished ? null : this.stage,
      seats: this.seats,
      hints: this.hints,
      turnId: this.turnId,
      timeLeft: this.timer ? Math.max(0, this.deadline - Date.now()) : null,
      duration: this.timer ? this.duration : null,
      guessed: this.guesses.some((g) => g.playerId === forId),
      voted: this.stage === 'vote' ? [...this.votes.keys()] : [],
      myVote: this.votes.get(forId) ?? null,
      reveal,
    };
  }

  secret(forId: string): Secret | null {
    if (!this.participants.has(forId)) return null;
    if (this.imposters.has(forId)) {
      return { role: 'imposter', word: null, category: this.room.settings.hints ? this.category : null };
    }
    return { role: 'crew', word: this.word[this.room.settings.lang], category: null };
  }
}
