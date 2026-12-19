export const themes = [
  { id: 'dim', name: 'Бархатная ночь', description: 'Мягкий графит, пудровая роза и шампань', colors: ['#201d26','#b794a7','#e7c9a1'], dark: true },
  { id: 'coffee', name: 'Кофейный вечер', description: 'Горький шоколад и тёплая карамель', colors: ['#241b18','#cbab83','#e5d6c3'], dark: true },
  { id: 'sunset', name: 'Розовый закат', description: 'Сумеречная слива и приглушённый коралл', colors: ['#291e2b','#cf9b9e','#e6c6ab'], dark: true },
  { id: 'silk', name: 'Жемчужный шёлк', description: 'Молочный свет и благородная роза', colors: ['#faf6f0','#7e4357','#c5ad8b'], dark: false },
  { id: 'nord', name: 'Северное утро', description: 'Светлый туман, шалфей и прохладный воздух', colors: ['#eef1ed','#526b62','#b5bcac'], dark: false },
] as const;
export type ThemeId = typeof themes[number]['id'];
export type DecorationId = 'new-year' | 'none';
export type Appearance = { theme: ThemeId; decoration: DecorationId };
export const defaultAppearance: Appearance = { theme: 'dim', decoration: 'new-year' };
export function validAppearance(value: unknown): value is Appearance {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return themes.some(t => t.id === v.theme) && (v.decoration === 'new-year' || v.decoration === 'none') && Object.keys(v).every(k => k === 'theme' || k === 'decoration');
}
