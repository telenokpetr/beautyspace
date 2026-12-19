# Seerr и Homepage на TerraMaster

Состояние на 18.12.2026, 15:42 (Europe/Saratov). NAS `RE-STORAGE` 192.168.1.111.

## Seerr

- **Адрес:** http://192.168.1.111:5055 (порт только LAN-IP; наружу не пробрасывался).
- **Вход:** через Jellyfin-аккаунт `mediaadmin` (пароль — в `C:\Users\Admin\.codex\secrets\nas-media-access.txt`, блок jellyfin). При первом входе создан owner Seerr: email `admin@beautyspace.local`, displayName `mediaadmin`, user id 1, права админа. Локальный пароль Seerr не задавался: вход через Jellyfin API (`POST /api/v1/auth/jellyfin` с `{username,password}` без `hostname`).
- **Версия:** `ghcr.io/seerr-team/seerr:v3.5.2@sha256:aadee014b40e28cf9aa4928bc9d1183a6eb08f8c44d543cddc9efdcb16549be2`.
- **Стек:** `/Volume1/seerr/compose.yaml`, конфиг `/Volume1/seerr/config` (владелец 1000:1000). Контейнер `seerr`: `init: true`, user `1000:1000`, TZ `Europe/Samara`, `PORT=5055`, `mem_limit 512m`, `cpus 1.0`, `cap_drop: ALL`, `no-new-privileges`, healthcheck `wget .../api/v1/settings/public`, restart unless-stopped. Фактически ~228 МиБ RAM.
- **Настройка:** `POST /api/v1/auth/jellyfin` с hostname 192.168.1.111:8096 (Jellyfin, `useSsl:false`, `serverType:2`) → 200 и cookie сессии; затем `POST /api/v1/settings/initialize` → 200. `/api/v1/settings/public` → `initialized:true`, `mediaServerType:2`. Если после настройки снова вызвать `/auth/jellyfin` **с hostname**, Seerr отвечает 500 `Jellyfin hostname already configured`; для повторного входа нужно передавать только `{username,password}` (проверено: 200, cookie).
- **Radarr подключён:** `POST /api/v1/settings/radarr`, id 0 (первый), name `Radarr`, hostname 192.168.1.111, port 7878, useSsl false, профиль качества `HD-1080p` (id 4), root `/data/movies`, `is4k:false`, `isDefault:true`, `minimumAvailability:'released'`, `syncEnabled:true`, `preventSearch:false`. API-ключ Radarr взят из `/Volume1/media-stack/config/radarr/config.xml` и хранится в конфиге Seerr. Перед созданием `POST /api/v1/settings/radarr/test` → 200. `GET /api/v1/settings/radarr` → 1 инстанс.
- **Библиотека Jellyfin:** `POST /api/v1/settings/jellyfin/library/sync` вернул `Movies` (`f137a2dd21bbc1b99aa5c0f6bf02a805`, type movie); она была выключена по умолчанию и включена через `PUT .../library/{id}` с `{"enabled":true}` → 200.
- 18.12.2026 (в отчёте 09) было записано, что автоматических загрузок нет без RuTracker. Seerr теперь даёт интерфейс заявок; фактический поиск/загрузка по-прежнему требует подключённого индексатора RuTracker в Prowlarr.

## Homepage

- **Адрес:** http://192.168.1.111:3001 (LAN-IP; порт 3001 → контейнерный 3000).
- **Версия:** `ghcr.io/gethomepage/homepage:v2.10.0@sha256:4bc3722255a9265326a963ec0897fd4281a3431f7506e0b4f72dd51187f2242f`.
- **Стек:** `/Volume1/homepage/compose.yaml`, конфиги `/Volume1/homepage/config` (uid/gid 1000). Контейнер `homepage`: PUID/PGID 1000, `HOMEPAGE_ALLOWED_HOSTS=192.168.1.111:3001,localhost:3000,127.0.0.1:3000`, `mem_limit 384m` (поднят с 256m, т.к. usage дошёл до 187/256 МиБ), `cpus 0.5`, restart unless-stopped. Docker socket в Homepage не монтировался.
- **Конфигурация:** `settings.yaml` — тёмная тема, заголовок «BeautySpace · Дом», язык ru, группы; `services.yaml` — ссылки: BeautySpace (Пространство, Витрина, Мероприятия, Кабинет), Медиатека (Jellyfin, Seerr, Radarr, Prowlarr, qBittorrent/VueTorrent, Maintainerr), Фото (Immich), Система (Dockhand, TOS). `widgets.yaml` — часы и поиск DuckDuckGo; `bookmarks.yaml` — пусто. Иконки сервисов — стандартные имена dashboard-icons; проверить, что все отображаются, в браузере (на странице названия присутствуют).
- **Проверка:** HTTP 200, в отданном HTML найдены BeautySpace/Jellyfin/Seerr/Immich/Dockhand, контейнер healthy. `docker compose config --quiet` OK.

## Память

После установки Immich + Seerr + Homepage: `free -m` примерно used 1975 МиБ, available 1278 МиБ, swap 975/1950 МиБ. `docker stats`: homepage ~187 МиБ/384, seerr ~228 МиБ/512, immich_server ~503 МиБ/1536, immich_postgres ~95 МиБ/768, immich_redis ~18 МиБ/128. 4 ГБ RAM почти исчерпаны — новые тяжёлые сервисы без апгрейда RAM не ставить; ML Immich остаётся выключен.

## Откат/обслуживание

```sh
cd /Volume1/seerr && docker compose down       # без -v; конфиг сохраняется
cd /Volume1/homepage && docker compose down
docker compose ps && docker compose logs --tail 50
```

Обновление — сменить тег/дайджест в compose, `docker compose pull && docker compose up -d`. Для Seerr перед обновлением желательно сохранить `/Volume1/seerr/config` (SQLite `db/database.sqlite`, `settings.json`). Для Homepage — только YAML-конфиги. Локальные копии: `infra/seerr/compose.yaml`, `infra/homepage/compose.yaml`, `infra/homepage/config/*`.
