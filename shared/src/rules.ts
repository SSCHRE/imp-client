import type { Word } from './words.js';
import { wordsFor } from './words.js';

export type RandomInt = (max: number) => number;

export function shuffle<T>(list: T[], randomInt: RandomInt) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function imposterCount(players: number, wanted: number) {
  const count = wanted || (players < 6 ? 1 : players < 10 ? 2 : 3);
  return Math.max(1, Math.min(count, Math.ceil(players / 2) - 1));
}

export function normalizeGuess(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export interface Pick {
  word: Word;
  category: string;
}

export function pickWord(categories: string[], used: Set<string>, randomInt: RandomInt): Pick | null {
  const pool = categories.flatMap((category) => wordsFor(category).map((word) => ({ word, category })));
  if (pool.length === 0) return null;
  let fresh = pool.filter((p) => !used.has(`${p.category}:${p.word.en}`));
  if (fresh.length === 0) {
    used.clear();
    fresh = pool;
  }
  const pick = fresh[randomInt(fresh.length)];
  used.add(`${pick.category}:${pick.word.en}`);
  return pick;
}
