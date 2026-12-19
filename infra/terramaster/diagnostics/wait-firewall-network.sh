#!/bin/sh
set -eu
PATH=/usr/bin:/bin:/usr/sbin:/sbin
export PATH
# ter_iptables HandleSSH panics if this vendor route query returns no rows.
attempt=0
while [ "$attempt" -lt 60 ]; do
  if ip -4 route show default | grep -q '^default ' &&
     ip -4 route show dev eth0 scope link | grep -q 'src ' &&
     route -n | grep -v UG | grep -v Destination | grep -v Kernel | grep -q '[0-9]'; then
    exit 0
  fi
  attempt=$((attempt + 1))
  sleep 1
done
echo 'TOS firewall: IPv4 default and LAN routes are not ready' >&2
exit 1
