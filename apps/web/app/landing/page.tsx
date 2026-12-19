import { siteUrl } from '../../lib/urls';
import Link from 'next/link';
import Bottle from '../../components/bottle';
import { Nav, Footer } from '../../components/nav';
export default function Landing() { return <><Nav/><main className="shell landing-page"><div><span className="eyebrow">СПЕЦПРОЕКТ · КОЛЛЕКЦИЯ ВПЕЧАТЛЕНИЙ</span><h1>Оставь<br/><em>послевкусие.</em></h1><p className="page-intro">Вечер, который хочется продлить.<br/>Настроение, которое остаётся с тобой.</p><Link href={siteUrl('home', '#collection')} className="button primary">Открыть коллекцию ↗</Link><p className="prototype-note">Пример промостраницы. Концептуальный флакон,<br/>без действующего товарного предложения.</p></div><Bottle/></main><Footer/></>; }
