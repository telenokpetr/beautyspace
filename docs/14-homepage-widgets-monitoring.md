# Homepage-виджеты, Gatus, noindex и уведомления Maintainerr

Состояние на 18.12.2026, 16:18 (Europe/Saratov).

## Homepage — живые виджеты

`/Volume1/homepage/config/services.yaml` обновлён: к ссылкам добавлены `siteMonitor` и виджеты; `widgets.yaml` — ресурсы NAS. Проверено через API Homepage (`/api/services/proxy?...`), значения реальные:

- Jellyfin `CountV2` / `SessionsV2` → 200; сейчас 0 фильмов/сериалов (данные из медиатеки), пустое воспроизведение.
- Seerr `request/count` → 200; `total:0` (заявок пока нет).
- Radarr `movie` → 200; movies 25, missing 25, wanted 12, have 0; `queue/status` → 200.
- Prowlarr `indexer` → 200, `[]` (индексатор RuTracker ещё не подключён); `indexerstats` → 200.
- qBittorrent `torrents` (через встроенный proxy-обработчик с логином/паролем) → 200, `[]` (раздач пока нет).
- Immich `version_v2` → 3.4.3; `statistics_v2` → 200, photos 0, videos 0, usage 0.
- Resources: `/api/widgets/resources?type=disk&target=%2FVolume1` → 200: btrfs, size ~489 GB, used ~15.5 GB, use 3.18%, mount `/Volume1`; memory → total 3.7 GB, available 1.23 GB; cpu → 200; uptime → 200.

Изменения в `/Volume1/homepage/compose.yaml`: добавлен bind-mount `/Volume1:/Volume1:ro` (для диска в resources); остальное без изменений (`mem_limit 384m`, `cpus 0.5`, порт 192.168.1.111:3001). API-ключи виджетов лежат только в боевом `/Volume1/homepage/config/services.yaml` (владелец uid 1000) и в локальном `C:\Users\Admin\.codex\secrets\homepage-widget-keys.json`; в документацию не переносятся. Для Immich создан отдельный API-ключ «Homepage widget» с правом `server.statistics`. Jellyfin-ключ — тот, что уже был у Seerr (Jellyfin 12.4.0; виджет `version: 2`), Seerr-ключ — `main.apiKey`, Radarr/Prowlarr — их ключи из config.xml.

Нюанс: на NAS имя публичного домена резолвится через роутер в fake-IP (198.18.39.190) и с LAN отдаёт сертификат OpenWrt; поэтому `siteMonitor` для BeautySpace-доменов в Homepage может показывать недоступность, хотя сайт работает (проверено с Windows/WSL напрямую на 188.235.162.201). Для реального uptime смотри Gatus ниже.

## Gatus — uptime-мониторинг

- **UI:** http://192.168.1.111:3002 (LAN). Контейнер `gatus`, образ `ghcr.io/twin/gatus:v5.38.0@sha256:085ed63da963728965d00a3c78aa6167e3bf135218485b893201758e079e8415`, `mem_limit 128m`, `cpus 0.25`, `restart: unless-stopped`.
- **Файлы:** `/Volume1/gatus/compose.yaml`, `/Volume1/gatus/config/config.yaml`, БД `/Volume1/gatus/data/gatus.db` (SQLite). Локальные копии: `infra/gatus/compose.yaml`, `infra/gatus/config.yaml`.
- **13 проверок** каждые 2 минуты: 4 BeautySpace-хоста (Пространство, Витрина, Мероприятия, Кабинет — `/admin`), Jellyfin `/health`, Seerr `/api/v1/settings/public`, Radarr `/ping`, Prowlarr `/ping`, qBittorrent `/`, Maintainerr `/` (ожидается 401), Immich `/api/server/ping`, Dockhand `/api/health`, Homepage `/`.
- Все 13 — success (проверено `GET /api/v1/endpoints/statuses`: 13 из 13). Для BeautySpace проверка идёт на `http://192.168.1.111:18080` с заголовком `Host: <домен>` (LAN-Caddy); так обходится fake-IP/OpenWrt-сертификат роутера. Она проверяет приложение и NAS-прокси, но не публичный TLS-путь Windows Caddy. Публичный HTTPS вручную проверен с Windows/WSL: все 4 домена 200, сертификаты Let's Encrypt.
- Настройки алертов Gatus (email/ntfy) пока не заданы — это только дашборд/история проверок. Для уведомлений о падении можно добавить позже.
- Gatus добавлен ссылкой «Мониторинг доступности» в группу «Система» Homepage.

## noindex для BeautySpace

В Windows-конфиге `C:\Users\Admin\photobooth\memmirror-cms\Caddyfile` (блок четырёх BeautySpace-хостов) добавлена строка `header X-Robots-Tag "noindex, nofollow"`. Конфиг проверен `caddy validate` и перезагружен `caddy reload`. Проверено публичными HTTPS-запросами со SNI на 188.235.162.201 по всем четырём доменам (включая редирект /admin): ответы содержат `X-Robots-Tag: noindex, nofollow`. MemMirror-домен по-прежнему 200. Снять ограничение — удалить строку и повторить reload.

## Maintainerr — уведомления ntfy

- Создан агент **ntfy** (id 1, name «ntfy — предупреждение об удалении»), `enabled: true`, `types: [8]` — **Media About To Be Handled**, `aboutScale: 3` — предупреждать за 3 дня до удаления. Агент подключён к правилу id 1 («Не просмотрено — удаление через 7 дней»): `POST /api/notifications/configuration/connect` → 201; в `/api/rules` у правила notifications с id 1.
- Транспорт: публичный `https://ntfy.sh`, topic (секрет) — `elena-prekrasnaya-delete-a9c01ca52172b31b`. **Ссылка для подписки:** https://ntfy.sh/elena-prekrasnaya-delete-a9c01ca52172b31b (открыть в браузере или добавить в приложение ntfy). Тема сохранена в `C:\Users\Admin\.codex\secrets\maintainerr-ntfy-topic.txt`. Любой, кто знает ссылку, может читать тему — не публиковать; при необходимости сменить topic в настройках агента.
- `POST /api/notifications/test` с новым агентом вернул 201 `Success` (тестовое сообщение отправлено). Реальное удаление сейчас не запускалось; при появлении фильмов в коллекции Maintainerr уведомление приходит до обработки. API Maintainerr — через Basic Auth (`mediaadmin`).
- Maintainerr по-прежнему доступен на http://192.168.1.111:6246 (Basic Auth из `nas-media-access.txt`).

## Sega — геймпад

На 16:18 в `/proc/bus/input/devices` только mini-keyboard и кнопки питания; **геймпад не подключён**, в логе RetroArch только udev-клавиатуры и mini-keyboard. Проверить игру с геймпадом удалённо нельзя — нужно подключить USB/2.4G-геймпад к NAS, после чего перезапустить `nas-sega.service` (RetroArch подхватывает udev-джойстики при старте; hot-plug может не подхватиться). Автозапуск Sega включён ранее.

## BeautySpace — следующий этап

Не начат в этом заходе. Требует отдельной разработки: серверная БД и API вместо localStorage (лиды/контакты/контент), роли и разграничение (владелец/жена/редактор/менеджер/HR), канонические межподдоменные ссылки, затем сборка/деплой. Текущий сайт остаётся дизайн-предпросмотром с noindex.
