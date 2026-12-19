#!/usr/bin/env python3
"""LAN-only control page for the Sega RetroArch console on the NAS TV."""
import hmac
import html
import json
import secrets
import shutil
import subprocess
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

LISTEN_HOST = '192.168.1.111'
LISTEN_PORT = 3010
UNIT = 'nas-sega.service'
SYSTEMCTL = '/usr/bin/systemctl'
DOCKER = shutil.which('docker') or '/usr/local/bin/docker'
DASHBOARD_URL = 'http://192.168.1.111:3001/'
TOKEN = secrets.token_urlsafe(24)
LOCK = threading.Lock()


def unit_state():
    try:
        result = subprocess.run(
            [SYSTEMCTL, 'show', UNIT, '-p', 'ActiveState', '--value'],
            capture_output=True, text=True, timeout=5,
        )
        return result.stdout.strip() or 'unknown'
    except Exception:
        return 'unknown'


def container_running():
    try:
        result = subprocess.run(
            [DOCKER, 'inspect', '-f', '{{.State.Running}}', 'nas-sega'],
            capture_output=True, text=True, timeout=5,
        )
        return result.returncode == 0 and result.stdout.strip() == 'true'
    except Exception:
        return False


def current_state():
    """Container is the source of truth: after a manual exit the oneshot unit stays active."""
    if container_running():
        return 'active'
    state = unit_state()
    return state if state in ('activating', 'deactivating', 'failed') else 'inactive'


def unit_action(action):
    try:
        # Restart works both after Stop (inactive) and after RetroArch was exited
        # manually while the oneshot unit still considers itself active.
        command = 'restart' if action == 'start' else 'stop'
        result = subprocess.run(
            [SYSTEMCTL, command, UNIT],
            capture_output=True, text=True, timeout=130,
        )
        if result.returncode != 0:
            detail = (result.stderr or result.stdout).strip()[:800]
            print('SEGA_CONTROL %s failed rc=%s: %s' % (action, result.returncode, detail), flush=True)
            return False
        return True
    except Exception as error:
        print('SEGA_CONTROL %s error: %s' % (action, error), flush=True)
        return False


STATE_TEXT = {
    'active': 'Запущена',
    'inactive': 'Остановлена',
    'failed': 'Ошибка запуска',
    'activating': 'Запускается…',
    'deactivating': 'Останавливается…',
}
RESULT_TEXT = {
    'started': 'Sega запущена. RetroArch открывается на телевизоре.',
    'stopped': 'Sega остановлена. Можно вернуться к обычному экрану.',
    'error': 'Не удалось выполнить действие. Проверьте журнал службы nas-sega-control.',
}


