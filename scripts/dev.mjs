import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return {};
  const result = {};
  for (const line of readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

const root = process.cwd();
const localEnv = { ...loadEnvFile(path.join(root, '.env')), ...loadEnvFile(path.join(root, '.env.local')) };
const sharedEnv = {
  ...localEnv,
  ...process.env,
  BACKEND_URL: process.env.BACKEND_URL || 'http://127.0.0.1:4000',
  PORT: '4000',
  HOST: '127.0.0.1',
};

const backend = spawn(process.execPath, ['--watch', 'src/index.ts'], {
  cwd: path.join(root, 'backend'),
  env: sharedEnv,
  stdio: 'inherit',
});

const nextBin = path.join(root, 'frontend', 'node_modules', 'next', 'dist', 'bin', 'next');
const frontend = spawn(process.execPath, [nextBin, 'dev', '-H', '127.0.0.1', '-p', '4173'], {
  cwd: path.join(root, 'frontend'),
  env: {
    ...localEnv,
    ...process.env,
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
