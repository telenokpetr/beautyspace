#!/usr/bin/env bash
set -euo pipefail
umask 077

task_archive=$(realpath "${1:?Usage: verify-backup.sh /path/to/backup.tar.gz.enc}")
task_root=${BEAUTYSPACE_ROOT:-/Volume1/beautyspace}
task_key=${BEAUTYSPACE_BACKUP_KEY:-$task_root/secrets/backup-passphrase}
(
  cd "$(dirname "$task_archive")"
  sha256sum -c "$(basename "$task_archive").sha256"
)
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
  -pass "file:$task_key" -in "$task_archive" \
  | tar -tzf - >/dev/null
echo 'Checksum, decryption and archive readability verified; no live data changed.'

