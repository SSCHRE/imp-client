import { CATEGORY_IDS, markUsed, normalizeGuess, pickWord, wordsFor } from '@imposter/shared';
import { randomInt } from 'node:crypto';
import { Client, check, makeRoom, settings, until } from './lib.mjs';

const easy = wordsFor('easy').length;
const used = new Set();
const first = Array.from({ length: easy }, () => pickWord(['easy'], used, randomInt).word.en);
check('words: a full category plays without repeats', new Set(first).size === easy);
const more = Array.from({ length: easy * 5 }, () => pickWord(['easy'], used, randomInt).word.en);
const all = [...first, ...more];
const gap = all.reduce((min, word, i) => {
  const next = all.indexOf(word, i + 1);
  return next < 0 ? min : Math.min(min, next - i);
}, Infinity);
check(`words: a repeat is always far apart (closest ${gap})`, gap >= Math.floor(easy / 2));

const both = new Set();
const total = CATEGORY_IDS.reduce((n, id) => n + wordsFor(id).length, 0);
const seen = new Set();
let clash = 0;
for (let i = 0; i < total - 60; i++) {
  const { word } = pickWord(CATEGORY_IDS, both, randomInt);
  if (seen.has(normalizeGuess(word.en))) clash++;
  seen.add(normalizeGuess(word.en));
}
check('words: the same word in two categories counts once', clash === 0);
check('words: every category has at least 70 words', CATEGORY_IDS.every((id) => wordsFor(id).length >= 70));
check('words: every word is filled in for both languages', CATEGORY_IDS.every((id) => wordsFor(id).every((w) => w.en.trim() && w.nl.trim())));

const recent = new Set();
wordsFor('easy').slice(1).forEach((w) => markUsed(recent, w.nl));
const players = await makeRoom(3, { ...settings, categories: ['easy'], lang: 'nl' }, [...recent]);
players[0].send({ type: 'start' });
await until(() => players.every((p) => p.room.phase === 'playing'), 'start');
check('words: a new room skips words from earlier rooms', players.find((p) => p.secret.role === 'crew').secret.word === wordsFor('easy')[0].nl);

const odd = await Client.open();
odd.send({ type: 'create', name: 'Odd', settings, recent: [1, null, {}, 'x'.repeat(5000)] });
await until(() => odd.room, 'create with odd history');
check('words: a broken history is ignored', Boolean(odd.room));

process.exit(process.exitCode ?? 0);
