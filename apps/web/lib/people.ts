export type Person = { id: string; name: string; contact: string; source: string; status: string; role: string };
export const roles = ['Лиды','Клиенты','HR','Члены клуба','Сотрудники'];
export const statuses = ['Новый','Связались','Обсуждение','Встреча','Активный','Успешно','Отказ'];
export function validPerson(value: unknown): value is Person {
  if (!value || typeof value !== 'object') return false;
  const p = value as Person;
  return typeof p.id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(p.id) &&
    typeof p.name === 'string' && p.name.trim().length > 0 && p.name.length <= 80 &&
    typeof p.contact === 'string' && p.contact.trim().length > 0 && p.contact.length <= 120 &&
    typeof p.source === 'string' && p.source.length <= 120 && roles.includes(p.role) && statuses.includes(p.status);
}
