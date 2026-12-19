import os from 'node:os';
import { readFile } from 'node:fs/promises';
import { isAdmin, sameOrigin } from '../../../../lib/auth.server';
import { readJson } from '../../../../lib/request.server';
import { listLogFiles, logDirectory, readRecentLogs } from '../../../../lib/logger.server';
import { getProfilePath, getProfilerStatus, profilesDirectory, startCpuProfile, takeHeapSnapshot } from '../../../../lib/profiler.server';

function megabytes(value: number) { return Math.round(value / 1024 / 1024 * 10) / 10; }

export async function GET(request: Request) {
  if (!await isAdmin()) return Response.json({ error: 'Требуется вход' }, { status: 401 });
  const url = new URL(request.url);
  const download = url.searchParams.get('download');
  if (download) {
    const file = getProfilePath(download);
    if (!file) return Response.json({ error: 'Файл не найден' }, { status: 404 });
    try {
      const data = await readFile(file);
      const type = download.endsWith('.cpuprofile') ? 'application/json' : 'application/octet-stream';
      return new Response(new Uint8Array(data), { headers: { 'Content-Type': type, 'Content-Disposition': `attachment; filename="${download}"`, 'Cache-Control': 'no-store' } });
    } catch { return Response.json({ error: 'Файл не найден' }, { status: 404 }); }
  }
  const requestedLines = Number(url.searchParams.get('lines') || 80);
  const lines = Number.isFinite(requestedLines) ? Math.min(500, Math.max(10, Math.floor(requestedLines))) : 80;
  const memory = process.memoryUsage();
  const logs = readRecentLogs(lines);
  return Response.json({
    now: new Date().toISOString(),
    runtime: {
      node: process.version, pid: process.pid, uptimeSec: Math.round(process.uptime()),
      rssMb: megabytes(memory.rss), heapUsedMb: megabytes(memory.heapUsed), heapTotalMb: megabytes(memory.heapTotal), externalMb: megabytes(memory.external),
      loadavg: os.loadavg(), totalMemoryMb: megabytes(os.totalmem()), freeMemoryMb: megabytes(os.freemem()), cpus: os.cpus().length,
    },
    logs: { directory: logDirectory, files: listLogFiles(), recent: logs },
    profiler: { ...getProfilerStatus(), directory: profilesDirectory },
  }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  if (!await isAdmin()) return Response.json({ error: 'Требуется вход' }, { status: 401 });
  if (!sameOrigin(request)) return Response.json({ error: 'Недопустимый источник' }, { status: 403 });
  let value;
  try { value = await readJson(request, 2048); } catch { return Response.json({ error: 'Некорректный запрос' }, { status: 400 }); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return Response.json({ error: 'Некорректный запрос' }, { status: 400 });
  const input = value as { action?: unknown; seconds?: unknown };
  if (input.action === 'cpu') {
    const seconds = input.seconds === undefined ? 30 : Number(input.seconds);
    if (!Number.isInteger(seconds) || seconds < 5 || seconds > 120) return Response.json({ error: 'Длительность: от 5 до 120 секунд' }, { status: 400 });
    try { return Response.json({ ok: true, job: await startCpuProfile(seconds) }, { status: 202 }); }
    catch (error) {
      const message = error instanceof Error ? error.message : 'Не удалось запустить профилировщик';
      return Response.json({ error: message }, { status: message.includes('уже запущен') ? 409 : 500 });
    }
  }
  if (input.action === 'heap') {
    try {
      const job = await takeHeapSnapshot();
      return Response.json({ ok: job.status === 'done', job }, { status: job.status === 'done' ? 201 : 500 });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Не удалось снять heap snapshot';
      return Response.json({ error: message }, { status: message.includes('уже запущен') ? 409 : 500 });
    }
  }
  return Response.json({ error: 'Неизвестное действие' }, { status: 400 });
}
