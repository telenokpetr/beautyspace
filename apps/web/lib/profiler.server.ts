import { Session } from 'node:inspector';
import { randomUUID } from 'node:crypto';
import { closeSync, mkdirSync, openSync, readdirSync, statSync, unlinkSync, writeFileSync, writeSync } from 'node:fs';
import path from 'node:path';
import { dataDirectory, logEvent } from './logger.server';

export type ProfileJob = {
  id: string;
  kind: 'cpu' | 'heap';
  status: 'running' | 'done' | 'failed';
  startedAt: number;
  endedAt?: number;
  seconds?: number;
  file?: string;
  bytes?: number;
  error?: string;
};

type ProfilerState = { job: ProfileJob | null; session: Session | null; timer: ReturnType<typeof setTimeout> | null };
const holder = globalThis as typeof globalThis & { __beautySpaceProfiler?: ProfilerState };
const state: ProfilerState = holder.__beautySpaceProfiler ?? (holder.__beautySpaceProfiler = { job: null, session: null, timer: null });
export const profilesDirectory = path.join(dataDirectory, 'profiles');

function post(session: Session, method: string, params?: Record<string, unknown>): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => session.post(method, params || {}, (error, result) => error ? reject(error) : resolve((result || {}) as Record<string, unknown>)));
}
function stamp() { return new Date().toISOString().replace(/[-:.]/g, '').slice(0, 16); }
function messageOf(error: unknown) { return error instanceof Error ? error.message : String(error); }

export async function startCpuProfile(seconds: number): Promise<ProfileJob> {
  if (!Number.isInteger(seconds) || seconds < 5 || seconds > 120) throw new Error('Длительность CPU-профиля: от 5 до 120 секунд');
  if (state.job?.status === 'running') throw new Error('Профилировщик уже запущен');
  mkdirSync(profilesDirectory, { recursive: true, mode: 0o750 });
  const session = new Session();
  session.connect();
  const job: ProfileJob = { id: randomUUID(), kind: 'cpu', status: 'running', startedAt: Date.now(), seconds };
  state.job = job; state.session = session;
  try {
    await post(session, 'Profiler.enable');
    await post(session, 'Profiler.start');
  } catch (error) {
    state.job = null; state.session = null; session.disconnect();
    throw error;
  }
  state.timer = setTimeout(() => { void finishCpuProfile(); }, seconds * 1000);
  state.timer.unref?.();
  logEvent('info', 'profile.cpu.start', { id: job.id, seconds });
  return job;
}

async function finishCpuProfile() {
  const session = state.session;
  const job = state.job;
  if (!session || !job || job.kind !== 'cpu' || job.status !== 'running') return;
  try {
    const result = await post(session, 'Profiler.stop');
    try { await post(session, 'Profiler.disable'); } catch { /* best effort */ }
    session.disconnect();
    if (!result.profile) throw new Error('CPU-профиль пуст');
    const file = `cpu-${stamp()}-${job.id.slice(0, 8)}.cpuprofile`;
    const body = JSON.stringify(result.profile);
    writeFileSync(path.join(profilesDirectory, file), body, { mode: 0o640 });
    job.status = 'done'; job.endedAt = Date.now(); job.file = file; job.bytes = Buffer.byteLength(body);
    logEvent('info', 'profile.cpu.done', { id: job.id, file, bytes: job.bytes, seconds: job.seconds });
  } catch (error) {
    job.status = 'failed'; job.endedAt = Date.now(); job.error = messageOf(error);
    logEvent('error', 'profile.cpu.error', { id: job.id, error: job.error });
    try { session.disconnect(); } catch { /* already disconnected */ }
  } finally {
    state.session = null; state.timer = null;
  }
}

export async function takeHeapSnapshot(): Promise<ProfileJob> {
  if (state.job?.status === 'running') throw new Error('Профилировщик уже запущен');
  mkdirSync(profilesDirectory, { recursive: true, mode: 0o750 });
  const session = new Session();
  session.connect();
  const job: ProfileJob = { id: randomUUID(), kind: 'heap', status: 'running', startedAt: Date.now() };
  state.job = job; state.session = session;
  const file = `heap-${stamp()}-${job.id.slice(0, 8)}.heapsnapshot`;
  let fd: number | null = null;
  let bytes = 0;
  try {
    fd = openSync(path.join(profilesDirectory, file), 'w', 0o640);
    session.on('HeapProfiler.addHeapSnapshotChunk', message => {
      const chunk = message.params.chunk;
      writeSync(fd!, chunk);
      bytes += Buffer.byteLength(chunk);
    });
    await post(session, 'HeapProfiler.enable');
    await post(session, 'HeapProfiler.takeHeapSnapshot', { reportProgress: false });
    closeSync(fd); fd = null;
    session.disconnect(); state.session = null;
    job.status = 'done'; job.endedAt = Date.now(); job.file = file; job.bytes = bytes;
    logEvent('info', 'profile.heap.done', { id: job.id, file, bytes });
  } catch (error) {
    if (fd !== null) { try { closeSync(fd); } catch { /* ignore */ } }
    try { session.disconnect(); } catch { /* ignore */ }
    state.session = null;
    job.status = 'failed'; job.endedAt = Date.now(); job.error = messageOf(error);
    logEvent('error', 'profile.heap.error', { id: job.id, error: job.error });
    try { unlinkSync(path.join(profilesDirectory, file)); } catch { /* partial or absent */ }
  }
  return job;
}

export function listProfiles() {
  mkdirSync(profilesDirectory, { recursive: true, mode: 0o750 });
  try {
    return readdirSync(profilesDirectory)
      .filter(name => /^(cpu|heap)-[0-9T]+-[a-f0-9]{8}\.(cpuprofile|heapsnapshot)$/.test(name))
      .map(name => { const stat = statSync(path.join(profilesDirectory, name)); return { name, kind: name.startsWith('cpu-') ? 'cpu' : 'heap', bytes: stat.size, modified: stat.mtime.toISOString() }; })
      .sort((a, b) => b.modified.localeCompare(a.modified));
  } catch { return []; }
}

export function getProfilePath(name: string): string | null {
  if (!/^(cpu|heap)-[0-9T]+-[a-f0-9]{8}\.(cpuprofile|heapsnapshot)$/.test(name)) return null;
  return path.join(profilesDirectory, name);
}

export function getProfilerStatus() {
  return { job: state.job, profiles: listProfiles() };
}
