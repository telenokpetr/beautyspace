# Sega на ТВ: запуск с Homepage по LAN

19.12.2026.

## Автозапуск отключён

- `systemctl disable nas-sega.service` — юнит остался в `/etc/systemd/system/nas-sega.service` для ручного запуска, но симлинк из `multi-user.target.wants` удалён.
- У контейнера `nas-sega` RestartPolicy `no`, поэтому после перезагрузки NAS эмулятор сам не стартует.
- `systemctl start nas-sega.service` / `systemctl stop nas-sega.service` работают как раньше (Type=oneshot, RemainAfterExit=yes).
- После проверки 19.12.2026 эмулятор оставлен запущенным; чтобы выключить его сейчас — нажать «Остановить Sega» на пульте или `systemctl stop nas-sega.service`. После следующей перезагрузки/остановки сам не поднимется.

## Пульт в Homepage

- В Homepage → группа «Система» добавлена карточка **Sega RetroArch** (`http://192.168.1.111:3010`, описание «Запуск эмулятора на ТВ», `siteMonitor /health`). Карточка открывает пульт (Homepage по умолчанию открывает сервисы в новой вкладке).
- Пульт: `http://192.168.1.111:3010/` — показ состояния, кнопка «Запустить Sega на ТВ» или «Остановить Sega», автообновление статуса, ссылка обратно в Homepage. Запуск переключает TV на HDMI (openvt `-s` в команде RetroArch).
- Файлы: `/Volume1/media-stack/scripts/sega-control.py` (локальная копия `infra/media/sega-control.py`), `/Volume1/media-stack/systemd/nas-sega-control.service` и `/etc/systemd/system/nas-sega-control.service` (копия `infra/media/nas-sega-control.service`).
- Юнит `nas-sega-control.service` — simple, enabled, active, `Restart=on-failure`, `MemoryMax=64M`, фактически ~13 МБ, слушает только `192.168.1.111:3010`; HTTP-сервер на стандартной библиотеке Python без внешних зависимостей. Он сам НЕ запускает RetroArch при старте — только отдаёт страницу.
- Безопасность: POST `/start` и `/stop` требуют случайный токен, который выдаётся в HTML-форме (без токена → 403); GET только читает статус/страницу; наружу порт не пробрасывался, доступ только LAN. Порт 3010 открыт на LAN-интерфейсе NAS, TOS firewall его пропускает.
- `/health` → 200 `ok` (HEAD поддерживается для siteMonitor), `/api/status` → JSON `{state,active}`.
- Статус берётся по реальному контейнеру (`docker inspect … nas-sega`), а не только по systemd: после ручного выхода из RetroArch oneshot-юнит ещё может быть `active`, хотя контейнер остановлен. Пульт в этом случае показывает «Остановлена». Кнопка «Запустить» использует `systemctl restart`, поэтому запускает и после ручного выхода, и после обычной остановки.

## Проверено в браузере

Через Chrome (headless Playwright) на реальном Homepage:
1. Карточка «Sega RetroArch» присутствует на http://192.168.1.111:3001 и открывает пульт.
2. Исходное состояние — «Запущена» (active).
3. Кнопка «Остановить Sega» → redirect `/?result=stopped`, страница «Остановлена», `/api/status` → `{state:'inactive',active:false}`, `systemctl is-active nas-sega` → inactive.
4. Кнопка «Запустить Sega на ТВ» → redirect `/?result=started`, «Запущена», `/api/status` → active.
5. Отдельно проверен ручной выход из RetroArch (`docker stop nas-sega`): systemd-юнит остался `active`, но `/api/status` вернул `inactive`; страница показала «Остановлена», кнопка «Запустить Sega на ТВ» через `restart` снова подняла контейнер (`active`).
6. Оставлено active; автозапуск `nas-sega.service` — disabled, `nas-sega-control.service` — enabled/active.

## Что дальше

- Проверить после реальной перезагрузки: `nas-sega` должна быть inactive, `nas-sega-control` active; из Homepage запустить Sega.
- Не путать: старый `nas-sega.service` остаётся отключённым; новые порты наружу не открывать.
