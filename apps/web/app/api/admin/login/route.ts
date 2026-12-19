import { cookies } from 'next/headers';
import { checkPassword, cookieName, createSession, sameOrigin, secureCookie } from '../../../../lib/auth.server';
import { requestSource, takeAttempt } from '../../../../lib/database.server';
import { readJson } from '../../../../lib/request.server';
export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: 'Недопустимый источник запроса' }, { status: 403 });
  if (!takeAttempt('login:' + requestSource(request), 10)) return Response.json({ error: 'Слишком много попыток. Попробуй через минуту.' }, { status: 429 });
  if (!process.env.ADMIN_PASSWORD_HASH || !process.env.ADMIN_SESSION_SECRET) return Response.json({ error: 'Вход ещё не настроен на сервере' }, { status: 503 });
  let value: { password?: unknown };
  try { value = await readJson(request) as { password?: unknown }; } catch { return Response.json({ error: 'Некорректный запрос' }, { status: 400 }); }
  if (typeof value?.password !== 'string' || value.password.length > 200 || !checkPassword(value.password)) {
    return Response.json({ error: 'Неверный пароль' }, { status: 401 });
  }
  (await cookies()).set(cookieName, createSession(), { httpOnly: true, secure: secureCookie(request), sameSite: 'strict', path: '/', maxAge: 60*60*8 });
  return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
