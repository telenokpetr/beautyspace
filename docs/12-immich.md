# Immich на TerraMaster

Состояние на 18.12.2026, 15:34 (Europe/Saratov). NAS `RE-STORAGE` 192.168.1.111, TOS 6.0.794, 4 ГБ RAM, HDD.

## Доступ

- Адрес: **http://192.168.1.111:2283** (порт привязан только к LAN-IP NAS, наружу не пробрасывался).
- Первый администратор создан: email `admin@beautyspace.local`, имя `BeautySpace Admin`, пароль — в `C:\Users\Admin\.codex\secrets\immich-access.txt` и `/Volume1/immich/admin-access.txt` (0600). При создании Immich выставил `shouldChangePassword: true`; email/пароль лучше сменить в настройках профиля. Мастер онбординга (`isOnboarded: false`) пользователь проходит сам при первом входе.
- Версия сервера: **v3.4.3** (последний релиз на 16.12.2026). API `/api/server/version` → 3.4.3; `/api/server/config` → `isInitialized: true`.

## Состав стека

Каталог: `/Volume1/immich`.

| Файл/каталог | Назначение |
|---|---|
| `docker-compose.yml` | рабочий compose (официальный v3.4.3 с правками для NAS) |
| `docker-compose.official-v3.4.3.yml` | исходный официальный compose (sha256 `1455e3f4…f0a564`) |
| `example.official-v3.4.3.env` | исходный example.env (sha256 `dda820ce…c6b210`) |
| `.env` (0600) | `UPLOAD_LOCATION=/Volume1/immich/library`, `DB_DATA_LOCATION=/Volume1/immich/postgres`, `TZ=Europe/Samara`, `IMMICH_VERSION=v3.4.3`, случайный `DB_PASSWORD` (32 букв/цифр), `DB_USERNAME=postgres`, `DB_DATABASE_NAME=immich` |
| `library/` | оригиналы, миниатюры, загруженные файлы Immich |
| `postgres/` | PostgreSQL + VectorChord/pgvector |
| `admin-access.txt` (0600) | логин первого администратора |

Запущены три контейнера (все healthy):

- `immich_server` — `ghcr.io/immich-app/immich-server:v3.4.3`, порт 2283, `mem_limit 1536m`, `cpus 2.0`;
- `immich_postgres` — `ghcr.io/immich-app/postgres:14-vectorchord0.4.3-pgvectors0.2.0@sha256:bcf63357191b76a916ae5eb93464d65c07511da41e3bf7a8416db519b40b1c23`, `mem_limit 768m`, `cpus 1.0`, `DB_STORAGE_TYPE: HDD`, `shm_size: 128mb`;
- `immich_redis` — `docker.io/valkey/valkey:9@sha256:418652cfb58ef879d4978c33553735d7147016032d5aefaa14c828e611eb9dfd`, `mem_limit 128m`, `cpus 0.25`.

`MACHINE_LEARNING` **не запущен**. В официальном compose блок `immich-machine-learning` переведён в профиль `ml` (`profiles: ["ml"]`), поэтому обычный `docker compose up -d` его не поднимает. Это официально рекомендуемый режим для 4 ГБ RAM ([Immich Requirements](https://docs.immich.app/install/requirements/)): без ML недоступны умный поиск (CLIP) и распознавание лиц, но загрузка/просмотр/альбомы/карта работают. Позже включить: `cd /Volume1/immich && docker compose --profile ml up -d immich-machine-learning` — на 4 ГБ это даст сильную нагрузку/swap, не рекомендуется без увеличения RAM. В профиле ML предусмотрен `mem_limit: 1g`, `cpus: 1.0`.

Первый старт: миграции БД ~30 сек, импорт 229 324 геоданных ~40 сек; сервер первые секунды перезапускался при ещё не готовой БД (restart: always), потом healthy. Админ создан через `POST /api/auth/admin-sign-up` (email, name, password); вход `POST /api/auth/login` → 201 и accessToken. Не оставлять `admin-sign-up` открытым: пользователь уже создан, повторный запрос отклоняется.

## RAM и ограничения

- 4 ГБ RAM — ниже официального минимума Immich (6 ГБ, рекомендуется 8); официально допускается только с отключённым ML.
- После загрузки и метаданных: `immich_server` ~964 МиБ / лимит 1536 МиБ, `immich_postgres` ~92 МиБ / 768 МиБ, `immich_redis` ~19 МиБ / 128 МиБ. `free`: used ~2.07 ГБ, available ~1.2 ГБ, swap занято ~706 МиБ из 1.9 ГБ. Первый вариант лимитов (1 ГБ сервер / 512 МиБ БД) был почти исчерпан → лимиты подняты; следить за swap и OOM.
- Не запускать тяжёлый параллельный импорт, видеотранскодирование и ML одновременно. При нехватке RAM первым стоит отключать ML (уже выключен) или переносить Immich на более мощный сервер.
- Резервное копирование Immich (дамп PostgreSQL + `library`) в существующие скрипты пока **не включено** — сделать отдельно; без этого восстанавливать только фото нельзя (нужна БД).

## Команды

```sh
cd /Volume1/immich
docker compose ps
docker compose logs --tail 50 immich_server
docker compose up -d                 # перезапуск/обновление без ML
docker compose down                  # НЕ с -v: -v удалит данные
docker compose config --quiet
```

Обновление: выгрузить новый официальный `docker-compose.yml` соответствующего релиза, сверить изменения с нашим (лимиты, профиль ML, привязка порта), обновить `IMMICH_VERSION` в `.env`, `docker compose pull && docker compose up -d`. Перед обновлением сделать дамп БД.

## Файлы для проекта

Локальная копия compose — `infra/immich/docker-compose.yml` (без секретов; значения из `.env` подставляются на NAS). Пароль БД хранится только в `/Volume1/immich/.env` (0600).
