import { readJson } from '../../../lib/request.server';
import { getAppearance, saveAppearance } from '../../../lib/settings.server';
import { isAdmin, sameOrigin } from '../../../lib/auth.server';
import { validAppearance } from '../../../lib/appearance';
export async function GET() { return Response.json(await getAppearance(), { headers: { 'Cache-Control': 'no-store' } }); }
export async function PUT(request: Request) {
  if (!await isAdmin()) return Response.json({ error: 'Требуется вход администратора' }, { status: 401 });
  if (!sameOrigin(request)) return Response.json({ error: 'Недопустимый источник запроса' }, { status: 403 });
  let value;
  try { value = await readJson(request); } catch { return Response.json({ error: 'Некорректный запрос' }, { status: 400 }); }
  if (!validAppearance(value)) return Response.json({ error: 'Неизвестная тема или оформление' }, { status: 400 });
  try { await saveAppearance(value); return Response.json(value, { headers: { 'Cache-Control': 'no-store' } }); }
  catch { return Response.json({ error: 'Не удалось сохранить оформление. Попробуй ещё раз.' }, { status: 500 }); }
}
