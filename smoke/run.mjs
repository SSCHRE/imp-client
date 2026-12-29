import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const server = join(here, '..', 'server', 'dist', 'index.js');

const suites = [
  { file: 'game.mjs', port: 3101, env: {} },
  { file: 'players.mjs', port: 3102, env: {} },
  { file: 'words.mjs', port: 3104, env: {} },
  { file: 'timers.mjs', port: 3103, env: { HINT_SECONDS: '1', VOTE_SECONDS: '1.5', GUESS_SECONDS: '1.5', OFFLINE_GRACE_SECONDS: '1.5', HOST_GRACE_SECONDS: '4' } },
];

function capture(args, env) {
  return new Promise((resolve) => {
    const child = spawn('node', args, { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('close', (code) => resolve({ code: code ?? 1, output }));
  });
}

async function runSuite(suite) {
  const child = spawn('node', [server], {
    env: { ...process.env, ...suite.env, PORT: String(suite.port) },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  await new Promise((r) => setTimeout(r, 600));
  const { code, output } = await capture([join(here, suite.file)], { WS_URL: `ws://localhost:${suite.port}/ws` });
  child.kill();
  console.log(`\n== ${suite.file}\n${output.trimEnd()}`);
  return code;
}

const codes = await Promise.all(suites.map(runSuite));
const failed = codes.some((code) => code !== 0);
console.log(failed ? '\nSome smoke tests failed' : '\nAll smoke tests passed');
process.exit(failed ? 1 : 0);
