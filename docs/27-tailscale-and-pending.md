# Tailscale и оставшиеся подключения (19.12.2026)

## Tailscale — установлен, ждёт вход

- На NAS запущен `tailscale/tailscale:latest` в `/Volume1/tailscale/compose.yaml`, контейнер `tailscale`, host network, хранит состояние в `/Volume1/tailscale/state`.
- `/dev/net/tun` есть, `NET_ADMIN`, `NET_RAW`; `net.ipv4.ip_forward=1`.
- `tailscale set --advertise-routes=192.168.1.0/24 --accept-dns=false` выполнен (нужно для доступа к LAN-адресам 192.168.1.111 из телефона через tailnet).
- Получена ссылка входа Tailscale (`login.tailscale.com/a/…`), передана в чат. Пока пользователь не подтвердит вход, узел не в сети.
- После входа: в админке Tailscale одобрить subnet route `192.168.1.0/24` для устройства `beautyspace-nas`; установить приложение Tailscale на iPhone под тем же аккаунтом и включить VPN. Тогда `http://192.168.1.111:3001` (Homepage), админка и остальные службы должны стать доступны удалённо.
- Проверить после входа: `docker exec tailscale tailscale status`, `tailscale ip -4`, `tailscale netcheck`, `tailscale debug prefs` (маршрут). При необходимости — `docker exec tailscale tailscale up --advertise-routes=192.168.1.0/24`.
- Ссылка входа одноразовая/ограниченная по времени; если истечёт, взять новую из `docker logs tailscale | grep login.tailscale.com`.

## RuTracker — ждёт данные пользователя

Учётных данных RuTracker в файлах нет. Нужно войти в Prowlarr (http://192.168.1.111:9696) → Indexers → Add Indexer → RuTracker → логин/пароль → Test → Save (или сообщить пользователю, что ввести). До этого поиск и автоскачивание не работают.

## GitHub Actions — ждёт решения по биллингу

Оба job не стартуют; GitHub-аннотация: «The job was not started because your account is locked due to a billing issue.» Это не код. После оплаты/снятия блокировки в Settings → Billing and plans — Re-run jobs.

## Чат для LAN с iOS — не начат

Нужно выбрать вариант с учётом iOS: официальные iOS-приложения (Mattermost, Element X/Matrix) требуют HTTPS с доверенным сертификатом; самоподписанный без установки CA на iPhone не подойдёт. Возможный лёгкий вариант: Conduit (Matrix) + Element X, HTTPS через Caddy internal CA с однократной установкой корневого сертификата на iPhone; либо Mattermost (тяжелее для 4 ГБ RAM). Альтернатива без установки сертификата — веб-чат/PWA в Safari. Решение за пользователем.
