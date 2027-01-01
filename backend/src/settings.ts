import type { DatabaseSync } from 'node:sqlite';
import { getDatabase } from './db.ts';
import { FormError } from './karya.ts';
import type { SiteSettings } from './types.ts';

const SETTINGS_KEY = 'site-settings';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  email: 'halo@example.com',
  instagramUrl: 'https://instagram.com/',
  whatsappNumber: '089620331039',
};

const settingsCache = new WeakMap<DatabaseSync, SiteSettings>();

function normalizeInstagramUrl(raw: unknown): string {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) {
    throw new FormError('Tautan Instagram wajib diisi.');
  }
  if (value.length > 500) {
    throw new FormError('Tautan Instagram terlalu panjang.');
  }
  let parsed: URL | undefined;
  try {
    parsed = new URL(value);
  } catch {
    parsed = undefined;
  }
  if (!parsed || !['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new FormError('Masukkan tautan Instagram yang valid, misalnya https://instagram.com/username.');
  }
  return parsed.href;
}

function normalizeEmail(raw: unknown): string {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) {
    throw new FormError('Alamat email wajib diisi.');
  }
  if (value.length > 180 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    throw new FormError('Masukkan alamat email yang valid.');
  }
  return value;
}

function normalizeWhatsappNumber(raw: unknown): string {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) {
    return DEFAULT_SITE_SETTINGS.whatsappNumber;
  }
  const digits = value.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 15) {
    throw new FormError('Nomor WhatsApp harus berisi 9 hingga 15 angka.');
  }
  return value;
}

export function getSiteSettings(db: DatabaseSync = getDatabase()): SiteSettings {
  if (settingsCache.has(db)) {
    return settingsCache.get(db)!;
  }
  const row = db
    .prepare('SELECT value FROM settings WHERE name = ?')
    .get(SETTINGS_KEY) as { value: string } | undefined;

  let merged: SiteSettings = { ...DEFAULT_SITE_SETTINGS };
  if (row?.value) {
    try {
      const parsed = JSON.parse(row.value) as Partial<SiteSettings>;
      merged = {
        email: typeof parsed.email === 'string' && parsed.email.trim() ? parsed.email.trim() : DEFAULT_SITE_SETTINGS.email,
        instagramUrl:
          typeof parsed.instagramUrl === 'string' && parsed.instagramUrl.trim()
            ? parsed.instagramUrl.trim()
            : DEFAULT_SITE_SETTINGS.instagramUrl,
        whatsappNumber:
          typeof parsed.whatsappNumber === 'string' && parsed.whatsappNumber.trim()
            ? parsed.whatsappNumber.trim()
            : DEFAULT_SITE_SETTINGS.whatsappNumber,
      };
    } catch {
      merged = { ...DEFAULT_SITE_SETTINGS };
    }
  }

  settingsCache.set(db, merged);
  return merged;
}

export function saveSiteSettings(
  input: { email?: unknown; instagramUrl?: unknown; whatsappNumber?: unknown },
  db: DatabaseSync = getDatabase()
): SiteSettings {
  const next: SiteSettings = {
    email: normalizeEmail(input.email),
    instagramUrl: normalizeInstagramUrl(input.instagramUrl),
    whatsappNumber: normalizeWhatsappNumber(input.whatsappNumber),
  };

  db.prepare(
    'INSERT INTO settings (name, value) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET value = excluded.value'
  ).run(SETTINGS_KEY, JSON.stringify(next));

  settingsCache.set(db, next);
  return next;
}
