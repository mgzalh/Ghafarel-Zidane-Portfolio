import type { DatabaseSync } from 'node:sqlite';
import { getDatabase } from './db.ts';
import type { KaryaData } from './types.ts';

export type TranslateTargetLang = 'en';
export type TextTranslator = (text: string, targetLang: TranslateTargetLang) => Promise<string | null>;

const MAX_BATCH_TEXTS = 50;
const MAX_TEXT_LENGTH = 2000;
const REQUEST_TIMEOUT_MS = 4500;
const CONCURRENCY = 4;

const memoryCache = new WeakMap<DatabaseSync, Map<string, string>>();
const inFlight = new Map<string, Promise<string | null>>();

function getDbCache(db: DatabaseSync): Map<string, string> {
  let map = memoryCache.get(db);
  if (!map) {
    map = new Map<string, string>();
    memoryCache.set(db, map);
  }
  return map;
}

function shouldTranslateText(text: string): boolean {
  if (!text || text.length > MAX_TEXT_LENGTH) return false;
  if (/^https?:\/\//i.test(text)) return false;
  return /[a-zA-Z\u00C0-\u024F]/.test(text);
}

/** Terjemahkan satu teks via endpoint publik tanpa kunci API; kembalikan null jika gagal. */
export async function fetchGoogleTranslation(
  text: string,
  targetLang: TranslateTargetLang
): Promise<string | null> {
  const url =
    `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}` +
    `&dt=t&q=${encodeURIComponent(text)}`;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
    const translated = (data[0] as unknown[])
      .map((chunk) => (Array.isArray(chunk) && typeof chunk[0] === 'string' ? chunk[0] : ''))
      .join('')
      .trim();
    return translated || null;
  } catch {
    return null;
  }
}

/**
 * Terjemahkan daftar teks ke bahasa target dengan cache memori + SQLite.
 * Teks yang gagal diterjemahkan tidak disimpan agar bisa dicoba ulang nanti.
 */
export async function translateTexts(
  rawTexts: string[],
  targetLang: TranslateTargetLang = 'en',
  db: DatabaseSync = getDatabase(),
  translator: TextTranslator = fetchGoogleTranslation
): Promise<Record<string, string>> {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of rawTexts) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!shouldTranslateText(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    unique.push(trimmed);
    if (unique.length >= MAX_BATCH_TEXTS) break;
  }

  const out: Record<string, string> = {};
  if (!unique.length) return out;

  const mem = getDbCache(db);
  const missingFromMem: string[] = [];
  for (const text of unique) {
    const key = `${targetLang}:${text}`;
    const hit = mem.get(key);
    if (hit !== undefined) {
      out[text] = hit;
    } else {
      missingFromMem.push(text);
    }
  }

  if (!missingFromMem.length) return out;

  const placeholders = missingFromMem.map(() => '?').join(',');
  const rows = db
    .prepare(
      `SELECT source_text, translated_text FROM translations WHERE target_lang = ? AND source_text IN (${placeholders})`
    )
    .all(targetLang, ...missingFromMem) as Array<{ source_text: string; translated_text: string }>;

  const dbHits = new Set<string>();
  for (const row of rows) {
    mem.set(`${targetLang}:${row.source_text}`, row.translated_text);
    out[row.source_text] = row.translated_text;
    dbHits.add(row.source_text);
  }

  const toFetch = missingFromMem.filter((t) => !dbHits.has(t));
  if (!toFetch.length) return out;

  const upsert = db.prepare(
    'INSERT INTO translations (source_text, target_lang, translated_text) VALUES (?, ?, ?) ON CONFLICT(source_text, target_lang) DO UPDATE SET translated_text = excluded.translated_text'
  );

  let cursor = 0;
  const workerCount = Math.min(CONCURRENCY, toFetch.length);
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (cursor < toFetch.length) {
        const text = toFetch[cursor++];
        const flightKey = `${targetLang}:${text}`;
        let pending = inFlight.get(flightKey);
        if (!pending) {
          pending = translator(text, targetLang).finally(() => {
            inFlight.delete(flightKey);
          });
          inFlight.set(flightKey, pending);
        }
        const translated = await pending;
        if (translated) {
          mem.set(flightKey, translated);
          try {
            upsert.run(text, targetLang, translated);
          } catch {
            // Abaikan jika database sudah ditutup saat teardown.
          }
          out[text] = translated;
        }
      }
    })
  );

  return out;
}

/** Ambil daftar teks deskriptif proyek untuk pra-terjemahan di latar belakang. */
export function collectProjectTranslatableTexts(data: KaryaData): string[] {
  return [
    data.kategori,
    data.deskripsi,
    data.peran,
    data.peranLama || '',
    data.kontribusi,
    data.hasil,
    data.keterangan,
  ].filter(Boolean);
}
