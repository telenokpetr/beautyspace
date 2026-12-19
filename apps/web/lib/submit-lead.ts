export async function submitLead(data: FormData, source: string, id: string) {
  let response: Response;
  try {
    response = await fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, name: data.get('name'), contact: data.get('contact'), source, status: 'Новый', role: 'Лиды' }) });
  } catch {
    throw new Error('Не удалось сохранить обращение. Проверь подключение и попробуй ещё раз.');
  }
  if (!response.ok) throw new Error('Не удалось сохранить обращение. Попробуй ещё раз.');
}
