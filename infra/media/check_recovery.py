"""Isolated Linux regression checks. No NAS access."""
import io
import json
import pathlib
import tempfile
import unittest
import subprocess
import os
from unittest.mock import patch, Mock
import space_guard as guard
import update_catalog as catalog


class Recovery(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = pathlib.Path(self.temp.name)
        for name in ('secrets', 'catalog', 'catalog-cache'):
            (self.root / name).mkdir()
        (self.root / 'catalog-settings.json').write_text(json.dumps(catalog.DEFAULTS))
        (self.root / 'secrets/credentials.json').write_text(json.dumps({'qbittorrent': {'username':'test','password':'test'}, 'radarr': {'api_key':'test'}}))
        self.calls = []
        self.torrents = [{'hash':'auto','progress':0.5,'state':'downloading'}, {'hash':'manual','progress':0.4,'state':'stoppedDL'}]

    def tearDown(self):
        self.temp.cleanup()

    def opener(self, fail_stop=False):
        def open_request(request, timeout):
            operation = request.full_url.split('/api/v2/')[1]
            self.calls.append(operation)
            if operation == 'auth/login': return io.BytesIO(b'Ok.')
            if operation.startswith('torrents/info'): return io.BytesIO(json.dumps(self.torrents).encode())
            if operation == 'torrents/stop' and fail_stop: raise TimeoutError()
            return io.BytesIO(b'')
        return Mock(open=open_request)

    def test_offline_clears_list(self):
        listing = self.root / 'catalog/list.json'
        listing.write_text('[{"id":1}]')
        with patch.object(guard,'ROOT',self.root), patch('shutil.disk_usage',return_value=Mock(free=0)), patch('urllib.request.build_opener',side_effect=TimeoutError):
            with self.assertRaises(TimeoutError): guard.main()
        self.assertEqual(json.loads(listing.read_text()),[])

    def test_intent_survives_timeout_and_manual_pause_is_preserved(self):
        with patch.object(guard,'ROOT',self.root), patch('shutil.disk_usage',return_value=Mock(free=0)), patch('urllib.request.build_opener',return_value=self.opener(True)):
            with self.assertRaises(TimeoutError): guard.main()
        state = self.root / 'space-guard-state.json'
        self.assertEqual(json.loads(state.read_text())['paused_hashes'],['auto'])
        self.torrents[0]['state'] = 'stoppedDL'
        with patch.object(guard,'ROOT',self.root), patch('shutil.disk_usage',return_value=Mock(free=200*1024**3)), patch('urllib.request.build_opener',return_value=self.opener()):
            guard.main()
        self.assertIn('torrents/start',self.calls)
        self.assertEqual(json.loads(state.read_text())['paused_hashes'],[])

    def test_catalog_rechecks_free_space_before_search(self):
        with patch.multiple(catalog, ROOT=self.root,CACHE=self.root/'catalog-cache',PUBLIC=self.root/'catalog',SETTINGS=self.root/'catalog-settings.json'), patch('shutil.disk_usage',return_value=Mock(free=200*1024**3)), patch.object(catalog,'download',return_value=None), patch.object(catalog,'rows',return_value=[]), patch.object(catalog,'available',return_value=False), patch.object(catalog,'search_missing') as search:
            catalog.main()
        search.assert_not_called()
        self.assertEqual(json.loads((self.root/'catalog/list.json').read_text()),[])


class Backup(unittest.TestCase):
    def test_backup_restores_only_running_and_preserves_stop_error(self):
        with tempfile.TemporaryDirectory() as td:
            root = pathlib.Path(td)
            (root/'key').write_text('test-only')
            (root/'docker').write_text('#!/bin/bash\necho "$*" >> "$TEST_LOG"\nif [[ "$*" == *"ps --status"* ]]; then printf "qbittorrent\\nradarr\\n"; fi\nif [[ "$*" == *"stop -t"* ]]; then exit 7; fi\n')
            (root/'docker').chmod(0o700)
            source = pathlib.Path(__file__).with_name('backup-config.sh').read_text()
            source = source.replace('/Volume1/media-stack',str(root)).replace('/Volume1/beautyspace/secrets/backup-passphrase',str(root/'key')).replace('cp /etc/systemd/system/media-{catalog,space-guard}.{service,timer} systemd/', ':')
            script = root/'backup.sh'
            script.write_text(source)
            log = root/'log'
            result = subprocess.run(['bash',str(script)],env={**os.environ,'PATH':str(root)+':'+os.environ['PATH'],'TEST_LOG':str(log)},capture_output=True)
            self.assertEqual(result.returncode,7,result.stderr)
            self.assertIn('compose start qbittorrent radarr',log.read_text())
            self.assertNotIn('jellyfin',log.read_text())

    def test_offline_backup_requires_successful_docker_ps(self):
        with tempfile.TemporaryDirectory() as td:
            root = pathlib.Path(td)
            (root/'project/infra').mkdir(parents=True)
            (root/'secrets').mkdir()
            (root/'secrets/backup-passphrase').write_text('test-only')
            (root/'docker').write_text('#!/bin/bash\nif [[ "$1" == ps ]]; then exit 8; fi\n')
            (root/'docker').chmod(0o700)
            script = pathlib.Path(__file__).parents[1]/'terramaster/backup.sh'
            result = subprocess.run(['bash',str(script)],env={**os.environ,'PATH':str(root)+':'+os.environ['PATH'],'BEAUTYSPACE_ROOT':str(root)},capture_output=True)
            self.assertEqual(result.returncode,8,result.stderr)
            self.assertFalse((root/'backups').exists())


if __name__ == '__main__':
    unittest.main()
