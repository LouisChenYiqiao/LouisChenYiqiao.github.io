#!/usr/bin/env python3
"""Loopback-only static preview, compatible with Safari's HTTPS upgrade policy."""
import http.server
import io
from pathlib import Path


class PreviewHandler(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        path = Path(self.translate_path(self.path))
        if path.is_dir() and self.path.split('?', 1)[0].endswith('/'):
            path = path / 'index.html'
        if path.is_file() and path.suffix == '.html':
            # Production remains HTTPS. Only HTTP loopback previews omit this
            # directive, so Safari does not upgrade the local server to TLS.
            data = path.read_bytes().replace(b'; upgrade-insecure-requests', b'')
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            return io.BytesIO(data)
        return super().send_head()


if __name__ == '__main__':
    root = Path(__file__).resolve().parent.parent
    handler = lambda *args, **kwargs: PreviewHandler(*args, directory=str(root), **kwargs)
    print('Preview: http://127.0.0.1:8766', flush=True)
    http.server.ThreadingHTTPServer(('127.0.0.1', 8766), handler).serve_forever()
