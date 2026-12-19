Медиастек установлен на TerraMaster в `/Volume1/media-stack`.

Подробное состояние, адреса панелей, правила IMDb, хранения, Sega, ограничения звука и порядок переноса: [отчёт](../../docs/09-nas-media-and-sega.md).

Эти файлы описывают уже настроенный NAS. Compose сам по себе не создаёт защищённые учётные записи и не заменяет первоначальную настройку API. Секреты и базы приложений находятся только на NAS и в зашифрованных резервных копиях.

Обслуживание через `ssh beautyspace-nas`:

```sh
cd /Volume1/media-stack
docker compose ps
docker compose up -d
systemctl list-timers media-catalog.timer media-space-guard.timer
# Sega/RetroArch: автозапуск при загрузке NAS — nas-sega.service (enabled).
systemctl status nas-sega.service
systemctl start nas-sega.service     # вернуть меню после ручного выхода из RetroArch
systemctl stop nas-sega.service      # остановить эмулятор
# Офлайн-снимок медиаконфигураций с последующим запуском приложений.
bash scripts/backup-config.sh
```

Юнит лежит в `/Volume1/media-stack/systemd/nas-sega.service` и продублирован в этом каталоге (`nas-sega.service`). Он запускается после `beautyspace-docker.service`. После ручного выхода из RetroArch контейнер останавливается и сам не перезапускается — нужен `systemctl start nas-sega.service`.

Звук в TOS недоступен на уровне ядра: нет ни `/dev/snd`, ни модулей `snd_*`, ни ALSA в `/proc/kallsyms`. Подробнее — в [отчёте 09](../../docs/09-nas-media-and-sega.md).

Сборка образа эмулятора с Windows через настроенный Docker context:

```powershell
docker --context beautyspace-nas build -t nas-sega:ubuntu24.04 -f infra/media/Sega.Dockerfile infra/media
```

RuTracker пользователь подключит позднее в Prowlarr. Входящие интернет-порты для этих приложений не открывались.

Веб-интерфейс qBittorrent на порту 8085 — VueTorrent v2.39.0 (альтернативный WebUI включён в настройках qBittorrent; файлы в `/Volume1/media-stack/config/qbittorrent/vuetorrent`). Подробности и откат — в [отчёте 11](../../docs/11-dockhand-vuetorrent.md).
