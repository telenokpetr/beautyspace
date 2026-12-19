#!/usr/bin/env bash
set -euo pipefail
umask 077

task_root=${BEAUTYSPACE_ROOT:-/Volume1/beautyspace}
task_root=$(realpath "$task_root")
[[ -d "$task_root/project/infra" && -f "$task_root/secrets/backup-passphrase" ]] || {
  echo 'Missing infrastructure directory or protected backup passphrase.' >&2
  exit 1
}

# Back up a stopped project so app data and proxy certificates are consistent.
command -v docker >/dev/null 2>&1 || { echo 'Docker CLI is required to verify offline state.' >&2; exit 1; }
docker info >/dev/null
task_running=$(docker ps --filter label=com.docker.compose.project=beautyspace -q)
if [[ -n "$task_running" ]]; then
  echo 'Stop the BeautySpace containers before this offline backup.' >&2
  exit 1
fi
mkdir -p "$task_root/backups"

task_name="beautyspace-$(date -u +%Y%m%dT%H%M%SZ)-$$.tar.gz.enc"
task_output="$task_root/backups/$task_name"
trap 'rm -f -- "$task_output.partial"' EXIT
tar --numeric-owner -C "$task_root" -czf - \
  project/infra data secrets/server.env secrets/admin-access.txt \
  | openssl enc -aes-256-cbc -salt -pbkdf2 -iter 200000 \
      -pass "file:$task_root/secrets/backup-passphrase" \
      -out "$task_output.partial"
mv -- "$task_output.partial" "$task_output"
(
  cd "$task_root/backups"
  sha256sum "$task_name" > "$task_name.sha256"
)
printf '%s\n' "$task_output"

