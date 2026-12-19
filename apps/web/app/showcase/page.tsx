'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Nav, Footer } from '../../components/nav';
import { siteUrl } from '../../lib/urls';
import styles from './showcase.module.css';

const categories = ['Все', 'Ароматы', 'Подарки'];
const items = [
  { name: 'Cherry muse', category: 'Ароматы', tone: 'cherry', copy: 'Вишнёвое настроение' },
  { name: 'Amber hour', category: 'Ароматы', tone: 'amber', copy: 'Тёплый янтарный свет' },
  { name: 'Rose poetry', category: 'Подарки', tone: 'rose', copy: 'Нежность в деталях' },
];

export default function Showcase() {
  const [filter, setFilter] = useState(categories[0]);
  const visible = items.filter(item => filter === 'Все' || item.category === filter);

  return <>
    <Nav active="showcase" />
    <main className="shell event-page">
      <header className={styles.intro}>
        <span className="eyebrow">ВИТРИНА КЛУБА</span>
        <h1>Ароматы <em>и подарки.</em></h1>
      </header>
      <div className={styles.toolbar}>
        <div className={styles.filters} role="group" aria-label="Категории витрины">
          {categories.map(category => <button key={category} type="button" className="choice-chip"
            aria-pressed={category === filter} aria-controls="showcase-items"
            onClick={() => setFilter(category)}>
            {category}
          </button>)}
        </div>
        <span className={styles.count} role="status"><span className={styles.longCount}>Показано </span>{visible.length} из {items.length}</span>
      </div>
      <div id="showcase-items" className={styles.grid}>
        {visible.map(item => <article className="product-card" key={item.tone}>
          <div className={`product-art product-${item.tone} ${styles.frame}`} aria-hidden="true">
            <div className="mini-bottle"><i /><div><span>
              {item.name.split(' ')[0]}<br /><em>{item.name.split(' ')[1]}</em>
            </span></div></div>
          </div>
          <span className="eyebrow">{item.category}</span>
          <h2>{item.name}</h2>
          <p>{item.copy}</p>
          <Link className="text-link" href={siteUrl('home', `?tone=${item.tone}#collection`)}
            aria-label={`Посмотреть 3D-эскиз ${item.name}`}>Посмотреть 3D-эскиз ↗</Link>
        </article>)}
      </div>
      <p className="prototype-note">Это демонстрационные дизайн-эскизы, не реальные товары. Проверенные карточки Oriflame, цены и фото добавим из актуального каталога.</p>
    </main>
    <Footer />
  </>;
}
