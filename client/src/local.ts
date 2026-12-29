import { imposterCount, pickWord, shuffle, type Word } from '@imposter/shared';
import type { Lang, RoomSettings } from './types';

export const MIN_LOCAL_PLAYERS = 3;
export const MAX_LOCAL_PLAYERS = 12;
export const DISCUSSION_MINUTES = [2, 3, 5, 8];

const storageKey = 'imposter.local';

export interface LocalSetup {
  names: string[];
  settings: RoomSettings;
  minutes: number;
}

export interface LocalRound {
  word: Word;
  category: string;
  imposters: number[];
  starter: number;
}

export function randomInt(max: number) {
  return Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * max);
}

export function defaultSetup(lang: Lang): LocalSetup {
  return {
    names: ['', '', ''],
    settings: { privacy: 'private', imposters: 0, hints: false, lang, categories: ['easy'] },
    minutes: 3,
  };
}

export function loadSetup(lang: Lang): LocalSetup {
  const fallback = defaultSetup(lang);
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Partial<LocalSetup> | null;
    if (!saved) return fallback;
    const names = Array.isArray(saved.names) ? saved.names.map(String).slice(0, MAX_LOCAL_PLAYERS) : fallback.names;
    return {
      names: names.length >= MIN_LOCAL_PLAYERS ? names : [...names, ...fallback.names].slice(0, MIN_LOCAL_PLAYERS),
      settings: { ...fallback.settings, ...saved.settings, lang },
      minutes: DISCUSSION_MINUTES.includes(saved.minutes ?? 0) ? saved.minutes! : fallback.minutes,
    };
  } catch {
    return fallback;
  }
}

export function saveSetup(setup: LocalSetup) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(setup));
  } catch {
    return;
  }
}

export function cleanNames(names: string[]) {
  return names.map((n) => n.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

export function hasDuplicates(names: string[]) {
  return new Set(names.map((n) => n.toLowerCase())).size !== names.length;
}

export function newRound(playerCount: number, settings: RoomSettings, used: Set<string>): LocalRound | null {
  const pick = pickWord(settings.categories, used, randomInt);
  if (!pick) return null;
  const count = imposterCount(playerCount, settings.imposters);
  const order = shuffle(Array.from({ length: playerCount }, (_, i) => i), randomInt);
  return {
    word: pick.word,
    category: pick.category,
    imposters: order.slice(0, count),
    starter: randomInt(playerCount),
  };
}