def render_page(state, result):
    state_label = STATE_TEXT.get(state, state)
    active = state == 'active'
    notice = RESULT_TEXT.get(result, '')
    notice_class = 'notice error' if result == 'error' else 'notice'
    notice_html = '<p class="%s" role="status">%s</p>' % (notice_class, html.escape(notice)) if notice else ''
    if active:
        action = ('<form method="post" action="/stop" onsubmit="sending(this, \'Останавливаем…\')">'
                  '<input type="hidden" name="token" value="%s">'
                  '<button class="secondary" type="submit">Остановить Sega</button>'
                  '</form>') % html.escape(TOKEN, quote=True)
        hint = 'RetroArch уже работает на телевизоре. Нажмите «Остановить», когда закончите игру.'
    else:
        action = ('<form method="post" action="/start" onsubmit="sending(this, \'Запускаем…\')">'
                  '<input type="hidden" name="token" value="%s">'
                  '<button class="primary" type="submit">Запустить Sega на ТВ</button>'
                  '</form>') % html.escape(TOKEN, quote=True)
        hint = 'Игра запустится на телевизоре (HDMI). Нажмите кнопку и подождите несколько секунд.'
    return '''<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="15">
<title>Sega RetroArch — BeautySpace</title>
<style>
:root { color-scheme: dark; --bg:#11151f; --card:#1a2030; --line:#303a52; --text:#f2f5fb; --muted:#a9b3c9; --accent:#9ac7ff; --gold:#e1bd7d; --ok:#7fd1a4; --bad:#ff9f9f; }
* { box-sizing: border-box; }
body { margin:0; min-height:100vh; display:grid; place-items:center; padding:24px; background:radial-gradient(circle at 50%% 0,#25314b 0,var(--bg) 60%%); color:var(--text); font-family:system-ui,-apple-system,"Segoe UI",sans-serif; }
main { width:min(580px,100%%); background:var(--card); border:1px solid var(--line); border-radius:22px; padding:32px; box-shadow:0 24px 80px #0008; }
.eyebrow { color:var(--gold); letter-spacing:.16em; font-size:12px; font-weight:700; }
h1 { font-size:32px; line-height:1.1; margin:12px 0 10px; }
p { color:var(--muted); line-height:1.55; }
.state { display:inline-flex; align-items:center; gap:10px; margin:16px 0; padding:8px 14px; border-radius:999px; border:1px solid var(--line); font-weight:650; }
.dot { width:9px; height:9px; border-radius:50%%; background:var(--bad); }
.dot.on { background:var(--ok); box-shadow:0 0 14px var(--ok); }
.actions { margin:24px 0 18px; }
button { font:inherit; font-weight:700; cursor:pointer; padding:14px 20px; min-height:50px; border-radius:13px; border:1px solid transparent; }
button:disabled { opacity:.6; cursor:wait; }
.primary { background:var(--accent); color:#111824; }
.secondary { background:transparent; color:var(--text); border-color:var(--line); }
.notice { padding:12px 14px; border-radius:11px; background:#21332d; color:#c6efd5; border:1px solid #365647; }
.notice.error { background:#3a2428; color:#ffd0d0; border-color:#6a3940; }
.small { font-size:13px; margin-top:18px; }
a { color:var(--accent); }
footer { margin-top:24px; padding-top:16px; border-top:1px solid var(--line); display:flex; justify-content:space-between; gap:16px; align-items:center; flex-wrap:wrap; }
label { display:flex; gap:8px; align-items:center; color:var(--muted); font-size:13px; }
</style>
</head>
<body>
<main>
  <div class="eyebrow">BEAUTYSPACE · ИГРОВОЙ УГОЛОК</div>
  <h1>Sega RetroArch</h1>
  <p>Эмулятор на телевизоре. Запуск с этого пульта переключит экран и откроет меню RetroArch с коллекцией Sega.</p>
  %s
  <div class="state"><span class="dot %s"></span>%s</div>
  <p>%s</p>
  <div class="actions">%s</div>
  <footer>
    <a href="%s">← BeautySpace</a>
    <label><input id="auto" type="checkbox"> автообновление</label>
    <span class="small">Проверено: %s</span>
  </footer>
</main>
<script>
function sending(form, text) {
  var button = form.querySelector('button');
  if (button) { button.disabled = true; button.textContent = text; }
}
var auto = document.getElementById('auto');
var refresh = document.querySelector('meta[http-equiv="refresh"]');
function syncAuto() { if (auto) { if (auto.checked) refresh.setAttribute('content', '5'); else refresh.setAttribute('content', '3600'); } }
if (auto) { auto.addEventListener('change', syncAuto); syncAuto(); }
</script>
</body>
</html>''' % (
        notice_html,
        'on' if active else '',
        html.escape(state_label),
        html.escape(hint),
        action,
        html.escape(DASHBOARD_URL, quote=True),
        time.strftime('%H:%M:%S'),
    )


class Handler(BaseHTTPRequestHandler):
    server_version = 'SegaControl/1.0'

    def log_message(self, fmt, *args):
        print('SEGA_CONTROL ' + (fmt % args), flush=True)

    def send_body(self, status, body=b'', content_type='text/plain; charset=utf-8', extra=None):
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        if extra:
            for key, value in extra.items():
                self.send_header(key, value)
        self.end_headers()
        if body:
            self.wfile.write(body)

    def do_GET(self):
        url = urlsplit(self.path)
        if url.path == '/health':
            self.send_body(200, b'ok')
        elif url.path == '/api/status':
            state = current_state()
            payload = json.dumps({'state': state, 'active': state == 'active', 'unit': unit_state()}).encode()
            self.send_body(200, payload, 'application/json; charset=utf-8')
        elif url.path == '/':
            state = current_state()
            result = parse_qs(url.query).get('result', [''])[0]
            body = render_page(state, result).encode('utf-8')
            self.send_body(200, body, 'text/html; charset=utf-8')
        else:
            self.send_body(404, b'Not found')

    def do_HEAD(self):
        if urlsplit(self.path).path == '/health':
            self.send_response(200)
            self.send_header('Content-Type', 'text/plain; charset=utf-8')
            self.send_header('Content-Length', '2')
            self.end_headers()
        else:
            self.send_response(404)
            self.end_headers()

    def do_POST(self):
        url = urlsplit(self.path)
        if url.path not in ('/start', '/stop'):
            self.send_body(404, b'Not found')
            return
        try:
            length = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            length = -1
        if length < 0 or length > 2048:
            self.send_body(400, b'Bad request')
            return
        form = parse_qs(self.rfile.read(length).decode('utf-8', 'replace'))
        supplied = form.get('token', [''])[0]
        if not hmac.compare_digest(supplied, TOKEN):
            self.send_body(403, b'Forbidden')
            return
        action = 'start' if url.path == '/start' else 'stop'
        # Serialise button presses so a double click cannot start and stop at once.
        with LOCK:
            ok = unit_action(action)
        if ok:
            result = 'started' if action == 'start' else 'stopped'
        else:
            result = 'error'
        self.send_body(303, b'', extra={'Location': '/?result=' + result})


def main():
    server = ThreadingHTTPServer((LISTEN_HOST, LISTEN_PORT), Handler)
    print('SEGA_CONTROL listening on http://%s:%d' % (LISTEN_HOST, LISTEN_PORT), flush=True)
    server.serve_forever()


if __name__ == '__main__':
    main()
