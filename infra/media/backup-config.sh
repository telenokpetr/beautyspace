#!/usr/bin/env bash
set -euo pipefail
umask 077
task_root=/Volume1/media-stack
task_pass=/Volume1/beautyspace/secrets/backup-passphrase
cd "$task_root"
[[ -s "$task_pass" ]]
mkdir -p backups systemd
cp /etc/systemd/system/media-{catalog,space-guard}.{service,timer} systemd/
task_name="nas-media-$(date -u +%Y%m%dT%H%M%SZ).tar.gz.enc"
task_services=(qbittorrent prowlarr radarr jellyfin maintainerr)
# Coordinate with both timers for the complete snapshot.
exec 9>"$task_root/media-control.lock"
flock -x 9
task_running=$(docker compose ps --status running --services)
task_restore=()
for task_service in "${task_services[@]}"; do
  if grep -Fxq "$task_service" <<< "$task_running"; then task_restore+=("$task_service"); fi
done
cleanup() {
  task_status=$?
  trap - EXIT
  if ((${#task_restore[@]})); then
    docker compose start "${task_restore[@]}" >&2 || { if ((task_status == 0)); then task_status=1; fi; }
  fi
  rm -f "backups/$task_name.partial"
  exit "$task_status"
}
trap cleanup EXIT
if ((${#task_restore[@]})); then docker compose stop -t 30 "${task_restore[@]}" >&2; fi
task_state=()
if [[ -f space-guard-state.json ]]; then task_state+=(space-guard-state.json); fi
tar --numeric-owner -czf - config secrets scripts systemd catalog \
  compose.yaml sega-compose.yaml Sega.Dockerfile .env catalog-settings.json cleanup-policy.json "${task_state[@]}" \
  -C /Volume1/public/Sega saves states \
  | openssl enc -aes-256-cbc -salt -pbkdf2 -iter 200000 \
    -pass "file:$task_pass" -out "backups/$task_name.partial"
mv "backups/$task_name.partial" "backups/$task_name"
sha256sum "backups/$task_name" > "backups/$task_name.sha256"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
  -pass "file:$task_pass" -in "backups/$task_name" | tar -tzf - >/dev/null
printf '%s\n' "$task_root/backups/$task_name"
