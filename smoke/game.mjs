import { Client, check, settings, until, wait } from './lib.mjs';

const [a, b] = [await Client.open(), await Client.open()];
a.send({ type: 'create', name: 'Alice', settings });
await wait(200);
check('create', a.room && /^\d{6}$/.test(a.room.code) && a.room.hostId === a.id && a.room.phase === 'lobby');
const code = a.room.code;

b.send({ type: 'join', code, name: 'Bob' });
await wait(200);
check('join', b.room?.players.length === 2);
check('no toast notices are sent', !a.log.some((m) => m.type === 'notice'));

const dup = await Client.open();
dup.send({ type: 'join', code, name: 'bob' });
await wait(150);
check('duplicate name rejected', dup.errors().includes('name_taken'));
dup.send({ type: 'join', code: '000000', name: 'Cy' });
await wait(150);
check('missing room', dup.errors().includes('room_not_found'));
dup.ws.close();

b.send({ type: 'settings', settings: { ...settings, imposters: 2 } });
await wait(150);
check('non-host settings rejected', b.errors().includes('not_host'));
a.send({ type: 'settings', settings: { ...settings, imposters: 0 } });
await wait(150);
check('host settings update', b.room.settings.imposters === 0 && b.room.settings.lang === 'en');

a.send({ type: 'start' });
await wait(150);
check('start needs 3 players', a.errors().includes('not_enough_players') && a.room.phase === 'lobby');

const c = await Client.open();
c.send({ type: 'join', code, name: 'Cy' });
const d = await Client.open();
d.send({ type: 'join', code, name: 'Dee' });
await wait(300);
const all = [a, b, c, d];
check('four players', a.room.players.length === 4);

a.send({ type: 'chat', text: 'hello room' });
await wait(150);
check('chat delivered', b.log.some((m) => m.type === 'chat' && m.message.text === 'hello room'));
check('system join message', b.log.some((m) => m.type === 'chat' && m.message.kind === 'system' && m.message.event === 'joined'));

b.send({ type: 'start' });
await wait(150);
check('non-host cannot start', b.errors().includes('not_host'));

async function playRound({ label, voteFor, guess }) {
  const round = a.room.round + 1;
  const startIndex = all.map((x) => x.raw.length);
  const host = all.find((x) => x.id === a.room.hostId);
  host.send({ type: round === 1 || host.room.phase === 'lobby' ? 'start' : 'next' });
  await until(() => all.every((x) => x.room.round === round && x.room.phase === 'playing'), `${label} start`);
  const imps = all.filter((x) => x.secret?.role === 'imposter');
  const crew = all.filter((x) => x.secret?.role === 'crew');
  check(`${label}: roles assigned`, imps.length === 1 && crew.length === 3);
  const word = crew[0].secret.word;
  check(`${label}: crew share one word`, crew.every((x) => x.secret.word === word));
  check(`${label}: imposter has no word, has category`, imps[0].secret.word === null && typeof imps[0].secret.category === 'string');

  const seats = a.room.game.seats.map((s) => s.id);
  const wrong = all.find((x) => x.id !== seats[0]);
  wrong.send({ type: 'hint', text: 'early' });
  await wait(100);
  check(`${label}: hint out of turn rejected`, wrong.errors().includes('not_allowed'));

  for (let i = 0; i < all.length; i++) {
    const turn = a.room.game.turnId;
    check(`${label}: turn ${i + 1} follows order`, turn === seats[i]);
    all.find((x) => x.id === turn).send({ type: 'hint', text: `clue${i}` });
    await until(() => a.room.game.hints.length === i + 1, 'hint');
  }
  await until(() => a.room.game.stage === 'vote', 'vote stage');
  check(`${label}: vote stage`, a.room.game.stage === 'vote');
  check(`${label}: hints recorded`, a.room.game.hints.every((h, i) => h.text === `clue${i}`));

  const target = voteFor(imps[0], crew);
  for (const x of all) {
    const pick = x.id === target.id ? all.find((y) => y.id !== x.id) : target;
    x.send({ type: 'vote', target: pick.id });
  }
  await wait(250);
  if (a.room.game.stage === 'guess') {
    check(`${label}: guess stage`, true);
    imps[0].send({ type: 'guess', text: guess(word) });
  }
  await until(() => a.room.phase === 'reveal', 'reveal');
  const rev = a.room.game.reveal;
  check(`${label}: reveal shows word and imposter`, rev.word === word && rev.imposters.length === 1 && rev.imposters[0] === imps[0].id);
  const impLog = imps[0].raw.slice(startIndex[all.indexOf(imps[0])]);
  const beforeReveal = impLog.slice(0, impLog.findIndex((t) => t.includes('"reveal":{') ) === -1 ? impLog.length : impLog.findIndex((t) => t.includes('"reveal":{')));
  check(`${label}: imposter never received the word before reveal`, !beforeReveal.some((t) => t.toLowerCase().includes(`"${word.toLowerCase()}"`)));
  return { rev, imps, crew, word };
}

