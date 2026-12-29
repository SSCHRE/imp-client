import { Client, check, makeRoom, playHints, settings, until, wait } from './lib.mjs';

const closeAll = (players) => players.forEach((p) => p.ws.close());
const imposterOf = (players) => players.filter((p) => p.secret?.role === 'imposter');
const crewOf = (players) => players.filter((p) => p.secret?.role === 'crew');

async function startRound(players) {
  players[0].send({ type: 'start' });
  await until(() => players.every((p) => p.room.phase === 'playing'), 'round start');
}

const players = await makeRoom(7);
const host = players[0];
await startRound(players);
let imps = imposterOf(players);
let crew = crewOf(players);
check('7 players: 2 imposters on auto', imps.length === 2 && crew.length === 5);
check('7 players: crew share one word', new Set(crew.map((p) => p.secret.word)).size === 1);
check('7 players: imposters never get the word', imps.every((p) => p.secret.word === null && typeof p.secret.category === 'string'));

await playHints(players);
await until(() => host.room.game.stage === 'vote', 'vote stage');
const inJoinOrder = () => host.room.game.hints.map((h) => h.playerId).join() === host.room.players.map((p) => p.id).join();
check('7 players: turns follow join order, creator first', inJoinOrder() && host.room.game.hints[0].playerId === host.id);
check('7 players: everyone hinted', host.room.game.hints.length === 7 && host.room.game.hints.every((h) => h.text));

crew.slice(0, 3).forEach((p) => p.send({ type: 'vote', target: imps[0].id }));
crew.slice(3).forEach((p) => p.send({ type: 'vote', target: imps[1].id }));
imps[0].send({ type: 'vote', target: crew[0].id });
imps[1].send({ type: 'vote', target: crew[1].id });
await until(() => host.room.game.stage === 'guess', 'guess stage');
check('7 players: both imposters caught leads to guess', host.room.game.stage === 'guess');
imps[0].send({ type: 'guess', text: 'nope' });
await wait(150);
check('7 players: round waits for the second imposter', host.room.game.stage === 'guess');
imps[1].send({ type: 'guess', text: 'nada' });
await until(() => host.room.phase === 'reveal', 'reveal');
let rev = host.room.game.reveal;
check('7 players: crew wins after two wrong guesses', rev.outcome === 'crew' && rev.imposters.length === 2 && rev.guesses.length === 2);
const score = (id) => host.room.players.find((p) => p.id === id).score;
check('7 players: crew scored', crew.every((p) => score(p.id) === 1) && imps.every((p) => score(p.id) === 0));

host.send({ type: 'next' });
await until(() => players.every((p) => p.room.round === 2 && p.room.phase === 'playing'), 'round 2');
imps = imposterOf(players);
crew = crewOf(players);
check('7 players: next round reshuffles with 2 imposters', imps.length === 2 && crew.length === 5);
await playHints(players);
await until(() => host.room.game.stage === 'vote', 'vote stage 2');
check('7 players: same order in the next round', inJoinOrder());
const before = Object.fromEntries(imps.map((p) => [p.id, score(p.id)]));
players.forEach((p) => p.send({ type: 'vote', target: p.id === crew[0].id ? crew[1].id : crew[0].id }));
await until(() => host.room.phase === 'reveal', 'reveal 2');
rev = host.room.game.reveal;
check('7 players: wrong suspects means imposters win', rev.outcome === 'imposters');
check('7 players: both imposters get 2 points', imps.every((p) => score(p.id) === before[p.id] + 2));
closeAll(players);

async function imposterCountFor(count, roomSettings) {
  const room = await makeRoom(count, roomSettings);
  await startRound(room);
  const n = imposterOf(room).length;
  closeAll(room);
  return n;
}

const auto = { ...settings, imposters: 0 };
check('5 players auto: 1 imposter', (await imposterCountFor(5, auto)) === 1);
check('6 players auto: 2 imposters', (await imposterCountFor(6, auto)) === 2);
check('9 players auto: 2 imposters', (await imposterCountFor(9, auto)) === 2);
check('10 players auto: 3 imposters', (await imposterCountFor(10, auto)) === 3);
check('12 players auto: 3 imposters', (await imposterCountFor(12, auto)) === 3);
check('3 players asking for 3: capped at 1', (await imposterCountFor(3, { ...settings, imposters: 3 })) === 1);
check('4 players asking for 3: capped at 1', (await imposterCountFor(4, { ...settings, imposters: 3 })) === 1);
check('7 players asking for 1: exactly 1', (await imposterCountFor(7, { ...settings, imposters: 1 })) === 1);

const full = await makeRoom(12);
const extra = await Client.open();
extra.send({ type: 'join', code: full[0].room.code, name: 'Extra' });
await wait(300);
check('13th player is rejected', extra.errors().includes('room_full') && full[0].room.players.length === 12);
closeAll([...full, extra]);

process.exit(process.exitCode ?? 0);
