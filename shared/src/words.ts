import { wordData } from './data.js';

export interface Word {
  en: string;
  nl: string;
}

export type Lang = 'en' | 'nl';

const words: Record<string, Word[]> = {};

for (const [category, block] of Object.entries(wordData)) {
  words[category] = block
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [en, nl] = line.split('|');
      return { en, nl: nl ?? en };
    });
}

export const CATEGORY_IDS = Object.keys(words);

export function wordsFor(category: string) {
  return words[category] ?? [];
}

export function wordCounts() {
  return Object.fromEntries(Object.entries(words).map(([id, list]) => [id, list.length]));
}
