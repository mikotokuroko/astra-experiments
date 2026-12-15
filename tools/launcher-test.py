"""Smoke-test the local launcher using an isolated loopback port."""
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection
import os
import subprocess
import sys
import threading
from urllib.parse import quote
from unittest.mock import patch

import serve

root = serve.ROOT.parent
launcher = root / 'Play The Ninth Bell.command'
assert os.access(launcher, os.X_OK), 'The launcher needs its executable bit'
subprocess.run(['/bin/zsh', '-n', str(launcher)], check=True)
# Browsers often disconnect while waiting for another file. Simulate both
# read and write failures without disturbing the live HTTP test below.
for failure in (ConnectionResetError, BrokenPipeError):
    handler = serve.Game.__new__(serve.Game)
    handler.close_connection = False
    with patch.object(serve.http.server.SimpleHTTPRequestHandler, 'handle', side_effect=failure):
        handler.handle()
    assert handler.close_connection
print('Browser disconnects during persistent requests handled cleanly.')

server = serve.Loopback(('127.0.0.1', 0), serve.Game)
host, port = server.server_address
assert host == '127.0.0.1'
thread = threading.Thread(target=server.serve_forever)
thread.start()

def get(path):
    connection = HTTPConnection(host, port, timeout=10)
    try:
        connection.request('GET', path)
        r = connection.getresponse()
        return r.status, r.getheader('Content-Type'), r.read()
    finally:
        connection.close()

def check(file):
    relative = file.relative_to(serve.ROOT).as_posix()
    status, mime, content = get('/' + quote(relative))
    assert status == 200, relative
    assert file.read_bytes() == content, relative
    if file.suffix in ('.js', '.webp', '.html', '.glb', '.woff2', '.rg'):
        expected = {'.js':'text/javascript','.webp':'image/webp','.html':'text/html',
                    '.glb':'model/gltf-binary','.woff2':'font/woff2','.rg':'application/octet-stream'}
        assert mime.startswith(expected[file.suffix]), (relative, mime)
    return len(content)

try:
    home = get('/')
    assert home[0] == 200 and home[2] == (serve.ROOT / 'index.html').read_bytes()
    assert get(serve.ENDPOINT)[2] == serve.IDENTITY.encode()
    assert get('/assets/')[0] == 404
    assert get('/README.md')[0] == 404
    assert get('/src/main.js')[0] == 404
    files = [x for x in serve.ROOT.rglob('*') if x.is_file()]
    with ThreadPoolExecutor(12) as threads:
        total = sum(threads.map(check, files))
    reused = subprocess.run(
        [sys.executable, '-B', str(root/'tools'/'serve.py'), '--port', str(port)],
        cwd=root.parent, capture_output=True, check=True, timeout=5)
    assert 'already running' in reused.stdout.decode()
    print('Launcher syntax, loopback, correct MIME types, folder scope and reuse passed.')
    print(len(files), 'files match the build on disk,', total, 'bytes')
finally:
    server.shutdown()
    thread.join()
    server.server_close()
