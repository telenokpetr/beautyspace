'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { themes } from '../../../lib/appearance';
import { initialDesignBook, validDesignBook, type DesignBook } from '../../../lib/design-book';
import './design.css';
const fields: {key:keyof DesignBook;label:string}[] = [
  {key:'concept',label:'Общая концепция'}, {key:'audience',label:'Аудитория и сценарии'},
  {key:'promise',label:'Предложение и действие'}, {key:'voice',label:'Тон общения'},
  {key:'imagery',label:'Изображения и графика'}, {key:'motion',label:'Движение и свет'}, {key:'print',label:'Печатные материалы'}
];
const names = {editorial:'Редакция',modern:'Современная графика',soft:'Мягкая галерея'};
export default function DesignEditor() {
  const [book,setBook] = useState(initialDesignBook);
  const [version,setVersion] = useState(0);
  const [saved,setSaved] = useState('');
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [view,setView] = useState('edit');
  const revision = useRef(0);
  const changed = version > 0 && JSON.stringify(book) !== saved;
  async function load() {
    setMessage('Загружаем…');
    const started = revision.current;
    try {
      const response = await fetch('/api/design-book',{cache:'no-store'});
      if (!response.ok) throw new Error('Не удалось загрузить. Проверь вход в кабинет.');
      const value = await response.json();
      if (!validDesignBook(value.book)) throw new Error('Некорректный дизайн-бук');
      if (started !== revision.current) return;
      setBook(value.book);setVersion(value.version);setSaved(JSON.stringify(value.book));setMessage('Сохранённая версия загружена.');
    } catch(error) {setMessage((error as Error).message);}
  }
  useEffect(()=>{void load();},[]);
  useEffect(()=>{
    const warn = (event:BeforeUnloadEvent)=>{if(changed){event.preventDefault();}};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[changed]);
  function update(key:keyof DesignBook,value:string) {revision.current++;setBook(current=>({...current,[key]:value}));}
  async function save() {
    setBusy(true);setMessage('Сохраняем…');
    const snapshot = book;
    try {
      const response = await fetch('/api/design-book',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({book:snapshot,version})});
      const value = await response.json();
      if (!response.ok) throw new Error(value.error || 'Не удалось сохранить');
      setVersion(value.version);setSaved(JSON.stringify(snapshot));setMessage('Сохранено в кабинете.');
    } catch(error) {setMessage((error as Error).message);} finally {setBusy(false);}
  }
  const theme = themes.find(t=>t.id===book.theme) || themes[0];
  const style = {'--book-bg':theme.colors[0],'--book-accent':theme.colors[1],'--book-gold':theme.colors[2],'--book-ink':theme.dark?'#f1e7e6':'#42333b'} as CSSProperties;
  return <main className="design-editor">
    <header className="design-toolbar"><div><Link href="/admin">← Кабинет</Link><h1>Дизайн-бук клуба</h1><p>Редактирование, варианты оформления и печать A4</p></div><div className="design-actions"><button onClick={()=>{if(!changed || confirm('Загрузить сохранённую версию и заменить текущие правки?'))void load();}} disabled={busy}>Загрузить</button><button onClick={()=>window.print()} disabled={!version}>Печать / PDF</button><button className="primary" disabled={!changed || busy} onClick={save}>{busy?'Сохраняем…':'Сохранить'}</button></div></header>
    <p className="design-status" role="status">{message} {changed && 'Есть несохранённые изменения.'}</p>
    <div className="design-view" role="group" aria-label="Режим дизайн-бука"><button className="choice-chip" aria-pressed={view==='edit'} onClick={()=>setView('edit')}>Редактор</button><button className="choice-chip" aria-pressed={view==='preview'} onClick={()=>setView('preview')}>Предпросмотр</button></div>
    <div className={`design-workspace view-${view}`}>
      <section className="design-fields" aria-label="Поля дизайн-бука"><fieldset disabled={!version || busy}><label>Название<input value={book.title} maxLength={80} onChange={e=>update('title',e.target.value)}/></label><label>Подпись<input value={book.subtitle} maxLength={160} onChange={e=>update('subtitle',e.target.value)}/></label><label>Палитра макета<select value={book.theme} onChange={e=>update('theme',e.target.value)}>{themes.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label><label>Вариант композиции<select value={book.treatment} onChange={e=>update('treatment',e.target.value)}>{Object.entries(names).map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></label><p className="design-hint">Палитра здесь задаёт вид дизайн-бука. Тема сайта устанавливается в разделе «Оформление».</p>{fields.map(field=><label key={field.key}>{field.label}<textarea rows={5} maxLength={2500} value={book[field.key]} onChange={e=>update(field.key,e.target.value)}/></label>)}</fieldset></section>
      <section className={`brand-document treatment-${book.treatment}`} style={style} aria-label="Предпросмотр печатного дизайн-бука">
        <article className="brand-page"><div className="brand-cover"><span>КОНЦЕПЦИЯ БРЕНДА</span><h2>{book.title}</h2><p>{book.subtitle}</p><div className="brand-cover-flower" aria-hidden="true">✳</div></div><h3>Общая концепция</h3><p>{book.concept}</p><h3>Для кого создаём</h3><p>{book.audience}</p><h3>Предложение и следующий шаг</h3><p>{book.promise}</p><div className="brand-button-sample">Подобрать аромат ↗</div><small>BeautySpace · рабочая редакция {version || 1}</small></article>
        <article className="brand-page"><h2>Визуальный язык</h2><div className="book-swatches">{[...theme.colors].map(color=><div key={color}><i style={{background:color}}/><code>{color}</code></div>)}</div><div className="book-type"><span className="type-editorial">Красота — это чувствовать.</span><p>Golos Text · основной текст и интерфейс</p><p className="type-modern">Unbounded · графические акценты</p></div><h3>Как говорим</h3><p>{book.voice}</p><h3>Изображения</h3><p>{book.imagery}</p><h3>Движение</h3><p>{book.motion}</p><small>Мобильные кнопки от 44 px · поля от 16 px · основной текст 16 px</small></article>
        <article className="brand-page"><h2>Вариации системы</h2><p>Три композиции и пять палитр объединяются общей типографикой, ритмом и тоном общения.</p><div className="book-treatments">{Object.entries(names).map(([id,name])=><div key={id} className={`treatment-sample sample-${id}`}><span>{name}</span><strong>Время для себя</strong><small>{id==='editorial'?'Журнал и истории':id==='modern'?'Анонсы и движение':'Клуб и приглашения'}</small></div>)}</div><div className="book-palettes">{themes.map(t=><div key={t.id} style={{background:t.colors[0],color:t.dark?'#f1e7e6':'#42333b'}}><span>{t.name}</span><div>{t.colors.map(color=><i style={{background:color}} key={color}/>)}</div></div>)}</div><h3>Печать и будущие макеты</h3><p>{book.print}</p><h3>Каналы</h3><p>Сайт — страницы и статьи. ВК — посты и карточки. Видео — вертикальные и горизонтальные композиции. Печать — приглашения, памятки и афиши с проверенными контактами и датами.</p><small>Конструктор отдельных макетов будет опираться на эту систему.</small></article>
      </section>
    </div>
  </main>;
}
