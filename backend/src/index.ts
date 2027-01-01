import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { handleBackendRequest } from './app.ts';
import { closeDatabase } from './db.ts';
import { loadBackendEnv } from './env.ts';

loadBackendEnv();

const port = Number(process.env.PORT || 4000);
const host = process.env.HOST || '0.0.0.0';

const server = createServer(async (req, res) => {
  try {
    const reqHost = req.headers.host || `127.0.0.1:${port}`;
    const url = `http://${reqHost}${req.url || '/'}`;
    const headers = new Headers();
    for (const [key, val] of Object.entries(req.headers)) {
      if (val === undefined) continue;
      if (Array.isArray(val)) val.forEach((v) => headers.append(key, v));
      else headers.set(key, val);
    }

    const method = req.method || 'GET';
    const init: RequestInit & { duplex?: 'half' } = { method, headers };
    if (!['GET', 'HEAD'].includes(method)) {
      init.body = Readable.toWeb(req) as unknown as BodyInit;
      init.duplex = 'half';
    }

    const response = await handleBackendRequest(new Request(url, init));
    const responseHeaders: Record<string, string | string[]> = {};
    response.headers.forEach((value, key) => {
      if (key.toLowerCase() === 'set-cookie') return;
      responseHeaders[key] = value;
    });
    const cookies =
      typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
    if (cookies.length) {
      responseHeaders['set-cookie'] = cookies;
    }

    res.writeHead(response.status, responseHeaders);
    if (method === 'HEAD') {
      res.end();
      return;
    }
    const buf = Buffer.from(await response.arrayBuffer());
    res.end(buf);
  } catch (err) {
    console.error('Unhandled backend request error:', err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
    }
    res.end(JSON.stringify({ error: 'Terjadi kesalahan server.' }));
  }
});

server.listen(port, host, () => {
  console.log(`Backend API berjalan di http://${host}:${port}`);
});

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  server.close(() => {
    closeDatabase();
    process.exit(0);
  });
  setTimeout(() => {
    closeDatabase();
    process.exit(0);
  }, 3000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
