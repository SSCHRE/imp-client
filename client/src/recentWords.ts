import { markUsed } from '@imposter/shared';

const storageKey = 'imposter.words';
const MAX_RECENT = 500;

export function loadRecentWords(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(saved) ? saved.filter((w): w is string => typeof w === 'string').slice(-MAX_RECENT) : [];
  } catch {
    return [];
  }
}

export function rememberWord(...words: string[]) {
  const recent = new Set(loadRecentWords());
  words.forEach((word) => markUsed(recent, word));
  try {
    localStorage.setItem(storageKey, JSON.stringify([...recent].slice(-MAX_RECENT)));
  } catch {
    return;
  }
}
