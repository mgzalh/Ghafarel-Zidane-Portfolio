import { spawn } from 'node:child_process';
import path from 'node:path';
import { loadWorkspaceEnv } from './env.mjs';

const root = process.cwd();
const localEnv = loadWorkspaceEnv(root);
const sharedEnv = {
  ...localEnv,
  ...process.env,
  NODE_ENV: 'production',
  BACKEND_URL: process.env.BACKEND_URL || 'http://127.0.0.1:4000',
  PORT: '4000',
  HOST: '127.0.0.1',
};

const backend = spawn(process.execPath, ['dist/index.js'], {
  cwd: path.join(root, 'backend'),
  env: sharedEnv,
  stdio: 'inherit',
});

const frontendScript = path.join(root, 'frontend', 'scripts', 'start-standalone.mjs');
const frontend = spawn(process.execPath, [frontendScript], {
  cwd: path.join(root, 'frontend'),
  env: {
    ...localEnv,
    ...process.env,
    NODE_ENV: 'production',
    HOSTNAME: '127.0.0.1',
    PORT: '4173',
    BACKEND_URL: process.env.BACKEND_URL || 'http://127.0.0.1:4000',
  },
  stdio: 'inherit',
});

function shutdown() {
  backend.kill();
  frontend.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

backend.on('exit', (code) => {
  if (code) {
    frontend.kill();
    process.exit(code);
  }
});
frontend.on('exit', (code) => {
  backend.kill();
  process.exit(code ?? 0);
});
