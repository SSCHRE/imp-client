import { Client, check, makeRoom, playHints, until, wait } from './lib.mjs';

const systemEvents = (client, event) =>
  client.log.filter((m) => m.type === 'chat' && m.message.kind === 'system' && m.message.event === event);
const score = (client, id) => client.room.players.find((p) => p.id === id)?.score;

const players = await makeRoom(3);
const [host] = players;

host.send({ type: 'start' });
await until(() => host.room.phase === 'playing', 'start');
check('timers: hint turn has a deadline', host.room.game.timeLeft > 0 && host.room.game.timeLeft <= 1000);

await until(() => host.room.game.stage === 'vote', 'hint expiry', 6000);
check('hint expiry: every silent turn is skipped', host.room.game.stage === 'vote' && host.room.game.hints.length === 3 && host.room.game.hints.every((h) => h.text === null));
check('hint expiry: skipped messages posted', systemEvents(host, 'skipped').length === 3);

await until(() => host.room.phase === 'reveal', 'vote expiry', 4000);
let rev = host.room.game.reveal;
check('vote expiry: silent vote ends the round', rev.outcome === 'imposters' && Object.keys(rev.votes).length === 0);
const imp = players.find((p) => p.secret?.role === 'imposter');
check('vote expiry: imposter scored', score(host, imp.id) === 2);

host.send({ type: 'next' });
await until(() => players.every((p) => p.room.round === 2 && p.room.phase === 'playing'), 'round 2');
await playHints(players);
await until(() => host.room.game.stage === 'vote', 'vote stage');
const imp2 = players.find((p) => p.secret?.role === 'imposter');
const before = Object.fromEntries(players.map((p) => [p.id, score(host, p.id)]));
players.forEach((p) => p.send({ type: 'vote', target: p.id === imp2.id ? players.find((x) => x.id !== p.id).id : imp2.id }));
await until(() => host.room.game.stage === 'guess', 'guess stage');
check('guess expiry: imposter caught, guess stage open', host.room.game.stage === 'guess' && host.room.game.timeLeft <= 2000);
await until(() => host.room.phase === 'reveal', 'guess expiry', 4000);
rev = host.room.game.reveal;
check('guess expiry: no guess means crew wins', rev.outcome === 'crew' && rev.guesses.length === 0);
const crewMember = players.find((p) => p.id !== imp2.id);
check('guess expiry: crew scored', score(host, crewMember.id) === before[crewMember.id] + 1 && score(host, imp2.id) === before[imp2.id]);

host.send({ type: 'lobby' });
await until(() => players.every((p) => p.room.phase === 'lobby'), 'lobby');

const four = await Client.open();
four.send({ type: 'join', code: host.room.code, name: 'P3' });
await until(() => host.room.players.length === 4, 'fourth player');
const quitter = players[2];
quitter.ws.close();
await until(() => host.room.players.find((p) => p.id === quitter.id)?.connected === false, 'offline flag');
check('offline: player flagged offline first', host.room.players.length === 4);
await until(() => host.room.players.length === 3, 'offline removal', 4000);
check('offline: removed after the grace period', host.room.players.every((p) => p.id !== quitter.id));
check('offline: leave message in chat', systemEvents(host, 'left').length === 1);
const late = await Client.open();
late.send({ type: 'rejoin', code: host.room.code, token: quitter.token });
await wait(200);
check('offline: token is dead after removal', late.errors().includes('session_expired'));

const back = four;
back.ws.close();
await until(() => host.room.players.find((p) => p.id === back.id)?.connected === false, 'second offline');
await wait(500);
const again = await Client.open();
again.send({ type: 'rejoin', code: host.room.code, token: back.token });
await until(() => again.room, 'rejoin');
await wait(2000);
check('offline: rejoin inside the grace period keeps the player', host.room.players.some((p) => p.id === back.id && p.connected));

host.send({ type: 'start' });
await until(() => host.room.phase === 'playing', 'round with four');
again.ws.close();
await until(() => host.room.players.length === 2, 'in-game removal', 4000);
await until(() => host.room.phase === 'reveal', 'cancelled round', 3000);
check('offline: round cancelled when too few players remain', host.room.game.reveal.outcome === 'cancelled');

const rest = players[1];
host.ws.close();
await until(() => rest.room.hostId !== host.id, 'host passes on');
check('offline host: host moves to a present player', rest.room.hostId === rest.id);
await until(() => rest.room.players.length === 1, 'host removal', 4000);
check('offline host: host removed after the grace period', rest.room.players[0].id === rest.id);

process.exit(process.exitCode ?? 0);
