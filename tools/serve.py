#!/usr/bin/env python3
"""Private static launcher. Only the finished dist directory is visible."""
import argparse
import hashlib
import http.server
import json
import mimetypes
import platform
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / 'dist'
IDENTITY = hashlib.sha256(str(ROOT).encode()).hexdigest()[:16]
PORT = 8749
ENDPOINT = '/.ninth-bell'
mimetypes.add_type('text/javascript', '.js')
mimetypes.add_type('model/gltf-binary', '.glb')
mimetypes.add_type('image/webp', '.webp')
mimetypes.add_type('font/woff2', '.woff2')
mimetypes.add_type('application/octet-stream', '.rg')

class Game(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Cross-Origin-Resource-Policy', 'same-origin')
        super().end_headers()

    def send_head(self):
        host = self.headers.get('Host', '').split(':', 1)[0].lower()
        if host not in ('127.0.0.1', 'localhost'):
            self.send_error(403)
            return
        if self.path == ENDPOINT:
            from io import BytesIO
            payload = IDENTITY.encode()
            self.send_response(200)
            self.send_header('Content-Type', 'text/plain')
            self.send_header('Content-Length', str(len(payload)))
            self.end_headers()
            return BytesIO(payload)
        try:
            path = Path(self.translate_path(self.path)).resolve()
            if ROOT.resolve() not in [path, *path.parents]:
                self.send_error(404)
                return
        except (OSError, ValueError):
            self.send_error(400)
            return
        return super().send_head()

    def list_directory(self, path):
        self.send_error(404)

    def log_message(self, *args):
        return

    def handle(self):
        # Safari can close an idle keep-alive connection while the handler
        # waits for its next request, as well as during a file transfer.
        try:
            super().handle()
        except (ConnectionResetError, BrokenPipeError):
            self.close_connection = True

class Loopback(http.server.ThreadingHTTPServer):
    request_queue_size = 128
    daemon_threads = True
    allow_reuse_address = True

def open_browser(url):
    if platform.system() == 'Darwin':
        subprocess.run(['/usr/bin/open', url], check=False)
    else:
        webbrowser.open(url)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--open', action='store_true', help='open the local game in your browser')
    parser.add_argument('--port', type=int, default=PORT)
    args = parser.parse_args()
    if not (ROOT / 'index.html').is_file():
        sys.exit('The finished build is missing. Run npm ci and npm run build in the project folder.')
    base = 'http://127.0.0.1:' + str(args.port)
    try:
        server = Loopback(('127.0.0.1', args.port), Game)
    except OSError as err:
        # Reuse our own server on a second double-click, preserving the save origin.
        try:
            opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
            with opener.open(base + ENDPOINT, timeout=1) as response:
                if response.read(20).decode() == IDENTITY:
                    print('The Ninth Bell is already running at ' + base)
                    if args.open:
                        open_browser(base + '/')
                    return
        except (OSError, UnicodeError):
            pass
        sys.exit('The local port is busy or unavailable. Close the other server or pass --port 8750. ' + str(err))
    print('\n  THE NINTH BELL\n\n  ' + base + '/\n\n  Keep this window open while playing. Press Control-C to stop.\n  The first launch can take a few minutes while graphics are prepared.\n', flush=True)
    if args.open:
        open_browser(base + '/')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\n  The gates of Rookglass have closed.\n')
    finally:
        server.server_close()

if __name__ == '__main__':
    main()