const scoreOf = (x, id) => x.room.players.find((p) => p.id === id).score;

const r1 = await playRound({ label: 'round1 crew wins', voteFor: (imp) => imp, guess: () => 'definitely wrong' });
check('round1: crew wins', r1.rev.outcome === 'crew');
check('round1: scores', r1.crew.every((x) => scoreOf(a, x.id) === 1) && scoreOf(a, r1.imps[0].id) === 0);

b.send({ type: 'next' });
await wait(100);
check('only host can start next round', b.errors().filter((e) => e === 'not_host').length >= 2 && a.room.phase === 'reveal');

const r2 = await playRound({ label: 'round2 imposter survives', voteFor: (imp, crew) => crew[0], guess: () => '' });
check('round2: imposters win', r2.rev.outcome === 'imposters');
check('round2: scores accumulate', scoreOf(a, r2.imps[0].id) >= 2);
check('round2: same room', a.room.code === code && a.room.round === 2);

const r3 = await playRound({ label: 'round3 correct guess', voteFor: (imp) => imp, guess: (w) => w.toUpperCase() });
check('round3: correct guess flips outcome', r3.rev.outcome === 'imposters' && r3.rev.guesses[0]?.correct === true);

a.send({ type: 'lobby' });
await until(() => all.every((x) => x.room.phase === 'lobby'), 'back to lobby');
check('back to lobby keeps scores', a.room.phase === 'lobby' && a.room.game === null && a.room.players.some((p) => p.score > 0));
check('no secrets in lobby', all.every((x) => x.room.secret === null));

a.send({ type: 'settings', settings: { ...settings, lang: 'nl', categories: ['animals'], hints: false } });
await wait(150);
a.send({ type: 'start' });
await until(() => a.room.phase === 'playing', 'dutch round');
const dutchImp = all.find((x) => x.secret?.role === 'imposter');
check('hints off: imposter sees no category', dutchImp.secret.category === null && dutchImp.secret.word === null);

const late = await Client.open();
late.send({ type: 'join', code, name: 'Late' });
await wait(250);
check('mid-round joiner is spectator', late.room.secret === null && late.room.game.seats.every((s) => s.id !== late.id));
late.send({ type: 'vote', target: a.id });
await wait(100);
check('spectator cannot vote', late.errors().includes('not_allowed'));

const turn = a.room.game.turnId;
const idle = all.find((x) => x.id !== turn && x.id !== a.id);
idle.ws.close();
await wait(250);
check('disconnect marks offline', a.room.players.find((p) => p.id === idle.id).connected === false);
for (let i = 0; i < 4 && a.room.game.stage === 'hints'; i++) {
  const t = a.room.game.turnId;
  if (!t) break;
  all.find((x) => x.id === t).send({ type: 'hint', text: `word${i}` });
  await wait(150);
}
check('round continues past offline player', a.room.game.stage === 'vote' && a.room.game.hints.some((h) => h.playerId === idle.id && h.text === null));

a.send({ type: 'leave' });
await wait(300);
const rest = [b, c, d].filter((x) => x.ws.readyState === 1);
const live = rest[0].room;
check('host transfer during round', live.hostId !== a.id && live.players.every((p) => p.id !== a.id));
check('round survives host leaving', live.phase === 'playing' || live.phase === 'reveal');
const newHost = rest.find((x) => x.id === live.hostId);
newHost.send({ type: 'endVote' });
await until(() => newHost.room.phase === 'reveal', 'new host ends vote');
check('new host can end vote', newHost.room.phase === 'reveal');

const stale = await Client.open();
stale.send({ type: 'rejoin', code, token: idle.token });
await wait(200);
check('rejoin by token works while in grace', stale.log.some((m) => m.type === 'joined' && m.playerId === idle.id));

process.exit(process.exitCode ?? 0);
