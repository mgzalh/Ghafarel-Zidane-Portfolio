import crypto from 'node:crypto';

export const SESSION_COOKIE_NAME = 'gz_admin';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export class AuthConfigError extends Error {
  status = 500;
}

function getConfiguredPassword(): string {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) {
    throw new AuthConfigError('ADMIN_PASSWORD belum diatur pada konfigurasi server.');
  }
  return password;
}

function getSessionSecret(): string {
  const configured = process.env.ADMIN_SESSION_SECRET;
  if (configured && configured.length >= 16) return configured;
  const password = getConfiguredPassword();
  return crypto.createHash('sha256').update(`gz-session:${password}`).digest('hex');
}

function sha256(value: string): Buffer {
  return crypto.createHash('sha256').update(value).digest();
}

export function verifyPassword(input: string): boolean {
  const expected = getConfiguredPassword();
  return crypto.timingSafeEqual(sha256(input), sha256(expected));
}

export function createSessionToken(now = Date.now()): string {
  const expiresAt = String(now + SESSION_TTL_MS);
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(expiresAt)
    .digest('hex');
  return `${expiresAt}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null, now = Date.now()): boolean {
  if (!token) return false;
  const dot = token.indexOf('.');
  if (dot <= 0) return false;

  const expiresAt = token.slice(0, dot);
  const providedSig = token.slice(dot + 1);
  if (!/^\d+$/.test(expiresAt) || !/^[0-9a-f]{64}$/i.test(providedSig)) {
    return false;
  }
  if (Number(expiresAt) <= now) return false;

  let expectedSig: string;
  try {
    expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(expiresAt)
      .digest('hex');
  } catch {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(providedSig.toLowerCase(), 'utf8'),
    Buffer.from(expectedSig, 'utf8')
  );
}

export function parseCookie(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return undefined;
}

export function isAdminRequest(request: Request): boolean {
  const token = parseCookie(request.headers.get('cookie'), SESSION_COOKIE_NAME);
  return verifySessionToken(token);
}

export function isTrustedAdminOrigin(request: Request): boolean {
  if (request.headers.get('x-gz-admin') !== '1') return false;
  const originHeader = request.headers.get('origin');
  if (!originHeader) return false;

  const urlOrigin = new URL(request.url).origin;
  if (originHeader === urlOrigin) return true;

  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const proto =
    request.headers.get('x-forwarded-proto') || new URL(request.url).protocol.replace(':', '');
  if (host && originHeader === `${proto}://${host}`) return true;

  const allowedOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return allowedOrigins.includes(originHeader);
}

export function buildSessionCookie(token: string, request: Request, maxAgeSeconds: number): string {
  const proto =
    request.headers.get('x-forwarded-proto') || new URL(request.url).protocol.replace(':', '');
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (process.env.NODE_ENV === 'production' && proto === 'https') {
    parts.push('Secure');
  }
  return parts.join('; ');
}
