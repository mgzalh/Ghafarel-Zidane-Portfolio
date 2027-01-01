import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const BACKEND_DIR = path.resolve(import.meta.dirname, '..');
export const WORKSPACE_DIR = path.resolve(BACKEND_DIR, '..');

/** Parse isi berkas `.env` menjadi pasangan key-value tanpa mengeksekusi shell. */
export function parseEnvContent(content: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const normalized = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
    const eq = normalized.indexOf('=');
    if (eq <= 0) continue;
    const key = normalized.slice(0, eq).trim();
    if (!key) continue;
    let val = normalized.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

export interface LoadEnvOptions {
  backendDir?: string;
  workspaceDir?: string;
  targetEnv?: Record<string, string | undefined>;
}

/**
 * Muat variabel lingkungan dari `.env` dan `.env.local` pada root workspace
 * maupun folder `backend/` tanpa menimpa variabel yang sudah diatur proses.
 */
export function loadBackendEnv(options: LoadEnvOptions = {}): void {
  const backendDir = options.backendDir ?? BACKEND_DIR;
  const workspaceDir = options.workspaceDir ?? path.resolve(backendDir, '..');
  const targetEnv = options.targetEnv ?? process.env;

  const presetKeys = new Set(
    Object.keys(targetEnv).filter((key) => targetEnv[key] !== undefined)
  );

  const candidates = [
    path.join(workspaceDir, '.env'),
    path.join(backendDir, '.env'),
    path.join(workspaceDir, '.env.local'),
    path.join(backendDir, '.env.local'),
  ];

  const seenPaths = new Set<string>();
  for (const filePath of candidates) {
    const resolved = path.resolve(filePath);
    if (seenPaths.has(resolved) || !existsSync(resolved)) continue;
    seenPaths.add(resolved);

    const parsed = parseEnvContent(readFileSync(resolved, 'utf8'));
    for (const [key, value] of Object.entries(parsed)) {
      if (!presetKeys.has(key)) {
        targetEnv[key] = value;
      }
    }
  }
}
