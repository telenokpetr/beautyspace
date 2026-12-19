import { db, requestSource, takeAttempt } from '../../../lib/database.server';
import { isAdmin, sameOrigin } from '../../../lib/auth.server';
import { readJson } from '../../../lib/request.server';
import { validPerson } from '../../../lib/people';
const hosts = ['xn--80ae6acdbhbidhe','xn--80adsazqn','xn--e1aganlgfct3kc','xn--e1ang'].map(host => `https://${host}.xn----7sbbavac4bevfuncq0u.xn--p1ai`);
const editableFields = ['name', 'contact', 'source', 'status', 'role'] as const;
export async function GET() {
  if (!await isAdmin()) return Response.json({ error: 'Требуется вход' }, { status: 401 });
  return Response.json(db().prepare('SELECT * FROM people ORDER BY rowid DESC').all(), { headers: { 'Cache-Control': 'no-store' } });
}
export async function POST(request: Request) {
  const admin = await isAdmin();
  if (!(admin ? sameOrigin(request) : hosts.includes(request.headers.get('origin') || '') || (process.env.NODE_ENV !== 'production' && sameOrigin(request)))) return Response.json({ error: 'Недопустимый источник' }, { status: 403 });
  if (!admin && !takeAttempt('lead:' + requestSource(request), 10)) return Response.json({ error: 'Попробуй через минуту' }, { status: 429 });
  let value;
  try { value = await readJson(request); } catch { return Response.json({ error: 'Некорректный запрос' }, { status: 400 }); }
  if (!validPerson(value)) return Response.json({ error: 'Проверь имя и контакт' }, { status: 400 });
  const person = admin ? value : { ...value, role: 'Лиды', status: 'Новый' };
  const name = person.name.trim(), contact = person.contact.trim();
  const inserted = db().prepare('INSERT OR IGNORE INTO people VALUES (?,?,?,?,?,?)').run(person.id, name, contact, person.source, person.status, person.role);
  if (!inserted.changes) {
    const existing = db().prepare('SELECT name, contact, source, status, role FROM people WHERE id=?').get(person.id) as { name: string; contact: string; source: string; status: string; role: string } | undefined;
    const same = !!existing && existing.name === name && existing.contact === contact && existing.source === person.source;
    if (!same) return Response.json({ error: 'Заявка с этим идентификатором уже сохранена с другими данными. Обнови форму и отправь ещё раз.' }, { status: 409 });
  }
  return Response.json({ ok: true }, { status: 201 });
}
export async function PATCH(request: Request) {
  if (!await isAdmin()) return Response.json({ error: 'Требуется вход' }, { status: 401 });
  if (!sameOrigin(request)) return Response.json({ error: 'Недопустимый источник' }, { status: 403 });
  let value;
  try { value = await readJson(request); } catch { return Response.json({ error: 'Некорректный запрос' }, { status: 400 }); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return Response.json({ error: 'Некорректная запись' }, { status: 400 });
  const input = value as Record<string, unknown>;
  if (typeof input.id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(input.id)) return Response.json({ error: 'Некорректная запись' }, { status: 400 });
  const changed = Object.keys(input).filter(key => key !== 'id');
  if (!changed.length || changed.some(key => !(editableFields as readonly string[]).includes(key))) return Response.json({ error: 'Некорректная запись' }, { status: 400 });
  const existing = db().prepare('SELECT name, contact, source, status, role FROM people WHERE id=?').get(input.id) as Record<string, unknown> | undefined;
  if (!existing) return Response.json({ error: 'Контакт не найден' }, { status: 404 });
  const merged: Record<string, unknown> = { id: input.id, ...existing };
  for (const key of editableFields) if (key in input) merged[key] = input[key];
  if (!validPerson(merged)) return Response.json({ error: 'Некорректная запись' }, { status: 400 });
  const result = db().prepare('UPDATE people SET name=?, contact=?, source=?, status=?, role=? WHERE id=?').run(merged.name.trim(), merged.contact.trim(), merged.source, merged.status, merged.role, input.id);
  return Response.json({ ok: !!result.changes }, { status: result.changes ? 200 : 404 });
}
