# Логирование и профилировщик (19.12.2026)

## Что сделано

### Структурные логи приложения

- `apps/web/proxy.ts` (Next 16 Proxy) для каждого запроса (кроме статики) создаёт UUID `requestId`, кладёт его в заголовок запроса к приложению и в ответ `x-request-id`, пишет событие `http.request` (`method`, `path`, `requestId`).
- `apps/web/lib/logger.server.ts` пишет JSONL в `${BEAUTYSPACE_DATA_DIR}/logs/app-YYYY-MM-DD.jsonl` (на NAS — `/Volume1/beautyspace/data/app/logs/app-YYYY-MM-DD.jsonl`). Дневная ротация, хранение 14 дней; настройки — `BEAUTYSPACE_LOG_LEVEL` (`debug|info|warn|error`, по умолчанию `info`) и `BEAUTYSPACE_LOG_RETENTION_DAYS`.
- Поля строки: `ts`, `level`, `event`, `requestId` (если есть контекст), затем безопасные поля события. Query-строка, тело запроса, cookie и заголовок Authorization не логируются.
- `apps/web/instrumentation.ts` — Next `onRequestError`: необработанные серверные ошибки попадают в тот же JSONL как `request.error` с `requestId`, `path`, `method`, `routePath`, `routeType`, `message`, `digest`, `stack` (до 4000 символов).
- Caddy access log (`format json`) — в `/Volume1/beautyspace/data/app/logs/caddy-access.log`: статус, длительность, клиент, URI. Ротация 10 МиБ × 10 файлов. Caddy по умолчанию редактирует Cookie/Authorization. Docker-логи web и caddy ограничены local-драйвером 10 МиБ × 5.

Пример строки приложения:

```json
{"ts":"2026-12-19T11:12:28.256Z","level":"info","event":"http.request","method":"GET","path":"/api/appearance","requestId":"be38c995-f963-4aaa-8e93-939f5b475961"}
```

### Профилировщик

- Страница: **`/admin/diagnostics`** (ссылка «▤ Диагностика» в сайдбаре кабинета и оформления). Показывает Node, uptime, RSS/Heap, loadavg, свободную память, последние строки логов, файлы профилей.
- API: `GET /api/admin/diagnostics` — статус, до 500 последних строк лога, список профилей; `?download=<name>` — скачать профиль (только admin и только имена из белого списка). `POST /api/admin/diagnostics` с `{"action":"cpu","seconds":30}` (5–120 секунд) или `{"action":"heap"}` — только admin + same-origin.
- CPU-профиль снимается встроенным `node:inspector` самого Next-процесса, по таймеру; результат — `.cpuprofile` в `/Volume1/beautyspace/data/app/profiles/`. Открывать в Chrome DevTools → Performance.
- Heap snapshot — `.heapsnapshot` там же; открывать в Chrome DevTools → Memory. Файл большой (в тесте 76.6 МБ) и на время снятия блокирует event loop; снимать вручную.
- Файлы профилей автоматически не удаляются. Для очистки: `rm /Volume1/beautyspace/data/app/profiles/<имя>`.

## Найденный попутно баг входа (исправлен)

При нажатии Enter в поле пароля **до гидратации** React-форма отправлялась нативно GET-запросом, и пароль попадал в URL (`/admin?password=...`), а значит — в логи сервера/прокси. Добавлен `method="post"` у формы входа; теперь даже ранняя отправка не выносит пароль в URL. После гидратации работает обычный обработчик и вход. Проверено отдельным тестом: ранний Enter → URL `/admin` без пароля.

## Проверка (локально, чистая временная БД)

- `pnpm typecheck`, production build, `check-backend.mjs` — PASS; полный браузерный прогон — 129/129.
- Интеграционный тест диагностики: `x-request-id` есть у страницы и API; без входа `/api/admin/diagnostics` → 401; страница `/admin/diagnostics` загружается; CPU-профиль на 5 секунд → 202, через 6.5 с `done`, файл 53 КБ, скачивается и парсится как `.cpuprofile`; heap snapshot → 76.6 МБ; в дневном JSONL 27 строк, в них есть `requestId` страницы и API, события `profile.cpu.start/done`.
- После тестов временная БД удалена; production-база не затрагивалась.

## Ограничения

- Это не OpenTelemetry и не распределённый трейсинг — только JSONL + request ID; корреляция с Caddy-логом подтверждена: `x-request-id` приходит в `resp_headers` Caddy JSON и совпадает с `requestId` в `app-*.jsonl`.
- Профилируется только основной поток Node; запросы к SQLite отдельно не инструментированы.
- Caddy access log хранит полный URI с query; секреты в query не передавать. Заголовки Cookie/Authorization Caddy редактирует по умолчанию.
- Проверка UI страницы диагностики делалась в Chrome (Playwright); профиль открывать в Chrome DevTools — ручной шаг.

## Деплой на NAS

- Собран и загружен образ `beautyspace/web:0.1.2-20261219` (sha256 `808c748b294e1cb22180bc0bbcdbf568eea579e677c13c39eb50b5122cc24b6e`); `.env` переключён на него, web healthy, Caddy запущен, `caddy validate` прошёл.
- В `compose.yaml` добавлены лимиты Docker-логов (local, 10 МиБ × 5) и volume `/Volume1/beautyspace/data/app/logs:/logs` для Caddy. Бэкап прежних `compose.yaml`, `Caddyfile.lan`, `.env`: `/Volume1/beautyspace/backups/infra-pre-logging-20261219`.
- На живом сайте проверено: ответ `/admin` содержит `x-request-id: 007898bf-7191-4cf0-9d47-c737e05c5d90`; такая же строка `/admin` есть в `app-2026-12-19.jsonl`; Caddy-запись `/admin` имеет `resp_headers.X-Request-Id` с тем же ID. Access log содержит `status` и `duration`.
- Живой API диагностики: login 200, GET 200 (Node v24.24.0, RSS 99.8 МБ), POST CPU 5 секунд → 202, через 7 секунд job done; создан `cpu-20261219T1118519-2bdda6df.cpuprofile` (51.7 КБ) и виден в списке профилей. Это тестовый профиль; его можно скачать со страницы диагностики.
