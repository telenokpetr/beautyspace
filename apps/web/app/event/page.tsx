'use client';
import { siteUrl } from '../../lib/urls';
import { useState, useRef } from 'react';
import { submitLead } from '../../lib/submit-lead';
import { Nav, Footer } from '../../components/nav';
import { useDialog } from '../../components/use-dialog';
export default function Events() {
  const [selected, setSelected] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);
  const submissionId = useRef<string | null>(null);
  function closeEvent() { submissionId.current = null; setSelected(null); }
  function openEvent(title: string) { submissionId.current = null; setSendError(''); setSent(false); setSelected(title); }
  useDialog(selected !== null, closeEvent);
  return <><Nav active="event"/><main className="shell event-page"><span className="eyebrow">BEAUTY SPACE · ВСТРЕЧИ</span><h1>В хорошей<br/><em>компании.</em></h1><p className="page-intro">Знакомиться с ароматами, делиться находками<br/>и оставлять немного времени для себя.</p><div className="event-grid">{[['01','Ароматный вечер','Дегустация ароматов и разговор о любимых нотах.','90 минут · камерная встреча'],['02','Утро для себя','Встреча о маленьких ритуалах и заботе о себе.','60 минут · уютный формат']].map(([n,title,desc,detail]) => <article className={`event-card event-${n}`} key={n}><div className="event-art"><span>{n === '01' ? 'scent & soul' : 'slow beauty'}</span><i>{n === '01' ? '✦' : '✳'}</i></div><div className="event-body"><span className="eyebrow">ДАТА УТОЧНЯЕТСЯ · ПРИМЕР СОБЫТИЯ</span><h2>{title}</h2><p>{desc}</p><small>{detail}</small><button className="button" onClick={() => openEvent(title)}>Мне интересно <span>↗</span></button></div></article>)}</div><p className="prototype-note">События демонстрационные. Реальных дат и бронирования пока нет.</p></main><Footer/>{selected && <div className="modal-backdrop" onClick={closeEvent}><section className="modal" role="dialog" aria-modal="true" aria-label="Интерес к встрече" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={closeEvent} aria-label="Закрыть">×</button><span className="eyebrow">{selected}</span><h2>{sent ? 'Интерес сохранён ✳' : 'Давай встретимся'}</h2>{sent ? <p>Обращение сохранено. Елена увидит интерес к этой встрече в кабинете.</p> : <form onChange={() => { submissionId.current = null; }} onSubmit={async e => { e.preventDefault(); if (sending) return; const data = new FormData(e.currentTarget); setSending(true); setSendError(''); submissionId.current ??= crypto.randomUUID(); try { await submitLead(data, `Встреча · ${selected}`, submissionId.current); setSent(true); submissionId.current = null; } catch (error) { setSendError((error as Error).message); } finally { setSending(false); } }}><p>Оставь контакт для обсуждения встречи.</p><label>Имя<input name="name" required maxLength={80}/></label><label>Контакт<input name="contact" required maxLength={120}/></label><button className="button primary" disabled={sending}>{sending ? 'Сохраняем…' : 'Оставить обращение ↗'}</button>{sendError && <p role="alert">{sendError}</p>}</form>}</section></div>}</>;
}
