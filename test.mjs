import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { loadBackendEnv } from './backend/dist/env.js';
import { getDatabase, closeDatabase } from './backend/dist/db.js';
import { translateTexts } from './backend/dist/translate.js';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

async function waitForUrl(url, child, label) {
  let logs = '';
  child.stdout.on('data', (d) => {
    logs += d.toString();
  });
  child.stderr.on('data', (d) => {
    logs += d.toString();
  });
  const deadline = Date.now() + 25_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`${label} berhenti lebih awal (${child.exitCode}):\n${logs}`);
    }
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Belum siap menerima koneksi.
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  child.kill();
  throw new Error(`${label} timeout:\n${logs}`);
}

async function startBackend({ port, dbPath, uploadsDir, frontendOrigin }) {
  const child = spawn(process.execPath, ['dist/index.js'], {
    cwd: path.join(process.cwd(), 'backend'),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      HOST: '127.0.0.1',
      DATABASE_PATH: dbPath,
      UPLOADS_DIR: uploadsDir,
      ADMIN_PASSWORD: 'test-password-123',
      ADMIN_SESSION_SECRET: 'test-session-secret-0123456789abcdef',
      CORS_ORIGIN: frontendOrigin,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const baseUrl = `http://127.0.0.1:${port}`;
  await waitForUrl(`${baseUrl}/health`, child, 'Backend');
  return { baseUrl, child };
}

async function startFrontend({ port, backendUrl }) {
  const frontendDir = path.join(process.cwd(), 'frontend');
  const startScript = path.join(frontendDir, 'scripts', 'start-standalone.mjs');
  const child = spawn(process.execPath, [startScript], {
    cwd: frontendDir,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOSTNAME: '127.0.0.1',
      PORT: String(port),
      BACKEND_URL: backendUrl,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const baseUrl = `http://127.0.0.1:${port}`;
  await waitForUrl(`${baseUrl}/api/auth/session`, child, 'Frontend');
  return { baseUrl, child };
}

async function stopChild(child) {
  if (!child || child.exitCode !== null) return;
  child.kill();
  await new Promise((resolve) => {
    child.once('exit', resolve);
    setTimeout(resolve, 3000);
  });
}

test('Integrasi Backend Node.js + Frontend React/Next.js terpisah', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'gz-split-'));
  const dbPath = path.join(dir, 'portfolio.sqlite');
  const uploadsDir = path.join(dir, 'uploads');

  let backendPort = await getFreePort();
  const frontendPort = await getFreePort();
  const frontendOrigin = `http://127.0.0.1:${frontendPort}`;

  let backend = await startBackend({ port: backendPort, dbPath, uploadsDir, frontendOrigin });
  const frontend = await startFrontend({ port: frontendPort, backendUrl: backend.baseUrl });

  try {
    // 1. Cek health & API publik langsung di backend
    const health = await (await fetch(`${backend.baseUrl}/health`)).json();
    assert.equal(health.ok, true);
    const pubDirect = await (await fetch(`${backend.baseUrl}/api/public/karya`)).json();
    assert.equal(pubDirect.length, 3);
    const pubSettings = await (await fetch(`${backend.baseUrl}/api/public/settings`)).json();
    assert.equal(pubSettings.whatsappNumber, '089620331039');

    // 2. Uji lewat Frontend BFF & SSR
    let cookie = '';
    const call = async (route, method = 'GET', data = null, { auth = true, origin } = {}) => {
      const base = frontend.baseUrl;
      const headers = new Headers({
        origin: origin ?? base,
        'x-gz-admin': '1',
      });
      if (auth && cookie) headers.set('cookie', cookie);

      let body;
      if (data instanceof FormData) {
        body = data;
      } else if (data && typeof data === 'object') {
        if ((method === 'POST' && route.startsWith('/api/auth/')) || route === '/api/settings' || route === '/api/public/translate') {
          headers.set('content-type', 'application/json');
          body = JSON.stringify(data);
        } else {
          const fd = new FormData();
          for (const [k, v] of Object.entries(data)) fd.set(k, v);
          body = fd;
        }
      }
      return fetch(`${base}${route}`, { method, headers, body });
    };

    const list = async () => (await call('/api/karya')).json();

    assert.equal((await call('/api/karya', 'GET', null, { auth: false })).status, 401);
    assert.equal((await call('/api/settings', 'GET', null, { auth: false })).status, 401);
    const loginPage = await (await call('/admin', 'GET', null, { auth: false })).text();
    assert(loginPage.includes('Masuk admin'));

    assert.equal(
      (await call('/api/auth/login', 'POST', { password: 'test-password-123' }, { auth: false, origin: 'https://other.example' })).status,
      403
    );
    assert.equal(
      (await call('/api/auth/login', 'POST', { password: 'salah' }, { auth: false })).status,
      401
    );

    const loginRes = await call('/api/auth/login', 'POST', { password: 'test-password-123' }, { auth: false });
    assert.equal(loginRes.status, 200);
    cookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];
    assert(cookie.startsWith('gz_admin='));

    const adminPage = await (await call('/admin')).text();
    assert(adminPage.includes('Kelola karya'));
    assert(adminPage.includes('Pengaturan kontak'));

    // Uji pengaturan kontak & tautan via Admin
    assert.equal(
      (await call('/api/settings', 'PUT', { email: 'invalid', instagramUrl: 'https://instagram.com/gz' })).status,
      400
    );
    assert.equal(
      (await call('/api/settings', 'PUT', { email: 'gz@example.id', instagramUrl: 'javascript:alert()' })).status,
      400
    );
    assert.equal(
      (
        await call(
          '/api/settings',
          'PUT',
          { email: 'gz@example.id', instagramUrl: 'https://instagram.com/ghafarel.zidane', whatsappNumber: '089620331039' },
          { origin: 'https://other.example' }
        )
      ).status,
      403
    );
    const savedSettingsRes = await call('/api/settings', 'PUT', {
      email: 'gz@example.id',
      instagramUrl: 'https://instagram.com/ghafarel.zidane',
      whatsappNumber: '089620331039',
    });
    assert.equal(savedSettingsRes.status, 200);
    const savedSettings = await savedSettingsRes.json();
    assert.equal(savedSettings.email, 'gz@example.id');
    assert.equal(savedSettings.instagramUrl, 'https://instagram.com/ghafarel.zidane');

    const initial = await list();
    assert.equal(initial.length, 3);
    assert.equal(new Set(initial.map((p) => p.warna)).size, 3);

    const input = {
      nama: 'Proyek uji',
      tahun: '2026',
      deskripsi: 'Tes huruf </script><a> & gambar',
      catat: '1',
      visible: '1',
      teknologi: 'HTML, CSS',
      url: 'https://example.com/',
    };

    assert.equal((await call('/api/karya', 'POST', { ...input, url: 'javascript:alert()' })).status, 400);
    assert.equal((await call('/api/karya', 'POST', { ...input, file: new Blob(['invalid']) })).status, 400);
    assert.equal((await call('/api/karya', 'POST', { ...input, warna: 'invalid' })).status, 400);
    assert.equal((await call('/api/karya', 'POST', { ...input, ikon: 'tidak-ada' })).status, 400);
    assert.equal((await call('/api/karya', 'POST', input, { origin: 'https://other.example' })).status, 403);

    const webp = new Blob([readFileSync('frontend/public/assets/img/potret.webp')], { type: 'image/webp' });
    const saved = await call('/api/karya', 'POST', { ...input, file: webp, warna: '#f3ead1', ikon: 'kartu' });
    assert.equal(saved.status, 201);

    const afterCreate = await list();
    assert.equal(afterCreate.length, 4);
    const project = afterCreate[0];
    const link = `/api/karya/${project.id}`;
    assert.equal(project.nama, input.nama);
    assert.equal(project.ikon, 'kartu');
    assert(project.gambar.startsWith(`/media/${project.id}/`));

    const publicHtml = await (await call('/', 'GET', null, { auth: false })).text();
    assert(publicHtml.includes('Proyek uji'));
    assert(!publicHtml.includes('</script><a>'));
    assert(!publicHtml.includes('href="/admin"'));
    assert(publicHtml.includes('data-lang="id"') && publicHtml.includes('data-lang="en"'));
    assert(publicHtml.includes('mailto:gz@example.id'));
    assert(publicHtml.includes('https://instagram.com/ghafarel.zidane'));
    assert(!publicHtml.includes('GitHub') && !publicHtml.includes('LinkedIn'));

    const ownerHtml = await (await call('/')).text();
    assert(ownerHtml.includes('href="/admin"'));

    const publicMediaRes = await call(project.gambar, 'GET', null, { auth: false });
    assert.equal(publicMediaRes.status, 200);
    assert(publicMediaRes.headers.get('cache-control')?.includes('immutable'));

    assert.equal((await call(link, 'PUT', { ...input, visible: '0', revision: 1 })).status, 200);
    assert(!(await (await call('/', 'GET', null, { auth: false })).text()).includes('Proyek uji'));
    assert.equal((await call(project.gambar, 'GET', null, { auth: false })).status, 404);
    assert.equal((await call(project.gambar, 'GET', null, { auth: true })).status, 200);
    assert.equal((await call(link, 'DELETE', { revision: 1 })).status, 409);

    // Uji persistensi saat backend di-restart (port sama agar frontend tetap terhubung)
    await stopChild(backend.child);
    backend = await startBackend({ port: backendPort, dbPath, uploadsDir, frontendOrigin });

    const persistedSettings = await (await fetch(`${backend.baseUrl}/api/public/settings`)).json();
    assert.equal(persistedSettings.email, 'gz@example.id');
    assert.equal(persistedSettings.instagramUrl, 'https://instagram.com/ghafarel.zidane');

    assert.equal((await list()).length, 4);
    assert.equal(
      (await call(link, 'PUT', { ...input, nama: 'Revisi karya', revision: 2, warna: '#351876' })).status,
      200
    );
    assert((await (await call('/', 'GET', null, { auth: false })).text()).includes('Revisi karya'));

    for (const r of await list()) {
      assert.equal((await call(`/api/karya/${r.id}`, 'DELETE', { revision: r.revision })).status, 200);
    }
    assert.equal((await list()).length, 0);
    assert.equal((await call(project.gambar)).status, 404);
    assert.equal(readdirSync(uploadsDir).length, 0);

    const logoutRes = await call('/api/auth/logout', 'POST', {});
    assert.equal(logoutRes.status, 200);
    const clearedCookie = logoutRes.headers.get('set-cookie') || '';
    assert(clearedCookie.includes('gz_admin=;') && clearedCookie.includes('Max-Age=0'));
    cookie = '';
    assert.equal((await call('/api/karya')).status, 401);

    assert.equal((await call('/api/public/translate', 'GET', null, { auth: false })).status, 405);
    assert.equal((await call('/api/public/translate', 'POST', { lang: 'xx', texts: ['tes'] }, { auth: false })).status, 400);
    const idTranslateRes = await call('/api/public/translate', 'POST', { lang: 'id', texts: ['tes'] }, { auth: false });
    assert.equal(idTranslateRes.status, 200);
    assert.deepEqual(await idTranslateRes.json(), { translations: {} });
  } finally {
    await stopChild(frontend.child);
    await stopChild(backend.child);
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Backend memuat .env dan .env.local tanpa menimpa env proses', () => {
  const workspaceDir = mkdtempSync(path.join(tmpdir(), 'gz-env-'));
  const backendDir = path.join(workspaceDir, 'backend');
  mkdirSync(backendDir, { recursive: true });

  try {
    writeFileSync(
      path.join(workspaceDir, '.env'),
      'ADMIN_PASSWORD=dari-root-env\nADMIN_SESSION_SECRET=secret-root-env\nEXTRA_ROOT=ok\n'
    );
    writeFileSync(
      path.join(workspaceDir, '.env.local'),
      'ADMIN_PASSWORD="dari-root-local"\nADMIN_SESSION_SECRET=secret-root-local\n'
    );
    writeFileSync(path.join(backendDir, '.env'), 'BACKEND_ONLY=1\n');

    const targetEnv = { ADMIN_SESSION_SECRET: 'sudah-diatur-proses' };
    loadBackendEnv({ workspaceDir, backendDir, targetEnv });

    assert.equal(targetEnv.ADMIN_PASSWORD, 'dari-root-local');
    assert.equal(targetEnv.EXTRA_ROOT, 'ok');
    assert.equal(targetEnv.BACKEND_ONLY, '1');
    assert.equal(targetEnv.ADMIN_SESSION_SECRET, 'sudah-diatur-proses');
  } finally {
    rmSync(workspaceDir, { recursive: true, force: true });
  }
});

test('Backend translateTexts melakukan cache SQLite dan deduplikasi tanpa panggilan ulang', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'gz-trans-'));
  const dbPath = path.join(dir, 'translate.sqlite');
  let db = getDatabase(dbPath);
  let fetchCalls = 0;

  try {
    const fakeTranslator = async (text) => {
      fetchCalls++;
      return `EN:${text}`;
    };

    const first = await translateTexts(
      ['Website pemesanan makanan', 'Website pemesanan makanan', 'https://example.com', '  '],
      'en',
      db,
      fakeTranslator
    );
    assert.equal(fetchCalls, 1);
    assert.deepEqual(first, { 'Website pemesanan makanan': 'EN:Website pemesanan makanan' });

    closeDatabase(dbPath);
    db = new DatabaseSync(dbPath);

    const second = await translateTexts(['Website pemesanan makanan'], 'en', db, fakeTranslator);
    assert.equal(fetchCalls, 1);
    assert.deepEqual(second, { 'Website pemesanan makanan': 'EN:Website pemesanan makanan' });
  } finally {
    closeDatabase(dbPath);
    try {
      db.close();
    } catch {}
    rmSync(dir, { recursive: true, force: true });
  }
});
