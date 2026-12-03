#!/usr/bin/env python3
"""Folio launcher.

Serves Folio on this computer only (127.0.0.1) and opens it in its own window, using a Chromium-based browser (Chrome, Edge, Brave or
Chromium) so saving to a file and autosave work whichever browser you normally use. Closing that window quits Folio.

Uses nothing but Python's standard library. Nothing is downloaded and nothing is sent anywhere: the only thing this program does on
the network is answer the browser window it opens, and it refuses anything that isn't addressed to 127.0.0.1 or localhost.

    python launch.py                  open Folio in its own window
    python launch.py --no-window      only serve it; open the address it prints in a Chromium browser yourself
    python launch.py --port 8080      use another port (see below)
    python launch.py --data FOLDER    keep projects in FOLDER (default: a Folio folder in your user data)
    python launch.py --browser PATH   use this browser instead of looking for one

Other programs on this computer can send pictures to Folio through it (docs/STUDIO_HANDSHAKE.md): it writes launcher.json in the data
folder so they can find it, and holds what they send until the Folio window collects it.

Your projects live in the window's own browser profile (<data folder>/browser-profile), so they stay put when you move or replace
this folder. A browser keeps its data per address, so the port is fixed on purpose: if it changed, your projects would look gone.
"""
import argparse
import hmac
import http.server
import json
import os
import pathlib
import re
import secrets
import shutil
import subprocess
import sys
import threading
import time
import urllib.parse
import urllib.request
import webbrowser

HERE = pathlib.Path(__file__).resolve().parent
PAGE = HERE / 'Folio_Studio.html'
DEFAULT_PORT = 52731
PORTS_TRIED = 20           # if the usual port is taken by something else, try the next few
MIN_WINDOW_SECONDS = 5     # a browser that exits sooner than this didn't open a window we can follow

# Pictures from other programs (docs/STUDIO_HANDSHAKE.md). The protocol number goes up if the contract ever changes incompatibly.
PROTOCOL = 1
IMAGE_TYPES = ('image/png', 'image/jpeg', 'image/webp', 'image/gif')
MAX_IMAGE_BYTES = 100 * 1024 * 1024
MAX_INBOX_ITEMS = 200
MAX_INBOX_BYTES = 500 * 1024 * 1024
MAX_REQUESTS = 100   # pictures Folio has asked for and is waiting on
LISTEN_SECONDS = float(os.environ.get('FOLIO_LISTEN_SECONDS') or 30)   # a program that listed requests this recently is listening for them


def data_dir():
    """Where Folio keeps what belongs to you, outside this folder so an update never touches it."""
    if os.environ.get('FOLIO_DATA'): return pathlib.Path(os.environ['FOLIO_DATA']).expanduser()
    home = pathlib.Path.home()
    if os.name == 'nt': return pathlib.Path(os.environ.get('APPDATA') or home / 'AppData' / 'Roaming') / 'Folio'
    if sys.platform == 'darwin': return home / 'Library' / 'Application Support' / 'Folio'
    return pathlib.Path(os.environ.get('XDG_DATA_HOME') or home / '.local' / 'share') / 'Folio'


