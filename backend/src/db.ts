import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { BACKEND_DIR, WORKSPACE_DIR } from './env.ts';
import type { KaryaData } from './types.ts';

export interface ProjectRow {
  id: string;
  position: number;
  revision: number;
  visible: number;
  cover: string;
  data: string;
}

const dbCache = new Map<string, DatabaseSync>();
let seedCache: KaryaData[] | null = null;

export function getSeedProjects(): KaryaData[] {
  if (!seedCache) {
    const seedPath = path.join(BACKEND_DIR, 'seed.json');
    seedCache = JSON.parse(readFileSync(seedPath, 'utf8')) as KaryaData[];
  }
  return seedCache;
}

export function getDatabasePath(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  if (configured) return configured;
  return path.resolve(WORKSPACE_DIR, '.local', 'portfolio.sqlite');
}

export function getDatabase(customPath?: string): DatabaseSync {
  const dbPath = customPath ?? getDatabasePath();
  if (dbPath !== ':memory:' && dbCache.has(dbPath)) {
    return dbCache.get(dbPath)!;
  }

  if (dbPath !== ':memory:') {
    mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
  }
  runMigrations(db);
  initializeSeed(db);

  if (dbPath !== ':memory:') {
    dbCache.set(dbPath, db);
  }
  return db;
}

export function closeDatabase(customPath?: string): void {
  const target = customPath ?? getDatabasePath();
  const existing = dbCache.get(target);
  if (existing) {
    existing.close();
    dbCache.delete(target);
  }
}

function runMigrations(db: DatabaseSync): void {
  const drizzleDir = path.join(BACKEND_DIR, 'drizzle');
  const migrations = readdirSync(drizzleDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  db.exec('CREATE TABLE IF NOT EXISTS local_migrations(id TEXT PRIMARY KEY)');

  const hasMigration = db.prepare('SELECT id FROM local_migrations WHERE id = ?');
  const markMigration = db.prepare('INSERT INTO local_migrations VALUES (?)');

  for (const name of migrations) {
    if (hasMigration.get(name)) continue;
    db.exec('BEGIN');
    try {
      db.exec(readFileSync(path.join(drizzleDir, name), 'utf8'));
      markMigration.run(name);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
}

export function initializeSeed(db: DatabaseSync): void {
  const done = db.prepare("SELECT value FROM settings WHERE name = 'web-v2'").get();
  if (done) return;

  const seed = getSeedProjects();
  db.exec('BEGIN');
  try {
    db.prepare(
      "DELETE FROM projects WHERE id IN ('contoh-1','contoh-2','contoh-3','contoh-4') AND revision = 1 AND cover = '' AND json_extract(data,'$.contoh') = 1 AND NOT EXISTS (SELECT 1 FROM settings WHERE name = 'web-v2')"
    ).run();

    const insertProject = db.prepare(
      "INSERT OR IGNORE INTO projects (id, position, visible, data) SELECT ?, ?, 1, ? WHERE NOT EXISTS (SELECT 1 FROM settings WHERE name = 'web-v2')"
    );
    seed.forEach((item, index) => {
      insertProject.run(`web-${index + 1}`, -index, JSON.stringify(item));
    });

    db.prepare("INSERT OR IGNORE INTO settings (name, value) VALUES ('web-v2', 'ok')").run();
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
