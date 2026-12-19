#!/usr/bin/env python3
"""Send ntfy warnings for low disk space and high CPU/HDD temperature on the NAS."""
import json
import os
import pathlib
import re
import shutil
import subprocess
import time
import urllib.request

ROOT = pathlib.Path('/Volume1/media-stack')
STATE_FILE = pathlib.Path(os.environ.get('HEALTH_STATE_FILE', str(ROOT / 'health-alert-state.json')))
TOPIC = pathlib.Path(os.environ.get('HEALTH_TOPIC_FILE', '/Volume1/gatus/ntfy-topic.txt')).read_text().strip()
NTFY = 'https://ntfy.sh'


def env_float(name, default):
    return float(os.environ.get(name, default))


DISK_FREE_GIB = env_float('HEALTH_DISK_FREE_GB', 50)
CPU_HOT_C = env_float('HEALTH_CPU_TEMP_C', 85)
DISK_HOT_C = env_float('HEALTH_DISK_TEMP_C', 50)
DISK_CLEAR_GIB = DISK_FREE_GIB + 10
CPU_CLEAR_C = CPU_HOT_C - 5
DISK_CLEAR_C = DISK_HOT_C - 5
REPEAT_SECONDS = 6 * 3600


def cpu_temp_c():
    values = []
    for zone in pathlib.Path('/sys/class/thermal').glob('thermal_zone*'):
        try:
            kind = (zone / 'type').read_text().strip()
            raw = int((zone / 'temp').read_text().strip()) / 1000.0
        except (OSError, ValueError):
            continue
        if 'pkg' in kind or 'coretemp' in kind:
            values.append(raw)
    if not values:
        for zone in pathlib.Path('/sys/class/thermal').glob('thermal_zone*'):
            try:
                raw = int((zone / 'temp').read_text().strip()) / 1000.0
            except (OSError, ValueError):
                continue
            if 'acpitz' not in (zone / 'type').read_text().strip():
                values.append(raw)
    return max(values) if values else None


def disk_temp_c():
    try:
        result = subprocess.run(
            ['/usr/sbin/smartctl', '-j', '-A', '/dev/sda'],
            capture_output=True, text=True, timeout=10,
        )
        if result.returncode == 0:
            data = json.loads(result.stdout)
            attributes = {item['id']: item for item in data['ata_smart_attributes']['table']}
            return float(attributes[194]['raw']['value'])
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError):
        pass
    try:
        result = subprocess.run(
            ['/usr/sbin/smartctl', '-A', '/dev/sda'],
            capture_output=True, text=True, timeout=10,
        )
        for line in result.stdout.splitlines():
            if re.match(r'^\s*194\s+Temperature_Celsius\b', line):
                return float(line.split()[-1])
    except (OSError, ValueError, subprocess.SubprocessError):
        pass
    return None


def ntfy(title, message, priority=4):
    payload = json.dumps({
        'topic': TOPIC, 'title': title, 'message': message,
        'priority': priority, 'tags': ['warning'],
    }).encode('utf-8')
    request = urllib.request.Request(
        NTFY, data=payload, headers={'Content-Type': 'application/json'}, method='POST',
    )
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            response.read(1000)
        return True
    except Exception as error:
        print('HEALTH ntfy failed: %r' % (error,), flush=True)
        return False


def atomic_state(state):
    temporary = STATE_FILE.with_name(STATE_FILE.name + '.tmp')
    temporary.write_text(json.dumps(state, ensure_ascii=False, indent=2))
    os.replace(temporary, STATE_FILE)


def main():
    usage = shutil.disk_usage('/Volume1')
    free_gib = usage.free / 1024 ** 3
    total_gib = usage.total / 1024 ** 3
    cpu = cpu_temp_c()
    disk = disk_temp_c()
    now = time.time()

    # Hysteresis prevents a notification every run at a threshold boundary.
    issues = {
        'disk_free': free_gib < DISK_FREE_GIB,
        'cpu_temp': cpu is not None and cpu >= CPU_HOT_C,
        'disk_temp': disk is not None and disk >= DISK_HOT_C,
    }
    state = {}
    if STATE_FILE.exists():
        try:
            state = json.loads(STATE_FILE.read_text())
        except (OSError, ValueError):
            state = {}
    previous = state.get('issues', {})
    sent = state.get('sent', {})
    headings = {
        'disk_free': 'NAS: мало свободного места',
        'cpu_temp': 'NAS: высокая температура CPU',
        'disk_temp': 'NAS: высокая температура диска',
    }
    alerts = {
        'disk_free': 'Свободно %.1f ГБ из %.1f ГБ на /Volume1 (порог %.0f ГБ).' % (free_gib, total_gib, DISK_FREE_GIB),
        'cpu_temp': 'Температура CPU: %.0f °C (порог %.0f °C).' % (cpu or 0, CPU_HOT_C),
        'disk_temp': 'Температура диска /dev/sda: %.0f °C (порог %.0f °C).' % (disk or 0, DISK_HOT_C),
    }
    for key, is_bad in issues.items():
        was = bool(previous.get(key))
        if is_bad and (not was or now - float(sent.get(key, 0)) >= REPEAT_SECONDS):
            if ntfy(headings[key], alerts[key]):
                sent[key] = now
        elif not is_bad and was:
            if ntfy('NAS: ' + headings[key].split(': ', 1)[1] + ' — в норме', 'Показатель вернулся к норме.'):
                sent.pop(key, None)
    state = {
        'issues': issues,
        'sent': sent,
        'checked_at': now,
        'disk_free_gib': round(free_gib, 2), 'disk_total_gib': round(total_gib, 2),
        'cpu_temp_c': cpu, 'disk_temp_c': disk,
        'thresholds': {'disk_free_gib': DISK_FREE_GIB, 'cpu_temp_c': CPU_HOT_C, 'disk_temp_c': DISK_HOT_C},
    }
    atomic_state(state)
    print('HEALTH disk_free_gib=%.1f cpu_temp_c=%s disk_temp_c=%s issues=%s' % (
        free_gib, 'n/a' if cpu is None else '%.0f' % cpu,
        'n/a' if disk is None else '%.0f' % disk,
        ','.join(key for key, value in issues.items() if value) or 'none'), flush=True)


if __name__ == '__main__':
    main()
