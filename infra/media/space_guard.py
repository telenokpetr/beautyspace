#!/usr/bin/env python3
"""Pause only Radarr downloads while the NAS reserve is exhausted."""
import http.cookiejar
import json
import pathlib
import shutil
import urllib.parse
import urllib.request
from media_control import control_lock, write_json

ROOT = pathlib.Path('/Volume1/media-stack')


def run():
    settings = json.loads((ROOT / 'catalog-settings.json').read_text())
    state_file = ROOT / 'space-guard-state.json'
    state = json.loads(state_file.read_text()) if state_file.exists() else {}
    paused = set(state.get('paused_hashes', []))
    reserve = float(settings.get('minimum_free_gib', 100)) * 1024**3
    free = shutil.disk_usage('/Volume1/media-data').free
    if free < reserve:
        write_json(ROOT / 'catalog/list.json', [])
    credentials = json.loads((ROOT / 'secrets/credentials.json').read_text())['qbittorrent']
    base = 'http://192.168.1.111:8085/api/v2/'
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def request(path, data=None):
        req = urllib.request.Request(base + path,
            data=urllib.parse.urlencode(data).encode() if data is not None else None,
            headers={'Referer': 'http://192.168.1.111:8085/'})
        with opener.open(req, timeout=20) as response:
            return response.read()

    if request('auth/login', {'username': credentials['username'], 'password': credentials['password']}).strip() != b'Ok.':
        raise RuntimeError('qBittorrent login failed')
    torrents = json.loads(request('torrents/info?category=radarr'))
    by_hash = {t['hash']: t for t in torrents}
    paused.intersection_update(by_hash)
    if free < reserve:
        new = [t['hash'] for t in torrents if t['progress'] < 1 and
               t['state'] not in ('stoppedDL', 'pausedDL', 'error', 'missingFiles')]
        if new:
            paused.update(new)
            write_json(state_file, {'paused_hashes': sorted(paused)})
            request('torrents/stop', {'hashes': '|'.join(new)})
    elif free >= reserve + 5 * 1024**3:
        resume = [h for h in paused if by_hash[h]['progress'] < 1 and
                  by_hash[h]['state'] in ('stoppedDL', 'pausedDL')]
        if resume:
            request('torrents/start', {'hashes': '|'.join(resume)})
        paused.clear()
    result = {'paused_hashes': sorted(paused), 'free_gib': round(free / 1024**3, 1),
              'reserve_gib': reserve / 1024**3, 'low_space': free < reserve}
    write_json(state_file, result)
    print('SPACE_GUARD free_gib=%s paused=%d' % (result['free_gib'], len(paused)))


def main():
    with control_lock(ROOT):
        run()


if __name__ == '__main__':
    main()
