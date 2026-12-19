'use client';
import { siteUrl } from '../lib/urls';
import Link from 'next/link';
import Image from 'next/image';
import { useState, useRef, useEffect } from 'react';
import { submitLead } from '../lib/submit-lead';
import { ClubFilm } from './club-film';
import Bottle from './bottle';
import { Nav, Footer } from './nav';
import { useDialog } from './use-dialog';
export default function Home({ initialTone }: { initialTone: string }) {
  const [tone, setTone] = useState(initialTone);
  const [activeSection, setActiveSection] = useState<'club' | 'journal'>('club');
  useEffect(() => {
    const journal = document.getElementById('journal');
    if (!journal) return;
    function syncSection() {
      const top = journal!.getBoundingClientRect().top;
      setActiveSection(top <= window.innerHeight * 0.45 ? 'journal' : 'club');
    }
    syncSection();
    window.addEventListener('scroll', syncSection, { passive: true });
    window.addEventListener('resize', syncSection);
    return () => {
      window.removeEventListener('scroll', syncSection);
      window.removeEventListener('resize', syncSection);
    };
  }, []);
  const [modal, setModal] = useState(false);
  const [sent, setSent] = useState(false);
  const [article, setArticle] = useState<number | null>(null);
  useDialog(modal || article !== null, () => { closeLeadModal(); setArticle(null); });
  const stories = [
    { tag: 'АРОМАТЫ', title: 'Как найти аромат, в котором узнаёшь себя', text: 'Начни с ощущений: что тебе ближе — свежесть после дождя, цветущий сад или тёплый вечер? Выбери несколько направлений и пробуй аромат на коже. Дай ему раскрыться, прежде чем решать. В клубе можно обсудить свои впечатления и составить список для знакомства.' },
    { tag: 'МАЛЕНЬКИЕ РИТУАЛЫ', title: 'Десять минут, которые принадлежат тебе', text: 'Пауза не обязательно должна быть длинной. Чашка чая без телефона, любимая музыка и привычный уход — выбери маленький ритуал, который вписывается в твой день. Здесь не нужна идеальная картинка. Достаточно внимания к себе.' },
    { tag: 'ЖИЗНЬ КЛУБА', title: 'Красота начинается с хорошей компании', text: 'Мы задумали клуб как пространство для спокойного общения: делиться находками, задавать вопросы и встречаться. На странице встреч появятся актуальные даты. Сейчас перед вами демонстрация будущего сайта — её материалы и события ещё предстоит наполнить вместе с автором клуба.' },
  ];
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);
  const submissionId = useRef<string | null>(null);
  function openLeadModal() { submissionId.current = null; setSendError(''); setSent(false); setModal(true); }
  function closeLeadModal() { submissionId.current = null; setModal(false); }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const data = new FormData(e.currentTarget);
    if (sending) return;
    setSending(true); setSendError('');
    submissionId.current ??= crypto.randomUUID();
    try { await submitLead(data, 'Сайт · подбор аромата', submissionId.current); setSent(true); submissionId.current = null; }
    catch (error) { setSendError((error as Error).message); }
    finally { setSending(false); }

  }
  return <>
    <Nav active={activeSection}/>
    <main><section className="hero shell" id="collection"><div className="hero-copy"><div className="eyebrow"><span/> ЛИЧНЫЙ БЬЮТИ-КЛУБ</div><h1>Красота —<br/>это <em>чувствовать.</em></h1><p className="hero-intro">Себя. Свой момент. Свой аромат.<br/>Маленькие открытия, которые делают<br className="desktop-break"/> каждый день немного твоим.</p><div className="hero-actions"><button className="button primary" onClick={openLeadModal}>Подобрать аромат <span>↗</span></button><a className="text-link" href="#club">О нашем клубе <span>↓</span></a></div><div className="hero-note"><span className="little-star">✳</span><p>Без спешки и сложных правил.<br/><strong>С вниманием к тебе.</strong></p></div></div><div className="hero-art"><div className="art-kicker">THE SCENT OF YOUR MOMENT <span>✦</span></div><Bottle tone={tone}/><div className="scent-card"><div><span className="eyebrow">НАСТРОЕНИЕ КОЛЛЕКЦИИ</span><h2>{tone === 'cherry' ? 'Cherry muse' : tone === 'amber' ? 'Amber hour' : 'Rose poetry'}</h2><p>{tone === 'cherry' ? 'Вишня · бархат · тёплый вечер' : tone === 'amber' ? 'Янтарный свет · уют · тишина' : 'Роза · лёгкость · утренний свет'}</p></div><div className="swatches" aria-label="Настроение флакона">{[['cherry','Вишнёвое'],['amber','Янтарное'],['rose','Розовое']].map(([value,label]) => <button key={value} className={`${value} ${tone === value ? 'selected' : ''}`} onClick={() => setTone(value)} aria-label={label} aria-pressed={tone === value}/>)}</div></div></div></section>
    <div className="values-strip"><span>ВНИМАНИЕ К СЕБЕ</span><i>✳</i><span>АРОМАТЫ С ИСТОРИЕЙ</span><i>✳</i><span>СВОЯ КОМПАНИЯ</span><i>✳</i><span>КРАСОТА БЕЗ СПЕШКИ</span><i>✳</i></div>
    <section className="club-section shell" id="club"><ClubFilm/><div><span className="eyebrow">ПРОСТРАНСТВО ДЛЯ ТЕБЯ</span><h2>Чуть больше заботы.<br/><em>Чуть ближе к себе.</em></h2><p>Здесь мы говорим о красоте, делимся любимыми находками и собираемся вместе. Уход, ароматы и настоящая жизнь — в одном пространстве.</p><Link className="text-link" href={siteUrl('event')}>Заглянуть на встречу <span>↗</span></Link></div><aside><span>НАШ ПОДХОД</span><p>«Красота не должна<br/>быть ещё одним делом<br/>в списке. Пусть она<br/>будет удовольствием».</p><small>МАНИФЕСТ BEAUTY SPACE</small></aside></section>
    <section className="journal shell" id="journal"><div className="section-title"><div><span className="eyebrow">ЗАМЕТКИ О ВАЖНОМ И ПРИЯТНОМ</span><h2>Твои маленькие <em>удовольствия</em></h2></div><span className="journal-label">ЖУРНАЛ КЛУБА ↙</span></div><div className="journal-grid">{stories.map((s,i) => <button className="journal-card" key={s.title} onClick={() => setArticle(i)}><div className={`journal-art art-${i}`}>{i === 0 ? <Image src="/editorial/beauty-mood.png" alt="Концептуальный натюрморт с ароматом, розой и дневником" fill sizes="(max-width: 900px) 100vw, 65vw"/> : <><span>{i === 1 ? 'slow morning' : 'together.'}</span><i>{i === 1 ? '◯' : '✳'}</i></>}</div><span className="eyebrow">{s.tag}</span><h3>{s.title}</h3><span className="article-arrow">↗</span></button>)}</div></section>
    <section className="invite shell"><span className="little-star">✳</span><div><span className="eyebrow">ДАВАЙ НАЧНЁМ С РАЗГОВОРА</span><h2>Твоя следующая<br/><em>любимая находка — здесь.</em></h2></div><button className="button primary" onClick={openLeadModal}>Подобрать вместе <span>↗</span></button></section><p className="prototype-note shell">Концепция сайта. Cherry Muse — авторский эскиз флакона, не товар Oriflame. Цвета и описания показывают настроение дизайна. Цены и реальные предложения добавим после проверки каталога.</p></main><Footer/>
    {modal && <div className="modal-backdrop" onClick={closeLeadModal}><section className="modal" role="dialog" aria-modal="true" aria-label="Подбор аромата" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={closeLeadModal} aria-label="Закрыть">×</button><span className="eyebrow">ЗНАКОМСТВО С КЛУБОМ</span><h2>{sent ? 'Первый шаг сделан ✳' : 'Какой аромат — твой?'}</h2>{sent ? <><p>Обращение сохранено. Елена увидит его в кабинете клуба.</p><Link className="button primary" href="/admin">Открыть кабинет ↗</Link></> : <form onSubmit={submit} onChange={() => { submissionId.current = null; }}><p>Оставь контакт, чтобы Елена могла ответить.</p><label>Как тебя зовут<input name="name" required maxLength={80} placeholder="Имя"/></label><label>Как связаться<input name="contact" required maxLength={120} placeholder="Телефон или @telegram"/></label><button className="button primary" disabled={sending}>{sending ? 'Сохраняем…' : 'Оставить обращение ↗'}</button>{sendError && <p role="alert">{sendError}</p>}</form>}</section></div>}
    {article !== null && <div className="modal-backdrop" onClick={() => setArticle(null)}><article className="modal article-modal" role="dialog" aria-modal="true" aria-label={stories[article].title} onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setArticle(null)} aria-label="Закрыть">×</button><span className="eyebrow">{stories[article].tag}</span><h2>{stories[article].title}</h2><p>{stories[article].text}</p></article></div>}
  </>;
}
