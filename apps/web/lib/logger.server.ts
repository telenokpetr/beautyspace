import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync } from 'node:fs';
import { AsyncLocalStorage } from 'node:async_hooks';
import path from 'node:path';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
const levels: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const configured = (process.env.BEAUTYSPACE_LOG_LEVEL || 'info').toLowerCase();
const threshold = levels[configured as LogLevel] ?? levels.info;
const keepDays = Number(process.env.BEAUTYSPACE_LOG_RETENTION_DAYS) || 14;
export const dataDirectory = path.resolve(/* turbopackIgnore: true */ process.env.BEAUTYSPACE_DATA_DIR || path.join(process.cwd(), '.data'));
export const logDirectory = path.join(dataDirectory, 'logs');
const context = new AsyncLocalStorage<{ requestId?: string }>();
let prepared = false;
let currentDay = '';
let prunedDay = '';

export function withRequestId<T>(requestId: string, callback: () => T): T {
  return context.run({ requestId }, callback);
}

function dayOf(date: Date) { return date.toISOString().slice(0, 10); }

function prepare(date: Date) {
  if (!prepared) { mkdirSync(logDirectory, { recursive: true, mode: 0o750 }); prepared = true; }
  currentDay = dayOf(date);
  if (prunedDay === currentDay) return;
  prunedDay = currentDay;
  try {
    for (const name of readdirSync(logDirectory)) {
      const match = /^app-(\d{4}-\d{2}-\d{2})\.jsonl$/.exec(name);
      if (!match) continue;
      const ageDays = (date.getTime() - new Date(match[1] + 'T00:00:00Z').getTime()) / 86400000;
      if (ageDays > keepDays) unlinkSync(path.join(logDirectory, name));
    }
  } catch { /* a log directory problem must never break a request */ }
}

export function logEvent(level: LogLevel, event: string, fields: Record<string, unknown> = {}) {
  if (levels[level] < threshold) return;
  const now = new Date();
  const entry: Record<string, unknown> = { ts: now.toISOString(), level, event, ...fields };
  const requestId = context.getStore()?.requestId;
  if (requestId) entry.requestId = requestId;
  let line: string;
  try { line = JSON.stringify(entry); } catch { line = JSON.stringify({ ts: now.toISOString(), level, event: 'log.serialization_failed' }); }
  try {
    prepare(now);
    appendFileSync(path.join(logDirectory, `app-${currentDay}.jsonl`), line + '\n', { encoding: 'utf8', mode: 0o640 });
  } catch (error) { console.error('beautyspace logger write failed', error); }
  if (level === 'error' || level === 'warn') console.error(line); else console.log(line);
}

export function listLogFiles() {
  mkdirSync(logDirectory, { recursive: true, mode: 0o750 });
  try {
    return readdirSync(logDirectory)
      .filter(name => /^(app-\d{4}-\d{2}-\d{2}\.jsonl|caddy-access\.log)$/.test(name))
      .map(name => { const stat = statSync(path.join(logDirectory, name)); return { name, bytes: stat.size, modified: stat.mtime.toISOString() }; })
      .sort((a, b) => b.name.localeCompare(a.name));
  } catch { return []; }
}

export function readRecentLogs(lines = 100) {
  mkdirSync(logDirectory, { recursive: true, mode: 0o750 });
  const latest = listLogFiles().find(file => file.name.startsWith('app-'))?.name;
  if (!latest) return { file: null, lines: [] as string[] };
  try {
    const content = readFileSync(path.join(logDirectory, latest), 'utf8');
    return { file: latest, lines: content.split('\n').filter(Boolean).slice(-Math.max(1, Math.min(500, lines))) };
  } catch { return { file: latest, lines: [] as string[] }; }
}

export function logDirectoryExists() { return existsSync(logDirectory); }
