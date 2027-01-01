import { cookies } from 'next/headers';
import { DEFAULT_SITE_SETTINGS } from './portfolio/config';
import type { KaryaRecord, SiteSettings } from './types';

export function getBackendUrl(): string {
  return (process.env.BACKEND_URL || 'http://127.0.0.1:4000').replace(/\/+$/, '');
}

async function getCookieHeader(): Promise<string> {
  const store = await cookies();
  return store
    .getAll()
    .map((c) => `${c.name}=${encodeURIComponent(c.value)}`)
    .join('; ');
}

export async function fetchPublicKarya(): Promise<KaryaRecord[]> {
  try {
    const res = await fetch(`${getBackendUrl()}/api/public/karya`, { cache: 'no-store' });
    if (!res.ok) return [];
    return (await res.json()) as KaryaRecord[];
  } catch (err) {
    console.error('Gagal mengambil daftar karya dari backend:', err);
    return [];
  }
}

export async function fetchAdminSession(): Promise<boolean> {
  try {
    const cookie = await getCookieHeader();
    const res = await fetch(`${getBackendUrl()}/api/auth/session`, {
      headers: cookie ? { cookie } : {},
      cache: 'no-store',
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { authenticated?: boolean };
    return Boolean(data.authenticated);
  } catch {
    return false;
  }
}

export async function fetchPublicSettings(): Promise<SiteSettings> {
  try {
    const res = await fetch(`${getBackendUrl()}/api/public/settings`, { cache: 'no-store' });
    if (!res.ok) return { ...DEFAULT_SITE_SETTINGS };
    const data = (await res.json()) as Partial<SiteSettings>;
    return {
      email: data.email || DEFAULT_SITE_SETTINGS.email,
      instagramUrl: data.instagramUrl || DEFAULT_SITE_SETTINGS.instagramUrl,
      whatsappNumber: data.whatsappNumber || DEFAULT_SITE_SETTINGS.whatsappNumber,
    };
  } catch (err) {
    console.error('Gagal mengambil pengaturan dari backend:', err);
    return { ...DEFAULT_SITE_SETTINGS };
  }
}

export async function fetchAdminKarya(): Promise<KaryaRecord[]> {
  const cookie = await getCookieHeader();
  const res = await fetch(`${getBackendUrl()}/api/karya`, {
    headers: cookie ? { cookie } : {},
    cache: 'no-store',
  });
  if (!res.ok) return [];
  return (await res.json()) as KaryaRecord[];
}

export async function fetchAdminSettings(): Promise<SiteSettings> {
  const cookie = await getCookieHeader();
  try {
    const res = await fetch(`${getBackendUrl()}/api/settings`, {
      headers: cookie ? { cookie } : {},
      cache: 'no-store',
    });
    if (!res.ok) return { ...DEFAULT_SITE_SETTINGS };
    const data = (await res.json()) as Partial<SiteSettings>;
    return {
      email: data.email || DEFAULT_SITE_SETTINGS.email,
      instagramUrl: data.instagramUrl || DEFAULT_SITE_SETTINGS.instagramUrl,
      whatsappNumber: data.whatsappNumber || DEFAULT_SITE_SETTINGS.whatsappNumber,
    };
  } catch {
    return { ...DEFAULT_SITE_SETTINGS };
  }
}

export async function proxyToBackend(request: Request, targetPath: string): Promise<Response> {
  const url = new URL(request.url);
  const targetUrl = `${getBackendUrl()}${targetPath}${url.search}`;

  const headers = new Headers();
  const forwardNames = [
    'cookie',
    'content-type',
    'content-length',
    'x-gz-admin',
    'origin',
    'accept',
    'if-none-match',
    'if-modified-since',
  ];
  for (const name of forwardNames) {
    const val = request.headers.get(name);
    if (val) headers.set(name, val);
  }

  const incomingHost = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (incomingHost) headers.set('x-forwarded-host', incomingHost);
  const incomingProto =
    request.headers.get('x-forwarded-proto') || url.protocol.replace(':', '');
  headers.set('x-forwarded-proto', incomingProto);

  const method = request.method;
  const init: RequestInit & { duplex?: 'half' } = {
    method,
    headers,
    cache: 'no-store',
  };
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && request.body) {
    init.body = request.body;
    init.duplex = 'half';
  }

  const backendRes = await fetch(targetUrl, init);
  const outHeaders = new Headers();
  backendRes.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower === 'set-cookie' || lower === 'transfer-encoding' || lower === 'connection') return;
    outHeaders.set(key, value);
  });

  const setCookies =
    typeof backendRes.headers.getSetCookie === 'function'
      ? backendRes.headers.getSetCookie()
      : [];
  for (const cookie of setCookies) {
    outHeaders.append('set-cookie', cookie);
  }

  return new Response(backendRes.body, {
    status: backendRes.status,
    headers: outHeaders,
  });
}
