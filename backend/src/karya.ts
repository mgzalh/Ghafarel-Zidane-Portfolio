import crypto from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { getDatabase, getSeedProjects, type ProjectRow } from './db.ts';
import { WORKSPACE_DIR } from './env.ts';
import { collectProjectTranslatableTexts, translateTexts } from './translate.ts';
import type { KaryaData, KaryaRecord } from './types.ts';

export class FormError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

const publicCache = new WeakMap<DatabaseSync, KaryaRecord[]>();
const ALLOWED_IKON = new Set([
  '',
  'auto',
  'balai',
  'pendopo',
  'masjid',
  'kartu',
  'toko',
  'buku',
  'kopi',
  'kamera',
  'musik',
  'grafik',
  'globe',
  'roket',
  'perisai',
  'daun',
  'kode',
]);

export function getUploadsDir(): string {
  const configured = process.env.UPLOADS_DIR?.trim();
  return configured ? path.resolve(configured) : path.resolve(WORKSPACE_DIR, '.local', 'uploads');
}

function toRecord(row: ProjectRow): KaryaRecord {
  const seed = getSeedProjects();
  const originalBook = seed.find((_, index) => row.id === `web-${index + 1}`);
  const parsed = JSON.parse(row.data) as KaryaData;
  return {
    ...parsed,
    ikon: parsed.ikon || '',
    warna: parsed.warna || originalBook?.warna || '#a74a26',
    id: row.id,
    revision: row.revision,
    visible: Boolean(row.visible),
    gambar: row.cover ? `/media/${row.id}/${row.cover}` : '',
  };
}

export function listProjects(includeDrafts = false, db: DatabaseSync = getDatabase()): KaryaRecord[] {
  if (!includeDrafts && publicCache.has(db)) {
    return publicCache.get(db)!;
  }
  const sql = `SELECT id, revision, visible, cover, data FROM projects ${
    includeDrafts ? '' : 'WHERE visible = 1 '
  }ORDER BY position DESC, id DESC`;
  const rows = db.prepare(sql).all() as unknown as ProjectRow[];
  const records = rows.map(toRecord);
  if (!includeDrafts) {
    publicCache.set(db, records);
  }
  return records;
}

function cleanFormData(form: FormData, old?: KaryaRecord | null): KaryaData {
  const field = (name: string, limit: number, required = false): string => {
    const raw = form.get(name);
    const value = typeof raw === 'string' ? raw.trim() : '';
    if (required && !value) {
      throw new FormError('Nama dan deskripsi perlu diisi.');
    }
    if (value.length > limit) {
      throw new FormError(`Isian ${name} terlalu panjang.`);
    }
    return value;
  };

  const nama = field('nama', 100, true);
  const tahun = field('tahun', 4);
  if (tahun && !/^\d{4}$/.test(tahun)) {
    throw new FormError('Isi tahun dengan empat angka.');
  }

  let url = field('url', 1500);
  if (url) {
    let parsed: URL | undefined;
    try {
      parsed = new URL(url);
    } catch {
      parsed = undefined;
    }
    if (!parsed || !['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) {
      throw new FormError('Masukkan tautan web lengkap, misalnya https://contoh.com.');
    }
    url = parsed.href;
  }

  const teknologi = [
    ...new Set(
      field('teknologi', 240)
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
    ),
  ];
  if (teknologi.length > 12) {
    throw new FormError('Gunakan maksimal 12 teknologi.');
  }

  const contoh = Boolean(old?.contoh) && form.get('contoh') === '1';
  const peran = field('peran', 80) || 'Web Developer';
  const ikon = form.has('ikon') ? field('ikon', 32).toLowerCase() : old?.ikon || '';
  if (!ALLOWED_IKON.has(ikon)) {
    throw new FormError('Pilih ikon buku yang valid.');
  }
  const warna = form.has('warna') ? field('warna', 7).toLowerCase() : old?.warna || '#a74a26';
  if (!/^#[0-9a-f]{6}$/.test(warna)) {
    throw new FormError('Pilih warna buku yang valid.');
  }

  return {
    nama,
    tahun,
    url,
    warna,
    ikon,
    deskripsi: field('deskripsi', 1200, true),
    judul: field('judul', 150) || nama,
    kategori: field('kategori', 60) || 'Website',
    peran,
    teknologi,
    contoh,
    catat: form.get('catat') === '1',
    kontribusi: field('kontribusi', 480),
    hasil: field('hasil', 80) || 'Rilis',
    keterangan: field('keterangan', 120),
    periode: contoh && old?.tahun === tahun ? old.periode : tahun,
    peranLama: contoh && old?.peran === peran ? old.peranLama : '',
  };
}

function writeUpload(filename: string, bytes: Uint8Array): void {
  const dir = getUploadsDir();
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, path.basename(filename)), bytes);
}

