# Dockhand, VueTorrent и конфликт двух Docker Engine

Состояние на 18.12.2026, 15:25 (Europe/Saratov). NAS `RE-STORAGE` 192.168.1.111.

## Важно: TOS Docker Engine и Docker Manager

18.12.2026 в 14:42 на NAS появились установленные через Центр приложений TOS **Docker Engine 27.2.1** и **Docker Manager 2.1.005** (`/Volume1/@apps/DockerEngine`, `/Volume1/@apps/docker`). У них свой `dockerd` с data-root `/Volume1/@apps/DockerEngine/DockerData`, пустой (контейнеров нет). При запуске и при каждой загрузке TOS их init-скрипты поднимают второй Docker и **перехватывают `/var/run/docker.sock`**. После этого:

- `docker ps` показывает пустой список (это TOS-движок, а не наш);
- наш ручной Docker (`beautyspace-docker.service`) остаётся активен, но его сокет по тому же пути больше недоступен;
- запуск второго `dockerd` сбрасывает сетевые мосты и iptables ручного Docker — контейнеры остаются живы, но перестают отвечать (сайт 502, панели недоступны).

Данные не пострадали: все постоянные каталоги — bind-mount на `/Volume1/...`. Восстановление: остановить TOS-службы `DockerEngine.service` и `docker.service`, перезапустить `beautyspace-docker.service`, затем перезапустить контейнеры стеков (`docker compose restart` в `/Volume1/media-stack` и `/Volume1/beautyspace/project/infra`, отдельно `dockhand` и `nas-sega.service`) — контейнеры заново создают veth/endpoint и сеть работает.

После перезагрузки 15:18 TOS снова запустил DockerEngine, поэтому его автозапуск отключён: симлинки переименованы:

- `/etc/init.d/DockerEngine` → `/etc/init.d/DockerEngine.disabled-20261218`
- `/etc/init.d/docker` → `/etc/init.d/docker.disabled-20261218`

После этого выполнена контрольная перезагрузка в 15:21:53: `DockerEngine.service` и `docker.service` inactive, работает только наш `dockerd` 29.10.2, все 10 контейнеров (включая `nas-sega` и `dockhand`) поднялись сами. **Docker Manager из Центра приложений сейчас выключен. Не запускать его и не переустанавливать, пока не будет решено переходить на штатный движок целиком.** Если переходить — сначала спланировать перенос стеков, затем вернуть init-скрипты.

Проверка после загрузки:

```sh
systemctl is-active beautyspace-docker.service nas-sega.service DockerEngine.service docker.service
docker ps --format '{{.Names}} {{.Status}}'
ls -la /var/run/docker.sock
```

Ожидаем: active/active/inactive/inactive; сокет принадлежит нашему dockerd; 10 контейнеров.

## Dockhand

- Адрес в LAN: **http://192.168.1.111:3250** (порт опубликован только на LAN-IP NAS, наружу не пробрасывался).
- Версия: `fnsys/dockhand:v1.0.61` (закреплён digest `sha256:c6ea8aaa6e07625af5eedc4ccabd69527ae7e76e13c6afe25e38c4819cd96f80`; в образе — `PUID/PGID=1001`, healthcheck есть).
- Файл: `/Volume1/dockhand/compose.yaml` (копия — `infra/dockhand/compose.yaml`), данные — `/Volume1/dockhand/data`. Переменная `DATA_DIR=/Volume1/dockhand/data`, в контейнер смонтированы `/var/run/docker.sock` и `/Volume1:/Volume1` (те же пути, что на хосте, иначе функции стэков не увидят compose-файлы). Ресурсы: 384 MB RAM, 1 CPU, лог local 10 MB×3, `restart: unless-stopped`.
- Первый запуск был без авторизации; создан администратор **login `bsadmin`**, пароль — в `C:\Users\Admin\.codex\secrets\dockhand-access.txt` и в `/Volume1/dockhand/admin-access.txt` (0600). Authentication включена, без входа `/api/users` → 401. (Первый сгенерированный пароль не сохранился в переменной между вызовами; пользователь и настройка были сброшены в SQLite, затем создан заново. Пароль в отчёте не приводится.)
- Добавлено окружение **«RE-STORAGE (local Docker)»** (id 1): connection type `socket`, socket path `/var/run/docker.sock`, public IP `192.168.1.111`. Dockhand видит 10 контейнеров и 10 стэков; проверить можно после входа: API `/api/containers?env=1`.
- Что умеет: контейнеры (старт/стоп/рестарт, логи, терминал, файлы), compose-стэки, образы/сканирование CVE, обновления, расписания, Restic-бэкапы. Free edition — все аутентифицированные пользователи админы. Наружу не публиковать без VPN.
- Обновление: сменить тег/дайджест в `/Volume1/dockhand/compose.yaml`, `docker compose up -d`. В Dockhand есть встроенная проверка обновлений, но compose-файл пока держит `v1.0.61` вручную.

Минимальные команды:

```sh
cd /Volume1/dockhand
docker compose config --quiet
docker compose up -d
docker logs dockhand --tail 30
```

## VueTorrent

- Адрес тот же: **http://192.168.1.111:8085** — qBittorrent теперь отдаёт интерфейс VueTorrent (title `VueTorrent`), логин/пароль те же (`mediaadmin`, файл `C:\Users\Admin\.codex\secrets\nas-media-access.txt`). API/автоматизация Radarr не менялись: используется WebAPI qBittorrent.
- Установка: скачан официальный релиз **v2.39.0** `vuetorrent.zip` (SHA-256 `56467ba6a88c9a5e48ebdfc97e6d6c4ffd93cf9d17961faaa1b323db00d20994`, 5 573 644 байт) с GitHub, распакован в `/Volume1/media-stack/config/qbittorrent/vuetorrent` (вид из контейнера `/config/vuetorrent`: `public/`, `version.txt`). Владелец файлов — uid/gid 1000, host-путь входит в существующий bind-mount `/config`.
- В qBittorrent v5.3.1 через `/api/v2/app/setPreferences` включено: `alternative_webui_enabled=true`, `alternative_webui_path=/config/vuetorrent`; в `qBittorrent.conf` появились `AlternativeUIEnabled=true`, `RootFolder=/config/vuetorrent`. WebUI перезапускался и NAS перезагружался — настройка сохранилась.
- Docker-образ qBittorrent не пересобирался, TPK VueTorrent с tmnascommunity не ставился (он рассчитан на нативный qBittorrent). Обновление: скачать новый релиз, проверить, что внутри верхний каталог `vuetorrent/`, и распаковать в тот же путь (старую папку сохранить/переименовать), затем обновить страницу (Ctrl+F5).
- Откат: в qBittorrent API поставить `alternative_webui_enabled=false` (или удалить `False` в конфиге) и перезапустить контейнер.
- Та же операция выполнялась через Python API: qBittorrent после рестарта отвечает 200 на `/` с VueTorrent и 200 на его JS-ассеты; логин API → 204.

## Что стоит помнить

- Оба приложения — сторонние; Dockhand лицензирован BSL 1.1 (бесплатно для homelab), в версии 1.0.61. Установленная версия новее всех известных CVE-обсуждений (auth bypass до 1.0.58 включительно).
- В TOS App Center по-прежнему числятся установленными Docker Engine и Docker Manager. Их автозапуск отключён переименованием init-скриптов; обновление/переустановка TOS-приложения может вернуть симлинки.
- После всех манипуляций контрольная перезагрузка 15:21:53 прошла штатно; сайт BeutySpace, Jellyfin, qBittorrent/VueTorrent, Dockhand и Sega отвечают.
