'use client';
import { siteUrl } from '../../lib/urls';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useDialog } from '../../components/use-dialog';
import { Person, roles, validPerson } from '../../lib/people';
type Content = {id:string;title:string;text:string;channel:string;status:string};
const demoContent: Content[] = [
  {id:'post1',title:'Аромат твоего вечера',text:'Иногда настроение начинается с одной ноты. Давай познакомимся с ароматами, которые хочется носить именно сейчас.',channel:'ВК',status:'На проверке'},
  {id:'post2',title:'Утро без спешки',text:'Десять минут для себя: любимая музыка, тёплый чай и привычный уход. Как начинается твоё утро?',channel:'Сайт',status:'Черновик'},
  {id:'post3',title:'Давай знакомиться',text:'Клуб — это место для разговоров, открытий и встреч. Здесь можно быть собой.',channel:'ВК',status:'Черновик'},
];
export default function Admin() {
  const [section,setSection] = useState('Обзор'); const [role,setRole] = useState('Лиды');
  const [people,setPeople] = useState<Person[]>([]); const [content,setContent] = useState<Content[]>([]);
  const [loaded,setLoaded] = useState(false); const [search,setSearch] = useState('');
  const [personModal,setPersonModal] = useState(false); const [edit,setEdit] = useState<Content | null>(null);
  const [notice,setNotice] = useState('');
  useDialog(personModal || edit !== null, () => { setPersonModal(false); setEdit(null); });
  useEffect(() => {
    async function loadPeople() {
      try {
        const legacy = JSON.parse(localStorage.getItem('bs-leads') || '[]');
        if (Array.isArray(legacy)) {
          for (const person of legacy.filter(validPerson).filter(p => !p.id.startsWith('demo'))) {
            const response = await fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(person) });
            if (!response.ok) throw new Error('Не удалось перенести старые контакты');
          }
        }
        const response = await fetch('/api/leads', { cache: 'no-store' });
        if (!response.ok) throw new Error('Не удалось загрузить контакты');
        setPeople(await response.json()); setLoaded(true);
      } catch { setNotice('Не удалось загрузить контакты. Обнови страницу для повторной попытки.'); }
    }
    void loadPeople();
    try { setContent(JSON.parse(localStorage.getItem('bs-content') || 'null') || demoContent); } catch { setContent(demoContent); }
  },[]);

  useEffect(() => { if (loaded) localStorage.setItem('bs-content',JSON.stringify(content)); },[content,loaded]);
  async function savePerson(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const data = new FormData(e.currentTarget);
    await persistPerson({id:crypto.randomUUID(),name:String(data.get('name')),contact:String(data.get('contact')),source:String(data.get('source')),role:String(data.get('role')),status:'Новый'}, true);

  }
  async function persistPerson(person: Pick<Person, 'id'> & Partial<Person>, create = false) {
    try {
      const response = await fetch('/api/leads', { method: create ? 'POST' : 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(person) });
      if (!response.ok) throw new Error();
      const latest = await fetch('/api/leads', { cache: 'no-store' });
      if (!latest.ok) throw new Error();
      setPeople(await latest.json()); setPersonModal(false); setNotice('Контакт сохранён на сервере.');
    } catch { setNotice('Не удалось сохранить контакт. Попробуй ещё раз.'); }
  }
  function saveContent(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const data = new FormData(e.currentTarget);
    const item = {id:edit!.id,title:String(data.get('title')),text:String(data.get('text')),channel:String(data.get('channel')),status:'Черновик'};
    setContent(content.some(c=>c.id===item.id) ? content.map(c=>c.id===item.id?item:c) : [item,...content]); setEdit(null); setNotice('Сохранён новый черновик. Для размещения нужна повторная проверка.');
  }
  const filtered = people.filter(p=>p.role===role && `${p.name} ${p.contact} ${p.source}`.toLowerCase().includes(search.toLowerCase()));
  return <div className="admin-layout"><aside className="admin-sidebar"><Link className="wordmark" href={siteUrl('home')}>beauty<span>space</span><i>✳</i></Link><span className="sidebar-heading">РАБОЧЕЕ ПРОСТРАНСТВО</span>{[['Обзор','◫'],['Контент','▧'],['CRM','♧'],['Мероприятия','◷']].map(([s,icon])=><button key={s} aria-pressed={section===s} className={section===s?'active':''} onClick={()=>{setSection(s);setNotice('');}}><span>{icon}</span>{s}</button>)}<Link className="sidebar-link" href="/admin/appearance">✦ Оформление</Link><Link className="sidebar-link" href="/admin/design">Дизайн-бук</Link><Link className="sidebar-link" href="/admin/diagnostics">▤ Диагностика</Link><span className="sidebar-heading">ЕЛЕНА ПРЕКРАСНАЯ</span><Link className="back-site" href={siteUrl('home')}>↗ Открыть сайт клуба</Link></aside><main className="admin-main"><header className="admin-top"><p>МОЁ ПРОСТРАНСТВО <span> / {section}</span></p><div className="admin-avatar">ЕП</div></header><div className="demo-banner">Контакты хранятся на сервере. Мастерская контента пока сохраняет черновики в этом браузере.</div>{notice && <p role="status">{notice}</p>}<div className="admin-title"><div><h1>{section==='Обзор'?'Хороший день, Елена ✳':section==='CRM'? 'Люди и отношения':section==='Контент'?'Мастерская контента':'Встречи клуба'}</h1><p>{section==='Обзор'?'Всё важное — в твоём ритме.':section==='CRM'?'Контакты, обращения и маленькие шаги к большому доверию.':section==='Контент'?'От первой идеи до проверенного материала.':'Места, где онлайн становится настоящим.'}</p></div>{section==='CRM'?<button className="button primary" onClick={()=>setPersonModal(true)}>+ Добавить контакт</button>:section==='Контент'?<button className="button primary" onClick={()=>setEdit({id:crypto.randomUUID(),title:'',text:'',channel:'ВК',status:'Черновик'})}>+ Новый материал</button>:<Link href={siteUrl('home')} className="button">На сайт ↗</Link>}</div>
    {section==='Обзор' && <><div className="stats">{[['Обращения',people.filter(p=>p.role==='Лиды').length,'в CRM'],['Материалы',content.length,'в мастерской'],['На проверке',content.filter(c=>c.status==='На проверке').length,'ждут внимания'],['Встречи',2,'демонстрационных события']].map(([label,value,hint])=><div className="stat" key={label}><span>{label}</span><strong>{loaded?value:'—'}</strong><small>{hint}</small></div>)}</div><div className="overview-columns"><section className="admin-panel"><h2>Ближайшие материалы</h2>{content.map((c,i)=><div className="plan-row" key={c.id}><div className="plan-date"><b>{18+i}</b>ДЕК</div><div><h3>{c.title}</h3><p>{c.channel} · пример плана</p></div><span className={`badge ${c.status==='На проверке'?'review':c.status==='Утверждено'?'approved':''}`}>{c.status}</span></div>)}</section><section className="admin-panel"><h2>С чего начнём?</h2><div className="quick-links"><button onClick={()=>setSection('Контент')}>✦ Подготовить новый материал ↗</button><button onClick={()=>setSection('CRM')}>♧ Посмотреть обращения ↗</button><Link href={siteUrl('event')}>◷ Открыть страницу встреч ↗</Link></div><p className="prototype-note">Заявки с сайта и страницы встреч доступны в CRM.</p></section></div></>}
    {section==='CRM' && <><div className="crm-filters" role="group" aria-label="Раздел контактов">{roles.map(r=><button key={r} className="choice-chip" aria-pressed={role===r} onClick={()=>setRole(r)}>{r} · {people.filter(p=>p.role===r).length}</button>)}</div><div className="crm-tools"><input className="admin-input" aria-label="Поиск контактов" placeholder="Поиск по имени, контакту, источнику…" value={search} onChange={e=>setSearch(e.target.value)}/><small>{filtered.length} записей</small></div><div className="table-wrap"><table><thead><tr><th>ИМЯ И КОНТАКТ</th><th>ИСТОЧНИК</th><th>ЭТАП</th><th>РАЗДЕЛ</th></tr></thead><tbody>{filtered.map(p=><tr key={p.id}><td data-label="Имя и контакт"><strong>{p.name}</strong><small>{p.contact}</small></td><td data-label="Источник">{p.source}</td><td data-label="Этап"><select aria-label={`Этап: ${p.name}`} value={p.status} onChange={e=>void persistPerson({id:p.id,status:e.target.value})}>{['Новый','Связались','Обсуждение','Встреча','Активный','Успешно','Отказ'].map(s=><option key={s}>{s}</option>)}</select></td><td data-label="Раздел"><select aria-label={`Раздел: ${p.name}`} value={p.role} onChange={e=>void persistPerson({id:p.id,role:e.target.value})}>{roles.map(r=><option key={r}>{r}</option>)}</select></td></tr>)}</tbody></table>{!filtered.length && <div className="empty">Здесь пока нет контактов. Добавь запись или попробуй форму на сайте.</div>}</div><p className="prototype-note">В прототипе раздел контакта один. По ТЗ серверная версия поддержит несколько ролей человека и независимые обращения, заказы и историю.</p></>}
    {section==='Контент' && <>{notice && <p className="admin-notice" role="status">{notice}</p>}<div className="content-grid">{content.map(c=><article className="content-card" key={c.id}><div className="content-preview">{c.channel==='ВК'?'your moment':'slow beauty'} ✳</div><span className={`badge ${c.status==='На проверке'?'review':c.status==='Утверждено'?'approved':''}`}>{c.status}</span><h2>{c.title}</h2><span className="eyebrow">{c.channel}</span><p>{c.text}</p><button className="button" onClick={()=>setEdit(c)}>Редактировать ↗</button>{c.status==='Черновик'?<button className="button" onClick={()=>setContent(content.map(x=>x.id===c.id?{...x,status:'На проверке'}:x))}>На проверку →</button>:c.status==='На проверке'?<button className="button primary" onClick={()=>{setContent(content.map(x=>x.id===c.id?{...x,status:'Утверждено'}:x));setNotice('Демоутверждение сохранено локально. Ничего не опубликовано.');}}>Утвердить демоверсию ✓</button>:<p>Проверено · автопубликация не подключена</p>}</article>)}</div></>}
    {section==='Мероприятия' && <section className="admin-panel"><h2>Две идеи для знакомства</h2>{['Ароматный вечер','Утро для себя'].map((title,i)=><div className="plan-row" key={title}><div className="plan-date"><b>0{i+1}</b>ИДЕЯ</div><div><h3>{title}</h3><p>Дата и место ещё не назначены</p></div><span className="badge">Концепция</span></div>)}<Link href={siteUrl('event')} className="button">Открыть публичную страницу ↗</Link><p className="prototype-note">Обращения со страницы встреч отображаются в разделе CRM → Лиды.</p></section>}
    </main>{personModal && <div className="modal-backdrop" onClick={()=>setPersonModal(false)}><section className="modal" role="dialog" aria-modal="true" aria-label="Новый контакт" onClick={e=>e.stopPropagation()}><button className="modal-close" aria-label="Закрыть" onClick={()=>setPersonModal(false)}>×</button><h2>Новый контакт</h2><form onSubmit={savePerson}><label>Имя<input name="name" required maxLength={80}/></label><label>Контакт<input name="contact" required maxLength={120}/></label><label>Источник<input name="source" defaultValue="Добавлен вручную" maxLength={120}/></label><label>Раздел<select name="role" defaultValue={role}>{roles.map(r=><option key={r}>{r}</option>)}</select></label><button className="button primary">Сохранить контакт ↗</button></form></section></div>}{edit && <div className="modal-backdrop" onClick={()=>setEdit(null)}><section className="modal" role="dialog" aria-modal="true" aria-label="Редактор материала" onClick={e=>e.stopPropagation()}><button className="modal-close" aria-label="Закрыть" onClick={()=>setEdit(null)}>×</button><h2>Маленькая история</h2><form onSubmit={saveContent}><label>Название<input name="title" defaultValue={edit.title} required maxLength={140}/></label><label>Текст<textarea name="text" defaultValue={edit.text} required maxLength={10000}/></label><label>Площадка<select name="channel" defaultValue={edit.channel}><option>ВК</option><option>Сайт</option></select></label><p>Сохранение создаст черновик. Утверждение предыдущего варианта будет снято.</p><button className="button primary">Сохранить черновик ↗</button></form></section></div>}</div>;
}
