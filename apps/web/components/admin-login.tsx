'use client';
import { siteUrl } from '../lib/urls';
import Link from 'next/link';
import { useState } from 'react';
export default function AdminLogin() {
  const [error,setError] = useState(''), [busy,setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const password = new FormData(event.currentTarget).get('password');
    try { const response = await fetch('/api/admin/login', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})});
      if (!response.ok) { setError((await response.json()).error); return; }
      window.location.reload();
    } catch { setError('Сервер недоступен. Попробуй ещё раз.'); } finally { setBusy(false); }
  }
  return <main className="login-page"><div className="login-stars" aria-hidden="true">✦</div><section className="login-card"><Link className="wordmark" href={siteUrl('home')}>beauty<span>space</span><i>✳</i></Link><span className="eyebrow">ЛИЧНОЕ ПРОСТРАНСТВО</span><h1>С возвращением,<br/><em>Елена.</em></h1><p>Здесь рождаются истории, встречи<br/>и маленькие поводы для красоты.</p><form onSubmit={submit} method="post"><label>Пароль администратора<input type="password" name="password" autoComplete="current-password" required maxLength={200}/></label>{error && <p className="login-error" role="alert">{error}</p>}<button className="button primary" disabled={busy}>{busy?'Входим…':'Войти в кабинет'} <span>↗</span></button></form><Link className="text-link" href={siteUrl('home')}>Вернуться на сайт</Link></section></main>;
}
