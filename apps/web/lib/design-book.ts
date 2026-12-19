import { themes } from './appearance';
export const treatments = ['editorial','modern','soft'] as const;
export type DesignBook = {
  title: string; subtitle: string; concept: string; audience: string; promise: string;
  voice: string; imagery: string; motion: string; print: string; theme: string;
  treatment: typeof treatments[number];
};
export const initialDesignBook: DesignBook = {
  title:'Елена Прекрасная', subtitle:'Бьюти-клуб · ароматы, уход и встречи',
  concept:'Современный бьюти-журнал с личным отношением. Выразительная типографика, мягкий свет и тактильные материалы соединяются с 3D и живой графикой. Каждая композиция помогает выбрать свой ритуал красоты.',
  audience:'Основной сценарий — смартфон. Приоритет проектирования 70% мобильный экран и 30% компьютер задан владельцем. Читательнице удобно узнать о клубе, прочитать материал, посмотреть витрину и оставить контакт.',
  promise:'Помогаем познакомиться с ароматами и уходом в своём темпе. Главное действие на сайте — «Подобрать аромат». Затем Елена видит обращение в кабинете и связывается по оставленному контакту.',
  voice:'Тёплый, спокойный и конкретный тон. Обращаемся на «ты». Объясняем состав предложения и следующий шаг. Публикуем реальные цены, фотографии, даты и отзывы после проверки Еленой.',
  imagery:'Авторские фотографии Елены и проверенные материалы каталогов дополняются 3D и художественными композициями. Пример с розой и ароматом — сгенерированный концептуальный натюрморт. Реальные карточки товара используют его подтверждённое фото.',
  motion:'Cinetic используется при подготовке роликов. Three.js и WebGPU создают интерактивный флакон с запасным WebGL-режимом. Движение мягкое, с паузой и учётом уменьшения движения. Свечение поддерживает композицию. На смартфоне одновременно движется меньше элементов.',
  print:'Для этого дизайн-бука предусмотрен формат A4 с полями 14 мм. Экспорт — через печать в PDF. Цветовые значения заданы в sRGB, пробная печать нужна на выбранной бумаге. Вылеты и профиль типографии задаются отдельно под конкретный будущий макет.',
  theme:'dim', treatment:'editorial'
};
export function validDesignBook(value: unknown): value is DesignBook {
  if (!value || typeof value !== 'object') return false;
  const book = value as Record<string,unknown>;
  if (Object.keys(book).length !== Object.keys(initialDesignBook).length) return false;
  for (const key of Object.keys(initialDesignBook)) {
    if (typeof book[key] !== 'string' || (book[key] as string).length > 2500 || !(book[key] as string).trim()) return false;
  }
  return themes.some(theme=>theme.id===book.theme) && treatments.some(t=>t===book.treatment) && (book.title as string).length <= 80 && (book.subtitle as string).length <= 160;
}