function removeUpload(filename: string): void {
  if (!filename) return;
  const target = path.join(getUploadsDir(), path.basename(filename));
  try {
    if (existsSync(target)) unlinkSync(target);
  } catch {
    // Abaikan kegagalan hapus file agar operasi database tetap konsisten.
  }
}

export function readUpload(filename: string): Buffer | null {
  const safe = path.basename(filename);
  if (!/^[a-f0-9-]+\.webp$/.test(safe)) return null;
  const target = path.join(getUploadsDir(), safe);
  if (!existsSync(target)) return null;
  return readFileSync(target);
}

const conflictError = () =>
  new FormError('Data sudah berubah. Muat ulang sebelum menyunting lagi.', 409);

export async function saveProject(
  form: FormData,
  id?: string,
  db: DatabaseSync = getDatabase()
): Promise<{ id: string; visible: boolean; status: number }> {
  const row = id
    ? (db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as unknown as ProjectRow | undefined)
    : undefined;

  if (id && !row) {
    throw new FormError('Proyek tidak ditemukan.', 404);
  }
  if (row && row.revision !== Number(form.get('revision'))) {
    throw conflictError();
  }

  const previousCover = row?.cover || '';
  const data = cleanFormData(form, row ? toRecord(row) : null);
  const visible = form.get('visible') === '1' ? 1 : 0;
  let cover = form.get('hapusGambar') === '1' ? '' : previousCover;
  let freshCover = '';

  const file = form.get('file');
  if (file && typeof file !== 'string' && file.size > 0) {
    if (file.size > 2_200_000) {
      throw new FormError('Gambar terlalu besar. Pilih gambar yang lebih kecil.', 413);
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const prefix = new TextDecoder('latin1').decode(bytes.subarray(0, 16));
    if (!prefix.startsWith('RIFF') || !prefix.slice(8).startsWith('WEBPVP8')) {
      throw new FormError('Format gambar tidak terbaca.');
    }
    cover = freshCover = `${crypto.randomUUID()}.webp`;
    writeUpload(cover, bytes);
  }

  const actualId = id || crypto.randomUUID();
  const result = row
    ? db
        .prepare(
          'UPDATE projects SET visible = ?, cover = ?, data = ?, revision = revision + 1 WHERE id = ? AND revision = ?'
        )
        .run(visible, cover, JSON.stringify(data), id!, row.revision)
    : db
        .prepare('INSERT INTO projects (id, position, visible, cover, data) VALUES (?, ?, ?, ?, ?)')
        .run(actualId, Date.now(), visible, cover, JSON.stringify(data));

  if (!result.changes) {
    removeUpload(freshCover);
    throw conflictError();
  }
  if (previousCover && previousCover !== cover) {
    removeUpload(previousCover);
  }

  publicCache.delete(db);
  const toPrewarm = collectProjectTranslatableTexts(data);
  if (toPrewarm.length) {
    void translateTexts(toPrewarm, 'en', db).catch(() => {});
  }
  return { id: actualId, visible: Boolean(visible), status: row ? 200 : 201 };
}

export function deleteProject(
  id: string,
  form: FormData,
  db: DatabaseSync = getDatabase()
): void {
  const row = db
    .prepare('SELECT * FROM projects WHERE id = ?')
    .get(id) as unknown as ProjectRow | undefined;

  if (!row) {
    throw new FormError('Proyek tidak ditemukan.', 404);
  }
  if (row.revision !== Number(form.get('revision'))) {
    throw conflictError();
  }

  const deleted = db
    .prepare('DELETE FROM projects WHERE id = ? AND revision = ?')
    .run(id, row.revision);

  if (!deleted.changes) {
    throw conflictError();
  }
  removeUpload(row.cover);
  publicCache.delete(db);
}

export function getCoverVisibility(
  projectId: string,
  coverName: string,
  db: DatabaseSync = getDatabase()
): { exists: boolean; visible: boolean } {
  const row = db
    .prepare('SELECT visible FROM projects WHERE id = ? AND cover = ?')
    .get(projectId, coverName) as { visible: number } | undefined;
  if (!row) return { exists: false, visible: false };
  return { exists: true, visible: Boolean(row.visible) };
}
