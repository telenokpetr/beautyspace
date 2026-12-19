'use client';
import { useEffect } from 'react';
import { validAppearance } from '../lib/appearance';
export function AppearanceSync() {
  useEffect(() => {
    let active = true;
    async function sync() {
      if (document.hidden) return;
      try { const response = await fetch('/api/appearance',{cache:'no-store'}); if (!response.ok) return; const value = await response.json();
        if (active && validAppearance(value)) { document.documentElement.dataset.theme = value.theme; document.documentElement.dataset.decoration = value.decoration; }
      } catch { /* Keep the last server-rendered appearance while offline. */ }
    }
    const timer = setInterval(sync,30_000);
    window.addEventListener('focus',sync);
    document.addEventListener('visibilitychange',sync);
    return () => {active=false;clearInterval(timer);window.removeEventListener('focus',sync);document.removeEventListener('visibilitychange',sync);};
  },[]);
  return null;
}
export function SeasonalDecor() {
  return <div className="seasonal-decor" aria-hidden="true"><div className="winter-glow"/><div className="holiday-garland">{Array.from({length:15},(_,i)=><i key={i} style={{left:`${3+i*6.7}%`,animationDelay:`${i*.37}s`}}/>)}</div><svg className="pine pine-left" viewBox="0 0 210 210"><g fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M0 0Q35 90 170 160M0 0Q60 30 180 65M25 42l-6 44m6-44 36 4m-9 29-8 43m8-43 43 2m-11 24-3 43m3-43 48 5m-8 24 6 36m-6-36 45 4M56 26l5 30m-5-30 29-8m3 24 6 29m-6-29 31-9m4 20 9 28m-9-28 33-5"/></g><circle cx="86" cy="125" r="11" fill="var(--ornament)"/><circle cx="150" cy="67" r="7" fill="var(--gold)"/><path d="M86 113v-12m64-41V47" stroke="var(--gold)"/></svg><svg className="pine pine-right" viewBox="0 0 210 210"><g fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M0 0Q35 90 170 160M0 0Q60 30 180 65M25 42l-6 44m6-44 36 4m-9 29-8 43m8-43 43 2m-11 24-3 43m3-43 48 5m-8 24 6 36m-6-36 45 4M56 26l5 30m-5-30 29-8m3 24 6 29m-6-29 31-9m4 20 9 28m-9-28 33-5"/></g><circle cx="86" cy="125" r="11" fill="var(--ornament)"/><circle cx="150" cy="67" r="7" fill="var(--gold)"/></svg><div className="snowfall">{Array.from({length:18},(_,i)=><span key={i} className={i%3===0?'snow-near':'snow-far'} style={{left:`${(i*37+7)%100}%`,animationDelay:`${-i*3.7}s`,animationDuration:`${24+i%5*5}s`,fontSize:`${i%3===0?20:11}px`}}>❄</span>)}</div></div>;
}
