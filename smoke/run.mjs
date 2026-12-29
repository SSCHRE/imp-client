import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const server = join(here, '..', 'server', 'dist', 'index.js');

const suites = [
  { file: 'game.mjs', port: 3101, env: {} },
  { file: 'players.mjs', port: 3102, env: {} },
  { file: 'timers.mjs', port: 3103, env: { HINT_SECONDS: '1', VOTE_SECONDS: '1.5', GUESS_SECONDS: '1.5', OFFLINE_GRACE_SECONDS: '1.5', HOST_GRACE_SECONDS: '4' } },
];

function run(command, args, env) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { env: { ...process.env, ...env }, stdio: ['ignore', 'inherit', 'inherit'] });
    child.on('exit', (code) => resolve(code ?? 1));
  });
}

let failed = false;
for (const suite of suites) {
  console.log(`\n== ${suite.file}`);
  const child = spawn('node', [server], {
    env: { ...process.env, ...suite.env, PORT: String(suite.port) },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  await new Promise((r) => setTimeout(r, 600));
  const code = await run('node', [join(here, suite.file)], { WS_URL: `ws://localhost:${suite.port}/ws` });
  child.kill();
  if (code !== 0) failed = true;
}
console.log(failed ? '\nSome smoke tests failed' : '\nAll smoke tests passed');
process.exit(failed ? 1 : 0);
