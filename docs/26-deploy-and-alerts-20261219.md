# 19.12.2026: выкладка сайта, Gatus-алерты и healthcheck

## BeautySpace: свежий образ на NAS

- Из текущего GitHub-коммита `797e248` (с новым дизайном) локально прошли `pnpm typecheck`, `pnpm build`, `scripts/check-backend.mjs`.
- Собран образ `beautyspace/web:0.1.0-20261219` (linux/amd64), ID `sha256:539b469136b6fdb8c7adcaa59711a654ee81fde2fa2c4d3e91a226432ecd4fdf`, размер 392 879 655 байт. Архив: `.artifacts/beautyspace-web-0.1.0-20261219.tar` (96 743 424 байта). Загружен через Docker context `beautyspace-nas`.
- Перед изменениями снята копия `/Volume1/beautyspace/project/infra` в `/Volume1/beautyspace/backups/infra-pre-deploy-20261219-142914`. Старый образ `beautyspace/web:0.1.0-20261218` остался на NAS для отката.
- На NAS из репозитория доставлены также `infra/terramaster/compose.yaml` (монтирует `./Caddyfile.lan`) и `Caddyfile.lan` (доверенный прокси 192.168.1.136, `X-Real-IP`). `docker compose config --quiet` и `caddy validate` прошли.
- В `.env` заменён `BEAUTYSPACE_IMAGE` на новый тег; `docker compose up -d --no-build` пересоздал web и caddy. Оба контейнера запущены, `beautyspace-web-1` healthy.
- Проверено через публичный HTTPS (SNI на 188.235.162.201): все 4 домена отвечают 200/302, `X-Robots-Tag: noindex, nofollow` на месте; вход администратора через публичный API → 200, `/admin` → 200, есть «Хороший день, Елена» и «Дизайн-бук».
- Содержимое `data/app` сохранено (тот же volume); ранее сохранённые тема/дизайн-бук не сбрасывались.

## Gatus → ntfy

- `alerting.ntfy` добавлен во все 13 проверок (`alerts: [{type: ntfy}]`): `https://ntfy.sh`, priority 4, click на http://192.168.1.111:3002. Тема — в `/Volume1/gatus/ntfy-topic.txt` (была заменена 19.12.2026 после публикации старой в публичном GitHub; все отправители переключены на новую).
- `default-alert`: failure-threshold 2 (≈4 минуты при интервале 2 минуты), success-threshold 2, send-on-resolved true, description «Gatus: проверка доступности NAS».
- Конфиг Gatus перечитывает файл сам (hot reload): при записи он перезапускает внутренний сервер, затем снова валидирует 13 endpoint. Это заняло около секунды; контейнер не пересоздавался.
- Проверка алерта: временно добавлен падающий endpoint `TEST ntfy` с threshold 1. В логе `Sending ntfy alert ... has been TRIGGERED`, в топике ntfy получено:
  `title: "Gatus: TEST/TEST ntfy"`, message «An alert has been triggered ... Тест ntfy-уведомления Gatus», priority 4. После этого временный endpoint удалён, снова 13 endpoint и 13/13 success.
- Ограничение: Gatus живёт на NAS; при полном зависании/выключении NAS он сам сообщить не сможет (нужен внешний heartbeat). Для отказа отдельных сервисов, пока NAS работает, уведомления приходят.
- Резервная копия конфига: `/Volume1/gatus/config/config.yaml.bak-before-alerts-20261219`. В `/Volume1/gatus/ntfy-topic.txt` (0600) сохранён topic для healthcheck.

## Healthcheck диска и температур → ntfy

- Скрипт: `/Volume1/media-stack/scripts/nas-healthcheck.py` (локальная копия `infra/media/nas-healthcheck.py`); systemd-юнит и таймер `nas-healthcheck.service` / `nas-healthcheck.timer` (enabled, active; каждые 10 минут, `OnBootSec=4min`).
- Состояние: `/Volume1/media-stack/health-alert-state.json`; при первом запуске создаётся, в норме все issues=false.
- Пороги по умолчанию: свободно на `/Volume1` < **50 ГиБ**, температура CPU (`x86_pkg_temp`) ≥ **85 °C**, температура диска `/dev/sda` (SMART 194) ≥ **50 °C**. Гистерезис 10 ГиБ / 5 °C для снятия; повтор активного уведомления не чаще раза в 6 часов; при нормализации приходит отдельное сообщение. Уведомления — через тот же ntfy topic (JSON POST), priority 4.
- Последний факт: `/Volume1` свободно 439.6 ГиБ из 455.7, CPU 64 °C, диск 35 °C — issues=none.
- Проверка логики: временный state-файл, `HEALTH_CPU_TEMP_C=1` → отправлено «NAS: высокая температура CPU» (60 °C, порог 1 °C); затем с обычным порогом отправлено «… — в норме». Временный state удалён. В топике оба сообщения получены.

## Что ещё осталось

- RuTracker: нужны учётные данные пользователя (в файлах их нет) — подключение через Prowlarr → Indexers → Add → RuTracker.
- Чат с iOS-приложением: отдельная задача, не начата.
- Tailscale: требуется вход пользователя в браузере/аккаунт.
- GitHub Actions: заблокированы биллингом аккаунта GitHub, не кодом.
- По просьбе пользователя регулярные бэкапы сейчас не настраивались.

- После публикации docs/14 в публичном GitHub старая ntfy-тема была скомпрометирована. 19.12.2026 создана новая тема; обновлены Maintainerr (id 1), Gatus и /Volume1/gatus/ntfy-topic.txt. Старые сообщения в старой теме читать нельзя считать приватными; новая ссылка не записывается в репозиторий.
