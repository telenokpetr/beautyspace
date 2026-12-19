import type { Metadata } from 'next';
import './globals.css';
import './themes.css';
import './responsive.css';
import './editorial.css';
import './expressive.css';
import { connection } from 'next/server';
import { getAppearance } from '../lib/settings.server';
import { SeasonalDecor, AppearanceSync } from '../components/seasonal-decor';
export const metadata: Metadata = { title: 'Елена Прекрасная · Beauty Space', description: 'Бьюти-клуб: ароматы, маленькие ритуалы заботы о себе и встречи. Дизайн-прототип.', robots: { index: false, follow: false } };
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const appearance = await getAppearance();
  return <html lang="ru" data-scroll-behavior="smooth" data-theme={appearance.theme} data-decoration={appearance.decoration} suppressHydrationWarning><body><AppearanceSync/><SeasonalDecor/>{children}</body></html>;
}
