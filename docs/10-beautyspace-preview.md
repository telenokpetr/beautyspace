# Публикация дизайн-предпросмотра BeautySpace на TerraMaster

Состояние на 18.12.2026, 14:45 (Europe/Saratov). Впервые развёрнут сайт BeautySpace на NAS `RE-STORAGE` (192.168.1.111). Все четыре домена отвечают по HTTPS. Это по-прежнему **дизайн-предпросмотр**: CRM, формы и публикация контента демонстрационные, серверной базы и ролей пока нет.

## Сборка образа

- Сборка выполнена на рабочем Windows-компьютере в Docker Desktop (`linux/amd64`), из `D:\BeutySpace`.
- Команда: `docker build --platform linux/amd64 -t beautyspace/web:0.1.0-20261218 -f infra/Dockerfile .`
- Next.js 16.5.3: компиляция, TypeScript и генерация 12 страниц прошли. Маршруты: `/`, `/showcase`, `/event`, `/landing`, `/admin`, `/admin/appearance`, `/api/appearance`, `/api/admin/login`, `/api/admin/logout`.
- Образ: `beautyspace/web:0.1.0-20261218`, ID `sha256:d5102bf4dbce66f348338b9ce71664974180795f397f27cc268258450ac6a533`, платформа linux/amd64, 1.03 GB (content 242 MB).
- Архив образа: `D:\BeutySpace\.artifacts\beautyspace-web-0.1.0-20261218.tar` (241 812 480 байт). В образ не попадают `.env*`, `node_modules`, `.next`, `.data` (см. `.dockerignore`); секреты передаются только через `env_file` на NAS.
- Образ загружен в удалённый Docker по контексту: `docker --context beautyspace-nas load --input <архив>`. На NAS виден как `beautyspace/web:0.1.0-20261218`, ID `d5102bf4dbce`. Проверено: пользователь `node` = uid/gid 1000, `.data` принадлежит `node`.

## Запуск на NAS

В `/Volume1/beautyspace/project/infra` (копия `infra/terramaster`):

- создан `.env` (0600) с `BEAUTYSPACE_IMAGE=beautyspace/web:0.1.0-20261218`;
- `docker compose config --quiet` — успешно;
- `docker compose run --rm --no-deps --entrypoint caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile` — `Valid configuration`;
- `docker compose up -d --no-build` — контейнеры `beautyspace-web-1` и `beautyspace-caddy-1` запущены. Web слушает только внутреннюю сеть Composable (порт 3000 не публикуется), health-check `/api/appearance` — healthy.

## Вход и HTTPS

Внешние 80/443 по-прежнему направлены роутером на Windows 192.168.1.136 (существующий проект memmirror-cms). Правила роутера не менялись.

