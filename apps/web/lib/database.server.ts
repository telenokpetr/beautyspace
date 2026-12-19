import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
let database: DatabaseSync | undefined;
export function db() {
  if (!database) {
    const directory = path.resolve(/* turbopackIgnore: true */ process.env.BEAUTYSPACE_DATA_DIR || path.join(process.cwd(), '.data'));
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    database = new DatabaseSync(path.join(directory, 'club.sqlite'));
    database.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, name TEXT NOT NULL, contact TEXT NOT NULL, source TEXT NOT NULL, status TEXT NOT NULL, role TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS attempts (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);`);
  }
  return database;
}
export function takeAttempt(key: string, limit: number, windowMs = 60000) {
  const now = Date.now();
  db().prepare('DELETE FROM attempts WHERE expires <= ?').run(now);
  const result = db().prepare(`INSERT INTO attempts VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 WHERE count < ? RETURNING count`).get(key, now + windowMs, limit);
  return !!result;
}
export function requestSource(request: Request) {
  // The ingress overwrites this header. The app port must remain private.
  return request.headers.get('x-real-ip') || 'direct';
}
