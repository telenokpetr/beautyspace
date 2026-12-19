'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { siteUrl } from '../../../lib/urls';
import styles from './diagnostics.module.css';

type ProfileJob = { id: string; kind: 'cpu' | 'heap'; status: 'running' | 'done' | 'failed'; startedAt: number; endedAt?: number; seconds?: number; file?: string; bytes?: number; error?: string };
type Diagnostics = {
  now: string;
  runtime: { node: string; pid: number; uptimeSec: number; rssMb: number; heapUsedMb: number; heapTotalMb: number; externalMb: number; loadavg: number[]; totalMemoryMb: number; freeMemoryMb: number; cpus: number };
  logs: { directory: string; files: { name: string; bytes: number; modified: string }[]; recent: { file: string | null; lines: string[] } };
  profiler: { job: ProfileJob | null; directory: string; profiles: { name: string; kind: 'cpu' | 'heap'; bytes: number; modified: string }[] };
};

function kb(bytes: number) { return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} МБ` : `${Math.max(1, Math.round(bytes / 1024))} КБ`; }
function uptime(seconds: number) { const h = Math.floor(seconds / 3600), m = Math.floor(seconds % 3600 / 60); return `${h} ч ${m} мин`; }
function when(ms: number) { return new Date(ms).toLocaleTimeString('ru-RU'); }

export default function DiagnosticsPage() {
  const [data, setData] = useState<Diagnostics | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/diagnostics', { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setData(await response.json()); setError('');
    } catch { setError('Не удалось загрузить диагностику. Проверь вход в кабинет.'); }
  }, []);

  useEffect(() => { void load(); const timer = setInterval(() => void load(), 3000); return () => clearInterval(timer); }, [load]);

  async function run(action: 'cpu' | 'heap') {
    if (busy) return;
    setBusy(action); setMessage(action === 'cpu' ? 'CPU-профилировщик запущен на 30 секунд…' : 'Снимаем heap snapshot…');
    try {
      const response = await fetch('/api/admin/diagnostics', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, seconds: 30 }) });
      const value = await response.json();
      if (!response.ok) throw new Error(value.error || 'Не удалось запустить');
      setMessage(action === 'cpu' ? 'CPU-профиль пишется 30 секунд. Обнови через полминуты.' : 'Heap snapshot сохранён.');
      await load();
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Не удалось запустить'); }
    finally { setBusy(''); }
  }
  async function logout() { await fetch('/api/admin/logout', { method: 'POST' }); window.location.reload(); }

  const job = data?.profiler.job;
  return <div className="admin-layout">
    <aside className="admin-sidebar">
      <Link className="wordmark" href={siteUrl('home')}>beauty<span>space</span><i>✳</i></Link>
      <span className="sidebar-heading">РАБОЧЕЕ ПРОСТРАНСТВО</span>
      <Link className="sidebar-link" href="/admin">◫ Кабинет</Link>
      <Link className="sidebar-link" href="/admin/appearance">✦ Оформление</Link>
      <Link className="sidebar-link" href="/admin/design">Дизайн-бук</Link>
      <Link className="sidebar-link active" href="/admin/diagnostics">▤ Диагностика</Link>
      <Link className="back-site" href={siteUrl('home')}>↗ Открыть сайт клуба</Link>
    </aside>
    <main className="admin-main">
      <header className="admin-top"><p>МОЁ ПРОСТРАНСТВО / ДИАГНОСТИКА</p><button className="text-link logout" onClick={logout}>Выйти ↗</button></header>
      <div className="admin-title"><div><span className="eyebrow">СИСТЕМНОЕ ЗДОРОВЬЕ</span><h1>Диагностика.</h1><p>Логи запросов, память и профилировщик.</p></div></div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {!data ? !error && <p>Загружаем…</p> : <>
        <div className={styles.cards}>
          <section className={styles.card}><span>СЕРВЕР</span><strong>{data.runtime.node}</strong><p>PID {data.runtime.pid} · работает {uptime(data.runtime.uptimeSec)}</p></section>
          <section className={styles.card}><span>ПАМЯТЬ ПРОЦЕССА</span><strong>{data.runtime.rssMb} МБ RSS</strong><p>Heap {data.runtime.heapUsedMb} / {data.runtime.heapTotalMb} МБ · внешн. {data.runtime.externalMb} МБ</p></section>
          <section className={styles.card}><span>ХОСТ</span><strong>{data.runtime.loadavg.map(n => n.toFixed(2)).join(' / ')}</strong><p>loadavg · {data.runtime.freeMemoryMb} из {data.runtime.totalMemoryMb} МБ свободно · {data.runtime.cpus} CPU</p></section>
        </div>

        <section className={styles.panel}>
          <div className={styles.heading}><div><span className="eyebrow">ПРОФИЛИРОВЩИК</span><h2>CPU и память</h2></div><button className="text-link" onClick={() => void load()}>Обновить ↻</button></div>
          <div className={styles.actions}>
            <button className="button primary" disabled={!!busy || job?.status === 'running'} onClick={() => void run('cpu')}>{busy === 'cpu' ? 'Запускаем…' : 'CPU-профиль 30 с'}</button>
            <button className="button" disabled={!!busy || job?.status === 'running'} onClick={() => void run('heap')}>{busy === 'heap' ? 'Снимаем…' : 'Heap snapshot'}</button>
          </div>
          {message && <p className={styles.message} role="status">{message}</p>}
          {job && <p>Последний запуск: {job.kind === 'cpu' ? 'CPU' : 'heap'} · {job.status === 'running' ? 'выполняется…' : job.status === 'done' ? `готово в ${when(job.endedAt || job.startedAt)}` : `ошибка: ${job.error || 'неизвестно'}`}{job.file ? ` · ${job.file} (${kb(job.bytes || 0)})` : ''}</p>}
          {data.profiler.profiles.length > 0 && <ul className={styles.files}>{data.profiler.profiles.map(p => <li key={p.name}><a href={`/api/admin/diagnostics?download=${encodeURIComponent(p.name)}`}>{p.name}</a><span>{kb(p.bytes)} · {new Date(p.modified).toLocaleString('ru-RU')}</span></li>)}</ul>}
          {data.profiler.profiles.length === 0 && <p>Профилей пока нет. CPU-профиль открой в Chrome DevTools → Performance.</p>}
          <p className={styles.small}>CPU-профиль пишется 30 секунд. Файлы хранятся в <code>{data.profiler.directory}</code>.</p>
        </section>

        <section className={styles.panel}>
          <div className={styles.heading}><div><span className="eyebrow">ЖУРНАЛ ЗАПРОСОВ</span><h2>Последние записи</h2></div><span className={styles.small}>{data.logs.recent.file || 'файла пока нет'} · {data.logs.recent.lines.length} строк</span></div>
          <p className={styles.small}>JSONL, ротация по дням, хранение 14 дней. Каждый запрос получает <code>x-request-id</code>. Файлы: {data.logs.files.map(f => `${f.name} (${kb(f.bytes)})`).join(', ') || '—'}</p>
          <pre className={styles.logs}>{data.logs.recent.lines.join('\n') || 'Логов пока нет.'}</pre>
          <p className={styles.small}>Каталог: <code>{data.logs.directory}</code></p>
        </section>
      </>}
    </main>
  </div>;
}
