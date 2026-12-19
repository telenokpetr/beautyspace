# Диагностика зависаний NAS

Настроено 18.12.2026 около 23:00 (UTC+4), без перезагрузки NAS.

## Исправления

- `atop.service`: штатный `/etc/tos/scripts/atop_init` формировал `LOGPATH=" /@system/debug/log"` из пустого `debugModelLogVolume`. В `/etc/default/atop` задан `/Volume1/system-diagnostics/atop`, а drop-in заменяет подготовку службы, чтобы штатный скрипт не возвращал неверный путь. Снимки каждые 30 секунд; отдельный файл при каждом запуске; штатный `atop-rotate.timer` перезапускает службу ежедневно. При запуске удаляются файлы старше 14 суток. Каталог закрыт правами 0700.
- `iptables.service`: при загрузке TOS `ter_iptables` падал в `HandleSSH`, получив пустой результат запроса таблицы маршрутов. Добавлено ожидание IPv4-маршрута по умолчанию и LAN-маршрута eth0 до 60 секунд, затем штатная программа запускается без замены её логики. При ошибке служба повторяет запуск через 10 секунд. Это обход гонки загрузки; бинарник TOS не исправлялся. После изменения служба успешно выполнилась, правила Docker сохранились, SSH и HTTP доступны.

## Постоянный журнал

`/var/log` в TOS — ссылка на `/tmp/log`, поэтому одного `Storage=persistent` недостаточно. Служба `persistent-journal.service` после `tnas-mntdata.service` подключает `/Volume1/system-diagnostics/journal` через bind mount в `/var/log/journal`, переносит накопленный журнал из RAM через `journalctl --flush` и синхронизирует его. При остановке возвращает journald в RAM перед отключением bind mount.

Параметры `/etc/systemd/journald.conf.d/60-persistent-nas.conf`: хранение до 14 дней, лимит 256 МБ, файлы до 16 МБ, синхронизация каждые 15 секунд. Лимит размера может сократить доступную историю. Последние записи при жёстком зависании или отключении питания всё равно могут не попасть на диск; при отказе дисковой подсистемы локальный журнал также может перестать записываться.

Исходники установленных скриптов и конфигурации: `infra/terramaster/diagnostics/`. Копии заменённых файлов и снимки IPv4/IPv6-правил перед изменением: `/Volume1/system-diagnostics/backups/20261218-225849`. Временный таймер отката firewall отключён после проверки нового SSH-подключения и HTTP.

## После следующего сбоя

```sh
ssh beautyspace-nas
journalctl --list-boots
journalctl -b -1 -k --no-pager
journalctl -b -1 -p warning --no-pager
journalctl -b -1 -u beautyspace-docker -u atop -u iptables --no-pager
ls -lh /Volume1/system-diagnostics/atop
atop -r /Volume1/system-diagnostics/atop/atop_YYYYMMDD-HHMMSS
```

Если bind mount ещё не подключён, журнал читается напрямую:

```sh
journalctl -D /Volume1/system-diagnostics/journal --list-boots
journalctl -D /Volume1/system-diagnostics/journal -b -1 -k
```

В `atop` искать рост swap, дефицит памяти, загрузку CPU, дисковую задержку и процессы в состоянии D. В журнале ядра — OOM, I/O errors, Btrfs errors, hung tasks, reset дисковых устройств.

## Проверка

Все три службы active/result=success, автозапуск включён, отказавших служб нет. Файл atop читается и содержит CPU/MEM/SWP/DSK. Проверочная запись journald сохранилась после остановки/повторного подключения постоянного журнала; `journalctl --verify` завершился PASS. Проверены HTTP Gatus и Immich и повторное подключение SSH. Полный цикл перезагрузки не выполнялся; сохранение через фактическую перезагрузку пока не проверено.

Параметры хранения и синхронизации: [документация systemd 249](https://www.freedesktop.org/software/systemd/man/249/journald.conf.html).