1. **Windows Caddy** (контейнер `memmirror-cms-caddy-1`, файл `C:\Users\Admin\photobooth\memmirror-cms\Caddyfile`): в конец добавлен один блок на четыре punycode-хоста. Он завершает TLS (Let's Encrypt) и проксирует запросы на LAN-Caddy NAS: `reverse_proxy 192.168.1.111:18080` с `header_up Host {host}` и `header_up X-Forwarded-Proto https`. Резервная копия исходного файла: `Caddyfile.bak-before-beautyspace-20261218`.
2. **Caddy на NAS** (`/Volume1/beautyspace/project/infra/Caddyfile`, копия — `infra/terramaster/Caddyfile.lan`): переключён в режим HTTP-маршрутизатора (`auto_https off`, адреса `http://<host>`), потому что публичный TLS теперь на Windows. Сохранены правила: `/→/showcase` для «витрины», `/→/event` для «мероприятий», `/→/admin` для «мое», редирект `/admin` с публичных хостов на «мое». Резервная копия прежнего автономного HTTPS-варианта: `Caddyfile.public-https.orig`.
3. Конфигурации проверены `caddy validate`, Windows Caddy перезагружен через `caddy reload`. Let's Encrypt выпустил сертификаты для всех четырёх имён (действуют до 18.03.2027); продление автоматическое, пока Windows Caddy и перенаправление 80/443 работают. Существующий `memmirrorcms.r-company.shop` после reload отвечает 200.

Публичные адреса (IDN, в браузере — кириллицей):

| Адрес | Что отдаёт |
|---|---|
| https://пространство.елена-прекрасная.рф | главная сайта (`/`) |
| https://витрина.елена-прекрасная.рф | `/showcase` |
| https://мероприятия.елена-прекрасная.рф | `/event` |
| https://мое.елена-прекрасная.рф | 302 → `/admin`, защищённый кабинет |

Punycode для справки: `xn--80ae6acdbhbidhe`, `xn--80adsazqn`, `xn--e1aganlgfct3kc`, `xn--e1ang` + `.xn----7sbbavac4bevfuncq0u.xn--p1ai`.

## Проверки после запуска и после перезагрузки NAS

NAS перезагружен 18.12.2026 в 14:36:10. После загрузки:

- `beautyspace-docker.service`, `nas-sega.service`, `media-catalog.timer`, `media-space-guard.timer` — active/enabled;
- запущены все 9 контейнеров: `beautyspace-web-1` (healthy), `beautyspace-caddy-1`, `nas-sega`, `nas-media-jellyfin-1` (healthy), `nas-media-maintainerr-1` (healthy), `nas-media-media-gateway-1`, `nas-media-prowlarr-1`, `nas-media-qbittorrent-1`, `nas-media-radarr-1`;
- все четыре домена: ожидаемые коды (200/302), корректные сертификаты Let's Encrypt, заголовок страницы «Елена Прекрасная · Beauty Space»;
- `/api/appearance` после перезагрузки вернул сохранённое значение; `appearance.json` лежит в `/Volume1/beautyspace/data/app` (uid 1000, 0600).

Проверки входа через публичный HTTPS с SNI на внешний IP:

- гость на `/admin` получает страницу входа (input type=password);
- POST `/api/admin/login` с чужим Origin → 403 «Недопустимый источник запроса»;
- POST с `Origin: https://мое…` и верным паролем → 200 `{"ok":true}`; cookie `bs_admin` имеет `Secure; HttpOnly; SameSite=strict; Max-Age=28800`;
- с этой cookie `/admin` и `/admin/appearance` → 200 без формы входа;
- сохранение оформления (PUT `/api/appearance`) создало `appearance.json`; после `docker restart beautyspace-web-1` и после перезагрузки NAS значение сохранилось (`{"theme":"dim","decoration":"new-year"}`).

## Ограничения предпросмотра

- Демо-формы пишут в `localStorage` браузера; между поддоменами эти данные не общие. Реальные заявки с витрины в кабинет не попадают — серверной CRM/БД пока нет.
- Тексты, товары, события и контакты демонстрационные; публикация контента и Telegram/ВК не подключены.
- Часть ссылок приложения относительная; каноническая междоменная навигация не доведена (см. [07-server-handoff.md](07-server-handoff.md)).
- Сайт зависит от Windows-компьютера: он обслуживает внешние 80/443 и держит Caddy. Если компьютер/его Docker выключен, сайт недоступен. Отказоустойчивой схемы нет.
- Индексация поисковиками специально не отключалась; для закрытого предпросмотра стоит добавить `X-Robots-Tag: noindex` (не настроено).

## Откат

1. Windows: вернуть `Caddyfile.bak-before-beautyspace-20261218` на место `Caddyfile`, выполнить `docker exec memmirror-cms-caddy-1 caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile`.
2. NAS: `cd /Volume1/beautyspace/project/infra && docker compose down` (без `-v`, тома не удалять).
3. При необходимости вернуть `Caddyfile.public-https.orig` вместо `Caddyfile` на NAS.
4. Обновление: собрать новый образ с новым тегом, загрузить на NAS, поменять `BEAUTYSPACE_IMAGE` в `.env`, `docker compose up -d --no-build`. Старый образ оставить для отката.

## Файлы в проекте

- `infra/terramaster/Caddyfile.lan` — действующая LAN-конфигурация Caddy на NAS.
- `infra/media/nas-sega.service` — systemd-юнит автозапуска RetroArch.
- `infra/Dockerfile`, `infra/terramaster/compose.yaml` — сборка и запуск (не менялись).
- `docs/09-nas-media-and-sega.md` — медиастек, Sega, автозапуск и ограничение по звуку.
