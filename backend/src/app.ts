import {
  AuthConfigError,
  buildSessionCookie,
  createSessionToken,
  isAdminRequest,
  isTrustedAdminOrigin,
  verifyPassword,
} from './auth.ts';
import {
  deleteProject,
  FormError,
  getCoverVisibility,
  listProjects,
  readUpload,
  saveProject,
} from './karya.ts';
import { getSiteSettings, saveSiteSettings } from './settings.ts';
import { translateTexts } from './translate.ts';

const SECURITY_HEADERS: Record<string, string> = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

function getCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin');
  if (!origin) return {};
  const allowed = (process.env.CORS_ORIGIN || 'http://127.0.0.1:4173,http://localhost:4173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (!allowed.includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'Content-Type, X-GZ-Admin',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    Vary: 'Origin',
  };
}

function json(
  data: unknown,
  status = 200,
  request?: Request,
  extraHeaders?: Record<string, string>
): Response {
  const cors = request ? getCorsHeaders(request) : {};
  return Response.json(data, {
    status,
    headers: { ...SECURITY_HEADERS, ...cors, ...extraHeaders },
  });
}

async function parseMultipart(request: Request): Promise<FormData> {
  if (Number(request.headers.get('content-length')) > 2_600_000) {
    throw new FormError('Ukuran unggahan terlalu besar.', 413);
  }
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data')) {
    throw new FormError('Format data tidak sesuai.');
  }
  try {
    return await request.formData();
  } catch {
    throw new FormError('Formulir tidak terbaca.');
  }
}

export async function handleBackendRequest(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  const method = request.method;
  const cors = getCorsHeaders(request);

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...SECURITY_HEADERS, ...cors } });
  }

  try {
    if (pathname === '/health' && method === 'GET') {
      return json({ ok: true, service: 'ghafarel-karya-backend' }, 200, request);
    }

    if (pathname === '/api/public/karya' && method === 'GET') {
      return json(listProjects(false), 200, request);
    }

    if (pathname === '/api/public/settings' && method === 'GET') {
      return json(getSiteSettings(), 200, request);
    }

    if (pathname === '/api/public/translate') {
      if (method !== 'POST') {
        return json({ error: 'Metode tidak sesuai.' }, 405, request);
      }
      const body = (await request.json().catch(() => null)) as {
        lang?: unknown;
        texts?: unknown;
      } | null;
      if (!body || !Array.isArray(body.texts)) {
        return json({ error: 'Daftar teks terjemahan tidak valid.' }, 400, request);
      }
      const lang = body.lang === 'id' || body.lang === 'en' ? body.lang : null;
      if (!lang) {
        return json({ error: 'Bahasa target tidak didukung.' }, 400, request);
      }
      if (lang === 'id') {
        return json({ translations: {} }, 200, request);
      }
      const texts = body.texts.filter((item): item is string => typeof item === 'string');
      const translations = await translateTexts(texts, lang);
      return json({ translations }, 200, request);
    }

    if (pathname === '/api/auth/session' && method === 'GET') {
      return json({ authenticated: isAdminRequest(request) }, 200, request);
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      if (!isTrustedAdminOrigin(request)) {
        return json({ error: 'Permintaan masuk harus berasal dari halaman ini.' }, 403, request);
      }
      const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
      const password = typeof body?.password === 'string' ? body.password : '';
      if (!password) {
        return json({ error: 'Masukkan password admin terlebih dahulu.' }, 400, request);
      }
      if (!verifyPassword(password)) {
        return json({ error: 'Password admin tidak sesuai.' }, 401, request);
      }
      const cookie = buildSessionCookie(createSessionToken(), request, 7 * 24 * 60 * 60);
      return json({ ok: true }, 200, request, { 'Set-Cookie': cookie });
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      if (!isTrustedAdminOrigin(request)) {
        return json({ error: 'Permintaan keluar harus berasal dari halaman ini.' }, 403, request);
      }
      const cookie = buildSessionCookie('', request, 0);
      return json({ ok: true }, 200, request, { 'Set-Cookie': cookie });
    }

    const mediaMatch = pathname.match(/^\/media\/([a-z0-9-]+)\/([a-f0-9-]+\.webp)$/);
    if (mediaMatch && method === 'GET') {
      const [, id, file] = mediaMatch;
      const vis = getCoverVisibility(id, file);
      if (!vis.exists || (!vis.visible && !isAdminRequest(request))) {
        return json({ error: 'Tidak ditemukan.' }, 404, request);
      }
      const bytes = readUpload(file);
      if (!bytes) {
        return json({ error: 'Gambar tidak ditemukan.' }, 404, request);
      }
      return new Response(new Uint8Array(bytes), {
        status: 200,
        headers: {
          ...SECURITY_HEADERS,
          ...cors,
          'Content-Type': 'image/webp',
          'Cache-Control': vis.visible
            ? 'public, max-age=31536000, immutable'
            : 'private, no-store',
        },
      });
    }

    if (pathname === '/api/settings') {
      if (!isAdminRequest(request)) {
        return json({ error: 'Masuk dulu untuk mengelola pengaturan.' }, 401, request);
      }
      if (method === 'GET') {
        return json(getSiteSettings(), 200, request);
      }
      if (method !== 'PUT') {
        return json({ error: 'Metode tidak sesuai.' }, 405, request);
      }
      if (!isTrustedAdminOrigin(request)) {
        return json({ error: 'Buka kembali admin dari situs ini.' }, 403, request);
      }
      const contentType = request.headers.get('content-type') || '';
      let payload: Record<string, unknown> | null = null;
      if (contentType.includes('application/json')) {
        payload = (await request.json().catch(() => null)) as Record<string, unknown> | null;
      } else if (contentType.startsWith('multipart/form-data')) {
        const fd = await parseMultipart(request);
        payload = {
          email: fd.get('email'),
          instagramUrl: fd.get('instagramUrl'),
          whatsappNumber: fd.get('whatsappNumber'),
        };
      }
      if (!payload) {
        return json({ error: 'Format pengaturan tidak terbaca.' }, 400, request);
      }
      return json(saveSiteSettings(payload), 200, request);
    }

    const apiMatch = pathname.match(/^\/api\/karya(?:\/([a-z0-9-]+))?$/);
    if (apiMatch) {
      const id = apiMatch[1];
      if (!isAdminRequest(request)) {
        return json({ error: 'Masuk dulu untuk mengelola proyek.' }, 401, request);
      }
      if (method === 'GET' && !id) {
        return json(listProjects(true), 200, request);
      }
      if (!(id ? ['PUT', 'DELETE'] : ['POST']).includes(method)) {
        return json({ error: 'Metode tidak sesuai.' }, 405, request);
      }
      if (!isTrustedAdminOrigin(request)) {
        return json({ error: 'Buka kembali admin dari situs ini.' }, 403, request);
      }

      const form = await parseMultipart(request);
      if (method === 'DELETE') {
        deleteProject(id!, form);
        return json({ ok: true }, 200, request);
      }
      const result = await saveProject(form, id);
      return json({ id: result.id, visible: result.visible }, result.status, request);
    }

    return json({ error: 'Tidak ditemukan.' }, 404, request);
  } catch (err) {
    if (err instanceof FormError || err instanceof AuthConfigError) {
      return json({ error: err.message }, err.status, request);
    }
    console.error('Backend error:', err);
    return json({ error: 'Layanan belum tersedia. Silakan muat ulang.' }, 500, request);
  }
}
