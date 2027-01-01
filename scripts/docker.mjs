import { spawn } from 'node:child_process';
import { loadWorkspaceEnv } from './env.mjs';

const args = process.argv.slice(2);
const localEnv = loadWorkspaceEnv(process.cwd());

const child = spawn('docker', ['compose', ...args], {
  cwd: process.cwd(),
  env: {
    ...localEnv,
    ...process.env,
  },
  stdio: 'inherit',
});

child.on('error', (err) => {
  console.error('Gagal menjalankan docker compose:', err.message);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
