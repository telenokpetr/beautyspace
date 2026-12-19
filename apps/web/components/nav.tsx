import { siteUrl } from '../lib/urls';
import Link from 'next/link';
const destinations = [
  { id: 'club', label: 'О клубе', href: siteUrl('home', '#club') },
  { id: 'showcase', label: 'Витрина', href: siteUrl('showcase') },
  { id: 'journal', label: 'Журнал', href: siteUrl('home', '#journal') },
  { id: 'event', label: 'Встречи', href: siteUrl('event') },
] as const;

export function Nav({ active }: { active?: typeof destinations[number]['id'] }) {
  return <header className="nav shell">
    <div><Link href={siteUrl('home')} className="wordmark"><span className="brand-name">Елена Прекрасная</span><i aria-hidden="true">✳</i></Link>
      <small className="brand-caption">БЬЮТИ-КЛУБ «ЕЛЕНА ПРЕКРАСНАЯ»</small></div>
    <nav aria-label="Главное меню">
      {destinations.map(({ id, label, href }) => <Link key={id} href={href}
        aria-current={active === id ? (id === 'journal' || id === 'club' ? 'location' : 'page') : undefined}>
        {label}
      </Link>)}
    </nav>
    <Link href={siteUrl('admin')} className="nav-account">Моё <span aria-hidden="true">↗</span></Link>
  </header>;
}
export function Footer() { return <footer className="shell footer"><Link href={siteUrl('home')} className="wordmark"><span className="brand-name">Елена Прекрасная</span><i>✳</i></Link><p>Место, где можно быть собой.</p><div><Link href={siteUrl('event')}>Встречи</Link><Link href={siteUrl('home', 'landing')}>Спецпроект</Link><Link href={siteUrl('admin')}>Кабинет</Link></div><small>Дизайн-прототип · товары и события демонстрационные</small></footer>; }
