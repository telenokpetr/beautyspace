'use client';
import { useEffect, useRef, useState } from 'react';
export function ClubFilm() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => { if (preference.matches) video.current?.pause(); else void video.current?.play().catch(() => {}); };
    sync(); preference.addEventListener('change',sync);
    return () => preference.removeEventListener('change',sync);
  },[]);
  return <div className="club-film"><video ref={video} muted loop playsInline preload="none" poster="/motion/club-poster.jpg" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} aria-label="Елена Прекрасная, бьюти-клуб"><source src="/motion/club-loop.mp4" type="video/mp4"/></video><button onClick={() => { if (playing) video.current?.pause(); else void video.current?.play().catch(() => {}); }}>{playing ? 'Пауза' : 'Смотреть'}</button></div>;
}
