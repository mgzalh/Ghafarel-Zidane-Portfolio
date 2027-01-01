import { spawn } from 'node:child_process';
import { cpSync, existsSync } from 'node:fs';
import path from 'node:path';

const frontendDir = path.resolve(import.meta.dirname, '..');
const standaloneDir = path.join(frontendDir, '.next', 'standalone');
const serverFile = path.join(standaloneDir, 'server.js');

if (!existsSync(serverFile)) {
  console.error('Build frontend belum tersedia. Jalankan "npm run build" terlebih dahulu.');
  process.exit(1);
}

const publicDir = path.join(frontendDir, 'public');
const staticDir = path.join(frontendDir, '.next', 'static');
if (existsSync(publicDir)) {
  cpSync(publicDir, path.join(standaloneDir, 'public'), { recursive: true, force: true });
}
if (existsSync(staticDir)) {
  cpSync(staticDir, path.join(standaloneDir, '.next', 'static'), { recursive: true, force: true });
}

const child = spawn(process.execPath, [serverFile], {
  cwd: standaloneDir,
  env: {
    ...process.env,
    NODE_ENV: 'production',
    HOSTNAME: process.env.HOSTNAME || '127.0.0.1',
    PORT: process.env.PORT || '4173',
  },
  stdio: 'inherit',
});

const shutdown = (sig) => {
  child.kill(sig);
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
child.on('exit', (code) => process.exit(code ?? 0));