def browser_candidates(env=None, platform=None):
    """Chromium-based browsers worth trying, most likely first. (Paths that don't exist are skipped by the caller.)"""
    env = os.environ if env is None else env
    platform = platform or ('nt' if os.name == 'nt' else sys.platform)
    out = []
    if env.get('FOLIO_BROWSER'): out.append(env['FOLIO_BROWSER'])
    if platform == 'nt':
        roots = [env.get(k) for k in ('ProgramFiles', 'ProgramFiles(x86)', 'LocalAppData') if env.get(k)]
        for rel in ('Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe',
                    'BraveSoftware/Brave-Browser/Application/brave.exe', 'Chromium/Application/chrome.exe'):
            out += [str(pathlib.Path(r) / rel) for r in roots]
    elif platform == 'darwin':
        for base in ('/Applications', str(pathlib.Path.home() / 'Applications')):
            for app, exe in (('Google Chrome', 'Google Chrome'), ('Microsoft Edge', 'Microsoft Edge'), ('Brave Browser', 'Brave Browser'), ('Chromium', 'Chromium')):
                out.append(f'{base}/{app}.app/Contents/MacOS/{exe}')
    else:
        for name in ('google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'microsoft-edge-stable', 'brave-browser', 'brave'):
            found = shutil.which(name)
            if found: out.append(found)
    return out


def find_browser():
    for path in browser_candidates():
        if os.path.isfile(path) and os.access(path, os.X_OK): return path
    return None


def looks_like(mime, data):
    """Are these bytes really that kind of image? (Judged from the first few bytes.)"""
    if mime == 'image/png': return data.startswith(b'\x89PNG\r\n\x1a\n')
    if mime == 'image/jpeg': return data.startswith(b'\xff\xd8\xff')
    if mime == 'image/gif': return data.startswith((b'GIF87a', b'GIF89a'))
    if mime == 'image/webp': return data[:4] == b'RIFF' and data[8:12] == b'WEBP'
    return False


def clean_name(s):
    s = s.replace('\\', '/').rsplit('/', 1)[-1]          # a file name, never a path
    return ''.join(c for c in s if c.isprintable())[:120].strip() or 'image'


def clean_text(s, limit):
    return ''.join(c for c in s if c.isprintable() or c == '\n')[:limit].strip()


class Inbox:
    """Images other programs have sent, held (in memory only) until Folio's window collects them."""

    def __init__(self):
        self.items, self.next_id, self.lock = [], 1, threading.Lock()

    def add(self, name, mime, note, sender, data):
        """The new item's id and how many are waiting, or None if there's no room."""
        with self.lock:
            if len(self.items) >= MAX_INBOX_ITEMS or sum(len(i['data']) for i in self.items) + len(data) > MAX_INBOX_BYTES: return None
            item = {'id': str(self.next_id), 'name': name, 'mime': mime, 'note': note, 'from': sender, 'data': data}
            self.next_id += 1; self.items.append(item)
            return item['id'], len(self.items)

    def listing(self):
        with self.lock: return [{'id': i['id'], 'name': i['name'], 'mime': i['mime'], 'size': len(i['data']), 'note': i['note'], 'from': i['from'], **({'for': i['for']} if i.get('for') else {})} for i in self.items]

    def get(self, id):
        with self.lock: return next((i for i in self.items if i['id'] == id), None)

    def remove(self, id):
        with self.lock:
            n = len(self.items); self.items = [i for i in self.items if i['id'] != id]
            return len(self.items) < n


class Requests:
    """Pictures Folio has asked another program for (a frame to fill: what to draw and its exact size), held in memory until the
    program answers with a picture sent `for` the request, or Folio takes the request back."""

    def __init__(self):
        self.items, self.next_id, self.lock = [], 1, threading.Lock()
        self.last_listed = None   # when a program last asked what's wanted (Folio only offers to ask while one is listening)

    def add(self, prompt, width, height, label, extra=None):
        with self.lock:
            if len(self.items) >= MAX_REQUESTS: return None
            item = {'id': 'r' + str(self.next_id), 'prompt': prompt, 'width': width, 'height': height, 'label': label, 'created': int(time.time()), **(extra or {})}
            self.next_id += 1; self.items.append(item)
            return item['id']

    def listing(self):
        with self.lock: return [dict(i) for i in self.items]

    def remove(self, id):
        with self.lock:
            n = len(self.items); self.items = [i for i in self.items if i['id'] != id]
            return len(self.items) < n


class Handler(http.server.BaseHTTPRequestHandler):
    server_version = 'FolioLauncher'
    timeout = 60   # a sender that stops halfway through a body doesn't hold a thread forever

    def log_message(self, *args): pass   # keep the console quiet

    def reply(self, status, body, kind, send_body=True):
        self.send_response(status)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.end_headers()
        if send_body and status != 204: self.wfile.write(body)

    def json(self, status, obj, send_body=True):
        self.reply(status, json.dumps(obj).encode(), 'application/json', send_body)

    def inbox_allowed(self, sender):
        """The checks every inbox request passes; sends the refusal itself and says False if it fails.
        'program' is another program on this computer (Studio's server): it sends no Origin header. 'page' is Folio's own window,
        which is allowed to name its own address as the Origin. Either way the token must match, and only the launcher, the page
        it serves and programs that can read the user's own files ever learn it."""
        origin = self.headers.get('Origin')
        own = {f'http://127.0.0.1:{self.server.server_address[1]}', f'http://localhost:{self.server.server_address[1]}'}
        if (sender == 'program' and origin is not None) or (sender == 'page' and origin is not None and origin not in own):
            self.json(403, {'error': 'requests from web pages are not accepted'}); return False
        if sender == 'either' and origin is not None and origin not in own:
            self.json(403, {'error': 'requests from web pages are not accepted'}); return False
        sent = (self.headers.get('X-Folio-Token') or '').encode('utf-8', 'replace')
        if not hmac.compare_digest(sent, self.server.token.encode()):
            self.json(401, {'error': 'missing or wrong token'}); return False
        return True

    def receive(self, url):
        """POST /__folio/inbox: one image from another program."""
        if not self.inbox_allowed('program'): return
        mime = (self.headers.get('Content-Type') or '').split(';')[0].strip().lower()
        if mime not in IMAGE_TYPES: return self.json(400, {'error': 'unsupported type; send ' + ', '.join(IMAGE_TYPES)})
        if self.headers.get('Content-Length') is None: return self.json(411, {'error': 'Content-Length is required'})
        try: size = int(self.headers['Content-Length'])
        except ValueError: size = 0
        if size <= 0: return self.json(400, {'error': 'empty body'})
        if size > MAX_IMAGE_BYTES: return self.json(413, {'error': 'larger than 100 MB'})
        data = self.rfile.read(size)
        if len(data) != size or not looks_like(mime, data): return self.json(400, {'error': 'the bytes are not a ' + mime})
        q = urllib.parse.parse_qs(url.query)
        answers = clean_text(q.get('for', [''])[0], 40)
        added = self.server.inbox.add(clean_name(q.get('name', [''])[0]), mime, clean_text(q.get('note', [''])[0], 500), clean_text(q.get('from', [''])[0], 40), data)
        if added is None: return self.json(507, {'error': 'the inbox is full'})
        if answers:   # a picture made for one of Folio's requests: the request is answered
            self.server.inbox.get(added[0])['for'] = answers
            self.server.requests.remove(answers)
        self.json(201, {'id': added[0], 'queued': added[1]})

    def ask(self):
        """POST /__folio/requests: Folio's window asks for a picture (JSON: prompt, width, height, label)."""
        if not self.inbox_allowed('page'): return
        try: size = int(self.headers.get('Content-Length') or 0)
        except ValueError: size = 0
        if size <= 0 or size > 8192: return self.json(400, {'error': 'a small JSON body is required'})
        try: o = json.loads(self.rfile.read(size).decode('utf-8'))
        except (ValueError, UnicodeDecodeError): return self.json(400, {'error': 'not JSON'})
        if not isinstance(o, dict): return self.json(400, {'error': 'not a JSON object'})
        prompt = clean_text(o.get('prompt') if isinstance(o.get('prompt'), str) else '', 1000)
        try: w, h = int(o.get('width')), int(o.get('height'))
        except (TypeError, ValueError): return self.json(400, {'error': 'width and height must be numbers'})
        if not prompt or not (16 <= w <= 20000 and 16 <= h <= 20000): return self.json(400, {'error': 'a prompt and a size from 16 to 20000 are required'})
        extra = {}   # optional: what to leave out of the picture, and a seed (-1 for random)
        if isinstance(o.get('negative_prompt'), str) and clean_text(o['negative_prompt'], 1000): extra['negative_prompt'] = clean_text(o['negative_prompt'], 1000)
        if isinstance(o.get('seed'), int) and not isinstance(o.get('seed'), bool) and -1 <= o['seed'] <= 4294967295: extra['seed'] = o['seed']
        id = self.server.requests.add(prompt, w, h, clean_text(o.get('label') if isinstance(o.get('label'), str) else '', 80), extra)
        if id is None: return self.json(507, {'error': 'too many requests waiting'})
        self.json(201, {'id': id})

    def route(self, method):
        # Only a page loaded from this computer's own address may talk to this server (a web page that points some other
        # name at 127.0.0.1 would arrive with a different Host header).
        send_body = method != 'HEAD'
        host = (self.headers.get('Host') or '').rsplit(':', 1)[0].lower()
        if host not in ('127.0.0.1', 'localhost'): return self.reply(403, b'Forbidden', 'text/plain', send_body)
        url = urllib.parse.urlsplit(self.path); path = url.path
        item = re.fullmatch(r'/__folio/inbox/(\d+)', path)
        asked = re.fullmatch(r'/__folio/requests/(r\d+)', path)
        if method in ('GET', 'HEAD'):
            if path == '/__folio': return self.json(200, {'app': 'folio', 'protocol': PROTOCOL, 'features': ['requests']}, send_body)
            if path == '/__folio/requests':
                if self.inbox_allowed('either'):
                    self.server.requests.last_listed = time.time()   # (Folio's own window never lists them, so this is a program listening)
                    self.json(200, self.server.requests.listing(), send_body)
                return
            if path == '/__folio/requests/listening':   # Folio's window: is anything answering requests, and which are still open?
                if self.inbox_allowed('page'):
                    last = self.server.requests.last_listed
                    self.json(200, {'listening': last is not None and time.time() - last < LISTEN_SECONDS, 'open': [r['id'] for r in self.server.requests.listing()]}, send_body)
                return
            if path in ('/', '/index.html', '/Folio_Studio.html'): return self.reply(200, self.server.page, 'text/html; charset=utf-8', send_body)
            if path == '/__folio/inbox':
                if self.inbox_allowed('page'): self.json(200, self.server.inbox.listing(), send_body)
                return
            if item:
                if not self.inbox_allowed('page'): return
                found = self.server.inbox.get(item.group(1))
                return self.reply(200, found['data'], found['mime'], send_body) if found else self.json(404, {'error': 'no such image'}, send_body)
        elif method == 'POST' and path == '/__folio/inbox': return self.receive(url)
        elif method == 'POST' and path == '/__folio/requests': return self.ask()
        elif method == 'DELETE' and asked:
            if not self.inbox_allowed('either'): return
            return self.reply(204, b'', 'text/plain') if self.server.requests.remove(asked.group(1)) else self.json(404, {'error': 'no such request'})
        elif method == 'DELETE' and item:
            if not self.inbox_allowed('page'): return
            return self.reply(204, b'', 'text/plain') if self.server.inbox.remove(item.group(1)) else self.json(404, {'error': 'no such image'})
        self.reply(404, b'Not found', 'text/plain', send_body)

    def do_GET(self): self.route('GET')
    def do_HEAD(self): self.route('HEAD')
    def do_POST(self): self.route('POST')
    def do_DELETE(self): self.route('DELETE')


def page_for(html, token):
    """The page as served: with the token in it, so the Folio window (and nothing else) can collect what other programs send."""
    return html.replace(b'<head>', b'<head><meta name="folio-launcher" content="' + token.encode() + b'">', 1)


def discovery_file():
    return data_dir() / 'launcher.json'


def write_discovery(port, token):
    """Tell other programs where Folio is and what token to use (docs/STUDIO_HANDSHAKE.md)."""
    path = discovery_file()
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix('.tmp')
        tmp.write_text(json.dumps({'app': 'folio', 'protocol': PROTOCOL, 'port': port, 'token': token, 'pid': os.getpid()}), encoding='utf-8')
        try: os.chmod(tmp, 0o600)   # the token is for this user's programs only
        except OSError: pass
        os.replace(tmp, path)
    except OSError as e:
        print(f'  (Couldn\'t write {path}, so other programs won\'t find Folio: {e})')


def remove_discovery(token):
    path = discovery_file()
    try:
        if json.loads(path.read_text(encoding='utf-8')).get('token') == token: path.unlink()   # only our own file, not a newer launcher's
    except (OSError, ValueError): pass


class Server(http.server.ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = os.name != 'nt'   # on Windows this would let a second program share the port


def folio_is_running(port):
    try:
        with urllib.request.urlopen(f'http://127.0.0.1:{port}/__folio', timeout=1) as r:
            return json.load(r).get('app') == 'folio'
    except Exception:
        return False


def open_window(exe, url, profile):
    profile.mkdir(parents=True, exist_ok=True)
    return subprocess.Popen([exe, f'--app={url}', f'--user-data-dir={profile}', '--no-first-run', '--no-default-browser-check', '--window-size=1500,950'])


def main(argv=None):
    ap = argparse.ArgumentParser(description='Open Folio in its own window.')
    ap.add_argument('--port', type=int, default=DEFAULT_PORT)
    ap.add_argument('--no-window', action='store_true', help='only serve; open the address in a Chromium browser yourself')
    ap.add_argument('--data', help='folder for your projects (default: a Folio folder in your user data)')
    ap.add_argument('--browser', help='path to a Chromium-based browser to use')
    a = ap.parse_args(argv)
    try: sys.stdout.reconfigure(line_buffering=True)   # so what it prints shows up at once, even when something else is reading it
    except Exception: pass
    if a.data: os.environ['FOLIO_DATA'] = a.data
    if a.browser: os.environ['FOLIO_BROWSER'] = a.browser
    profile = data_dir() / 'browser-profile'
    if not PAGE.is_file():
        print(f'Folio_Studio.html is missing from {HERE}. Unpack the whole zip and keep the files together.'); return 1
    exe = None if a.no_window else find_browser()

    # Already running? Then just open another window onto it.
    server = None
    for port in range(a.port, a.port + PORTS_TRIED):
        url = f'http://127.0.0.1:{port}/'
        if folio_is_running(port):
            print('Folio is already running.')
            if exe: open_window(exe, url, profile)
            return 0
        try:
            server = Server(('127.0.0.1', port), Handler); break
        except OSError:
            continue
    if server is None:
        print(f'Couldn\'t find a free port from {a.port} to {a.port + PORTS_TRIED - 1}. Close whatever is using them, or use --port.'); return 1
    token = secrets.token_hex(16)
    server.token, server.inbox, server.requests, server.page = token, Inbox(), Requests(), page_for(PAGE.read_bytes(), token)
    write_discovery(port, token)   # before it answers anyone, so a program that sees Folio running can always find the token
    threading.Thread(target=server.serve_forever, daemon=True).start()

    print(f'\n  Folio is running at {url}  (this computer only)')
    if port != a.port:
        print(f'  Note: port {a.port} was busy, so this uses {port}. Projects are kept per address, so ones you made on {a.port} won\'t show up here.')
    try:
        if a.no_window:
            print('  Open that address in Chrome, Edge, Brave or Chromium. Press Ctrl+C here to stop.')
            wait_forever()
        elif exe:
            print(f'  Opened in {pathlib.Path(exe).stem}. Close the Folio window to quit; this window closes with it.')
            print(f'  Your projects are kept in {profile}')
            started = time.time()
            code = open_window(exe, url, profile).wait()
            if time.time() - started < MIN_WINDOW_SECONDS:
                # The browser exited straight away: it either failed to start or handed the window to a copy that was already
                # running with this profile. Either way we can't tell when the window closes, so keep serving until Ctrl+C.
                if code != 0:
                    print('  That browser wouldn\'t start with its own profile, so Folio is opening in your default browser instead.')
                    webbrowser.open(url)
                print('  Close this window (or press Ctrl+C) when you\'re done with Folio.')
                wait_forever()
        else:
            print('  No Chrome, Edge, Brave or Chromium was found, so Folio is opening in your default browser.')
            print('  It works there, but saving to a file and autosave need a Chromium-based browser: install one, or use the project menu > Download a copy.')
            webbrowser.open(url)
            print('  Press Ctrl+C here to stop.')
            wait_forever()
    except KeyboardInterrupt:
        pass
    finally:
        remove_discovery(token)
        server.shutdown()
    return 0


def wait_forever():
    while True: time.sleep(3600)


if __name__ == '__main__':
    sys.exit(main())
