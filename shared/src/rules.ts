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

function wordKey(text: string) {
  const key = normalizeGuess(text);
  return key.length > 3 ? key.replace(/s+$/, '') : key;
}

export function markUsed(used: Set<string>, text: string) {
  const key = wordKey(text);
  if (!key) return;
  used.delete(key);
  used.add(key);
}

export function pickWord(categories: string[], used: Set<string>, randomInt: RandomInt): Pick | null {
  const pool = categories.flatMap((category) => wordsFor(category).map((word) => ({ word, category })));
  if (pool.length === 0) return null;
  const positions = new Map([...used].map((key, index) => [key, index]));
  const lastUsed = ({ word }: Pick) => Math.max(positions.get(wordKey(word.en)) ?? -1, positions.get(wordKey(word.nl)) ?? -1);
  let fresh = pool.filter((p) => lastUsed(p) < 0);
  if (fresh.length === 0) {
    fresh = pool.sort((a, b) => lastUsed(a) - lastUsed(b)).slice(0, Math.ceil(pool.length / 2));
  }
  const pick = fresh[randomInt(fresh.length)];
  markUsed(used, pick.word.en);
  markUsed(used, pick.word.nl);
  return pick;
}
