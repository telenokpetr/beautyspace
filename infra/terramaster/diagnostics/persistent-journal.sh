#!/bin/sh
set -eu
PATH=/usr/bin:/bin:/usr/sbin:/sbin
export PATH
root=/Volume1/system-diagnostics
case "${1:-start}" in
  start)
    mountpoint -q /Volume1
    install -d -m 0700 "$root"
    install -d -m 2750 -g systemd-journal "$root/journal"
    mkdir -p /var/log/journal
    if ! mountpoint -q /var/log/journal; then
      journalctl --relinquish-var
      mount --bind "$root/journal" /var/log/journal
    fi
    journalctl --flush
    journalctl --sync
    ;;
  stop)
    journalctl --sync
    journalctl --relinquish-var
    umount /var/log/journal
    ;;
  *) exit 2 ;;
esac
