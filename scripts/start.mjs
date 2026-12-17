import { spawn } from 'node:child_process';

const env = {
  ...process.env,
  DATABASE_URL: process.env.DATABASE_URL ?? 'postgres://helpdesk:helpdesk@localhost:5433/helpdesk',
  JWT_SECRET: process.env.JWT_SECRET ?? 'local-dev-secret',
  SEED: 'true',
  OPENAI_BASE_URL: process.env.OPENAI_BASE_URL ?? 'http://localhost:8089/v1',
};
const commands = [
  ['node', ['--watch', 'services/auth-service/src/index.ts']],
  ['node', ['--watch', 'services/ticket-service/src/index.ts']],
  ['node', ['--watch', 'services/triage-service/src/index.ts']],
  ['node_modules/.bin/vite', ['--config', 'web/vite.config.ts', '--port', '8080', '--strictPort', 'web']],
];
const children = commands.map(([command, args]) => spawn(command, args, { env, stdio: 'inherit' }));
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill('SIGTERM');
  process.exitCode = code;
}
for (const child of children) {
  child.on('error', (error) => { console.error(error); stop(1); });
  child.on('exit', (code) => stop(code || 1));
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
