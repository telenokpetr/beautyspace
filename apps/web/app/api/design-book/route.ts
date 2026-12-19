import { db } from '../../../lib/database.server';
import { isAdmin, sameOrigin } from '../../../lib/auth.server';
import { readJson } from '../../../lib/request.server';
import { initialDesignBook, validDesignBook } from '../../../lib/design-book';
function current() {
  db().exec('CREATE TABLE IF NOT EXISTS design_book (id INTEGER PRIMARY KEY CHECK(id=1), version INTEGER NOT NULL, content TEXT NOT NULL)');
  db().prepare('INSERT OR IGNORE INTO design_book VALUES (1,1,?)').run(JSON.stringify(initialDesignBook));
  const row = db().prepare('SELECT version,content FROM design_book WHERE id=1').get() as {version:number;content:string};
  return {version:row.version,book:JSON.parse(row.content)};
}
export async function GET() {
  if (!await isAdmin()) return Response.json({error:'Требуется вход администратора'},{status:401});
  return Response.json(current(),{headers:{'Cache-Control':'no-store'}});
}
export async function PUT(request: Request) {
  if (!await isAdmin()) return Response.json({error:'Требуется вход администратора'},{status:401});
  if (!sameOrigin(request)) return Response.json({error:'Недопустимый источник'},{status:403});
  let value;
  try {
    // 7 fields × 2500 UTF-16 units plus title/subtitle fit in 128 KiB even after JSON escaping.
    value = await readJson(request, 128 * 1024) as {book:unknown;version:number};
  } catch (error) {
    const tooLarge = error instanceof Error && error.message === 'Request too large';
    return Response.json({error: tooLarge ? 'Текст дизайн-бука слишком большой' : 'Некорректный запрос'},{status: tooLarge ? 413 : 400});
  }
  if (!value || !Number.isSafeInteger(value.version) || !validDesignBook(value.book)) return Response.json({error:'Проверь поля дизайн-бука'},{status:400});
  current();
  const result = db().prepare('UPDATE design_book SET content=?,version=version+1 WHERE id=1 AND version=?').run(JSON.stringify(value.book),value.version);
  if (!result.changes) return Response.json({error:'Дизайн-бук изменён в другом окне. Скопируй свои правки и загрузи сохранённую версию.'},{status:409});
  return Response.json({book:value.book,version:value.version+1},{headers:{'Cache-Control':'no-store'}});
}
